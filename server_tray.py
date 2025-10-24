# server_tray.py
import threading
import webbrowser
import time
import os
import socket
from server import app, USERS_FILE, save_users  # importa tu app
import pystray
from PIL import Image, ImageDraw

# Asegurar que users.json exista (si no)
if not os.path.exists(USERS_FILE):
    save_users({"admin": "password123"})

# ---- Obtener IP local (LAN) ----
def get_local_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        # Conectar a un DNS público solo para saber la IP de salida
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
    except Exception:
        ip = "127.0.0.1"
    finally:
        s.close()
    return ip

# ---- Funcion para correr Flask en un hilo ----
def run_server():
    # Escucha en todas las interfaces de red (LAN)
    app.run(host='0.0.0.0', port=5000, threaded=True)

# ---- Icono de la bandeja ----
def create_image():
    size = (64, 64)
    img = Image.new('RGBA', size, (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.ellipse((8, 8, 56, 56), fill=(30, 144, 255, 255))
    d.text((22, 18), "N", fill=(255, 255, 255, 255))
    return img

# ---- Acciones del menú ----
def on_open(icon, item):
    try:
        ip = get_local_ip()
        webbrowser.open(f"http://{ip}:5000")
    except Exception as e:
        print("No se pudo abrir navegador:", e)

def on_quit(icon, item):
    icon.stop()
    os._exit(0)

def setup_tray():
    icon = pystray.Icon("controlpc")
    icon.icon = create_image()
    icon.title = "ControlPC"
    icon.menu = pystray.Menu(
        pystray.MenuItem("Abrir UI", on_open),
        pystray.MenuItem("Salir", on_quit)
    )
    icon.run()

# ---- Main ----
if __name__ == "__main__":
    t = threading.Thread(target=run_server, daemon=True)
    t.start()
    time.sleep(0.8)
    setup_tray()
