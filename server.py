from flask import Flask, render_template, jsonify, request, Response
from flask_httpauth import HTTPBasicAuth
import os
import platform
import psutil
from PIL import Image, ImageGrab
import io
import base64
import socket
import time
import sys
import json

# 🔹 Ajuste para que Flask encuentre templates/static tanto en dev como en exe
if getattr(sys, 'frozen', False):  # Ejecutado como .exe
    base_path = sys._MEIPASS
    template_folder = os.path.join(base_path, "templates")
    static_folder = os.path.join(base_path, "static")
else:  # Ejecutado como script normal
    base_path = os.path.abspath(".")
    template_folder = os.path.join(base_path, "templates")
    static_folder = os.path.join(base_path, "static")

app = Flask(__name__, template_folder=template_folder, static_folder=static_folder)
auth = HTTPBasicAuth()

USERS_FILE = "users.json"

# =========================
# 🔹 Manejo de usuarios
# =========================
def load_users():
    try:
        with open(USERS_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {"admin": "password123"}  # si no existe, crea admin por defecto

def save_users(users):
    try:
        with open(USERS_FILE, "w", encoding="utf-8") as f:
            json.dump(users, f, indent=4, ensure_ascii=False)
    except Exception as e:
        print(f"⚠️ Error al guardar usuarios: {e}")

@auth.verify_password
def verify_password(username, password):
    users = load_users()  # se recarga en cada login
    if username in users and users[username] == password:
        return username
    return None

# =========================
# 🔹 Gestión de usuarios (solo admin)
# =========================
@app.route('/users', methods=['GET'])
@auth.login_required
def list_users():
    if auth.current_user() != "admin":
        return jsonify({"error": "Solo el administrador puede acceder"}), 403
    return jsonify(load_users())

@app.route('/add_user', methods=['POST'])
@auth.login_required
def add_user():
    if auth.current_user() != "admin":
        return jsonify({"error": "Solo el administrador puede añadir usuarios"}), 403

    data = request.json
    username = data.get("username")
    password = data.get("password")

    if not username or not password:
        return jsonify({"error": "Faltan campos"}), 400

    users = load_users()
    if username in users:
        return jsonify({"error": "El usuario ya existe"}), 400

    users[username] = password
    save_users(users)
    return jsonify({"message": f"Usuario {username} añadido correctamente"})

@app.route('/delete_user/<username>', methods=['DELETE'])
@auth.login_required
def delete_user(username):
    if auth.current_user() != "admin":
        return jsonify({"error": "Solo el administrador puede eliminar usuarios"}), 403

    users = load_users()
    if username not in users:
        return jsonify({"error": "El usuario no existe"}), 404

    if username == "admin":
        return jsonify({"error": "No puedes eliminar al admin"}), 400

    del users[username]
    save_users(users)
    return jsonify({"message": f"Usuario {username} eliminado correctamente"})

# =========================
# 🔹 Resto de rutas
# =========================
@app.route('/')
def index():
    return render_template('index.html')

@app.route('/get_hostname', methods=['GET'])
def get_hostname():
    try:
        hostname = socket.gethostname()
        return jsonify({"hostname": hostname})
    except Exception as e:
        return jsonify({"message": f"Error al obtener el nombre del PC: {str(e)}"})

@app.route('/shutdown', methods=['POST'])
@auth.login_required
def shutdown():
    try:
        if platform.system() == "Windows":
            os.system("shutdown /s /t 1")
        elif platform.system() == "Linux":
            os.system("sudo shutdown now")
        return jsonify({"message": "Apagando el PC..."})
    except Exception as e:
        return jsonify({"message": f"Error al apagar: {str(e)}"})

@app.route('/restart', methods=['POST'])
@auth.login_required
def restart():
    try:
        if platform.system() == "Windows":
            os.system("shutdown /r /t 1")
        elif platform.system() == "Linux":
            os.system("sudo reboot")
        return jsonify({"message": "Reiniciando el PC..."})
    except Exception as e:
        return jsonify({"message": f"Error al reiniciar: {str(e)}"})

@app.route('/system_status', methods=['GET'])
@auth.login_required
def system_status():
    try:
        cpu_usage = psutil.cpu_percent(interval=1)
        memory = psutil.virtual_memory()
        disk = psutil.disk_usage('/')
        status = {
            "cpu_usage": cpu_usage,
            "memory_total": round(memory.total / (1024 ** 3), 2),
            "memory_used": round(memory.used / (1024 ** 3), 2),
            "disk_total": round(disk.total / (1024 ** 3), 2),
            "disk_used": round(disk.used / (1024 ** 3), 2)
        }
        return jsonify(status)
    except Exception as e:
        return jsonify({"message": f"Error al obtener estado: {str(e)}"})

@app.route('/schedule_shutdown', methods=['POST'])
@auth.login_required
def schedule_shutdown():
    try:
        hours = int(request.json.get('hours') or 0)
        minutes = int(request.json.get('minutes') or 0)
        time_seconds = hours * 3600 + minutes * 60
        if time_seconds <= 0:
            return jsonify({"message": "Por favor, ingresa un tiempo válido"})
        if platform.system() == "Windows":
            os.system(f"shutdown /s /t {time_seconds}")
        elif platform.system() == "Linux":
            os.system(f"sudo shutdown +{time_seconds // 60}")
        time_str = []
        if hours > 0:
            time_str.append(f"{hours} hora{'s' if hours > 1 else ''}")
        if minutes > 0:
            time_str.append(f"{minutes} minuto{'s' if minutes > 1 else ''}")
        time_display = " y ".join(time_str) if time_str else "0 minutos"
        return jsonify({"message": f"Apagado programado en {time_display}"})
    except Exception as e:
        return jsonify({"message": f"Error al programar apagado: {str(e)}"})

@app.route('/cancel_shutdown', methods=['POST'])
@auth.login_required
def cancel_shutdown():
    try:
        if platform.system() == "Windows":
            os.system("shutdown /a")
        elif platform.system() == "Linux":
            os.system("sudo shutdown -c")
        return jsonify({"message": "Apagado programado cancelado"})
    except Exception as e:
        return jsonify({"message": f"Error al cancelar apagado: {str(e)}"})

@app.route('/screenshot', methods=['GET'])
@auth.login_required
def screenshot():
    try:
        if platform.system() == "Windows":
            screenshot = ImageGrab.grab()
        elif platform.system() == "Linux":
            os.system("scrot /tmp/screenshot.png")
            screenshot = Image.open("/tmp/screenshot.png")
        img_io = io.BytesIO()
        screenshot.save(img_io, format='PNG')
        img_io.seek(0)
        img_base64 = base64.b64encode(img_io.getvalue()).decode('utf-8')
        return jsonify({"image": f"data:image/png;base64,{img_base64}"})
    except Exception as e:
        return jsonify({"message": f"Error al tomar captura: {str(e)}"})

@app.route('/stream', methods=['GET'])
@auth.login_required
def stream():
    def generate():
        boundary = "frame"
        while True:
            try:
                if platform.system() == "Windows":
                    screenshot = ImageGrab.grab()
                elif platform.system() == "Linux":
                    os.system("scrot /tmp/stream.png")
                    screenshot = Image.open("/tmp/stream.png")
                img_io = io.BytesIO()
                screenshot.save(img_io, format='JPEG', quality=70)
                img_io.seek(0)
                yield (b'--' + boundary.encode() + b'\r\n' +
                       b'Content-Type: image/jpeg\r\n\r\n' +
                       img_io.getvalue() + b'\r\n')
                time.sleep(0.5)
            except Exception as e:
                print(f"Error en streaming: {str(e)}")
                break
    return Response(generate(), mimetype=f'multipart/x-mixed-replace; boundary=frame')

@app.route('/processes', methods=['GET'])
@auth.login_required
def get_processes():
    try:
        cpu_usage = psutil.cpu_percent(interval=0.1)
        memory = psutil.virtual_memory()
        disk = psutil.disk_usage('/')
        total_usage = {
            "cpu_total": cpu_usage,
            "memory_total_mb": round(memory.total / (1024 ** 2), 2),
            "memory_used_mb": round(memory.used / (1024 ** 2), 2),
            "disk_total_gb": round(disk.total / (1024 ** 3), 2),
            "disk_used_gb": round(disk.used / (1024 ** 3), 2)
        }

        app_names = {'chrome.exe', 'firefox.exe', 'notepad.exe', 'explorer.exe',
                     'code.exe', 'msedge.exe', 'vscode.exe'}
        applications = []
        background_processes = []

        for proc in psutil.process_iter(['pid', 'name', 'cpu_percent', 'memory_info', 'username', 'create_time']):
            try:
                create_time = proc.info['create_time']
                uptime_seconds = time.time() - create_time
                proc_info = {
                    'pid': proc.info['pid'],
                    'name': proc.info['name'] or 'Unknown',
                    'cpu_percent': round(proc.info['cpu_percent'], 2),
                    'memory_mb': round(proc.info['memory_info'].rss / (1024 ** 2), 2) if 'memory_info' in proc.info else 0,
                    'username': proc.info['username'] or 'Unknown',
                    'uptime_seconds': uptime_seconds
                }
                if proc_info['name'].lower() in app_names:
                    applications.append(proc_info)
                else:
                    background_processes.append(proc_info)
            except (psutil.NoSuchProcess, psutil.AccessDenied, KeyError):
                continue

        return jsonify({
            "total_usage": total_usage,
            "applications": applications,
            "background_processes": background_processes
        })
    except Exception as e:
        return jsonify({"message": f"Error al obtener procesos: {str(e)}"})

@app.route('/network_info', methods=['GET'])
def network_info():
    try:
        # IP local
        hostname = socket.gethostname()
        ip = socket.gethostbyname(hostname)

        # Intentar detectar WiFi SSID
        ssid = None
        if platform.system() == "Windows":
            import subprocess
            try:
                result = subprocess.check_output("netsh wlan show interfaces", shell=True).decode("utf-8", errors="ignore")
                for line in result.splitlines():
                    if "SSID" in line and "BSSID" not in line:
                        ssid = line.split(":")[1].strip()
                        break
            except Exception:
                pass
        elif platform.system() == "Linux":
            import subprocess
            try:
                ssid = subprocess.check_output(["iwgetid", "-r"]).decode().strip()
            except Exception:
                pass

        # Si no hay SSID → asumir que es cable
        network_type = ssid if ssid else "Cable/Ethernet"

        return jsonify({"ip": ip, "network": network_type})
    except Exception as e:
        return jsonify({"error": str(e)})


@app.route('/kill_process/<int:pid>', methods=['POST'])
@auth.login_required
def kill_process(pid):
    try:
        proc = psutil.Process(pid)
        proc_name = proc.name()
        proc.terminate()
        return jsonify({"message": f"Proceso {proc_name} (PID: {pid}) terminado"})
    except psutil.NoSuchProcess:
        return jsonify({"message": f"El proceso con PID {pid} no existe"})
    except psutil.AccessDenied:
        return jsonify({"message": f"No tienes permisos para terminar el proceso con PID {pid}"})
    except Exception as e:
        return jsonify({"message": f"Error al terminar proceso: {str(e)}"})

# =========================
# 🔹 Main
# =========================
if __name__ == '__main__':
    # Si no existe users.json, lo crea con admin
    if not os.path.exists(USERS_FILE):
        save_users({"admin": "password123"})
    app.run(host='0.0.0.0', port=5000, debug=True)
