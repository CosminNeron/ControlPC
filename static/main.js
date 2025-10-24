let isStreaming = false;
let username, password;
let sortDirection = { app: {}, bg: {} };
let lastSorted = { section: '', key: '' };

function togglePassword() {
    const passwordInput = document.getElementById('password');
    const toggleIcon = document.getElementById('password-toggle');
    if (passwordInput.type === 'password') {
        passwordInput.type = 'text';
        toggleIcon.classList.remove('fa-eye');
        toggleIcon.classList.add('fa-eye-slash');
    } else {
        passwordInput.type = 'password';
        toggleIcon.classList.remove('fa-eye-slash');
        toggleIcon.classList.add('fa-eye');
    }
}

fetch('/get_hostname')
    .then(response => response.json())
    .then(data => {
        const hostname = data.hostname || 'Desconocido';
        document.getElementById('hostname').textContent = hostname;
        document.getElementById('hostname-control').textContent = hostname;
        document.getElementById('hostname-process').textContent = hostname;
    })
    .catch(error => {
        document.getElementById('hostname').textContent = 'Error';
        document.getElementById('hostname-control').textContent = 'Error';
        document.getElementById('hostname-process').textContent = 'Error';
    });

fetch('/network_info')
    .then(response => response.json())
    .then(data => {
        if (data.error) {
            document.getElementById('network-info').textContent = "No disponible";
        } else {
            document.getElementById('network-info').textContent =
                `IP: ${data.ip} | Red: ${data.network}`;
        }
    })
    .catch(() => {
        document.getElementById('network-info').textContent = "No disponible";
    });

    
function login() {
    username = document.getElementById('username').value;
    password = document.getElementById('password').value;
    fetch('/system_status', {
        headers: { 'Authorization': 'Basic ' + btoa(username + ':' + password) }
    })
        .then(response => {
            if (response.ok) {
                if (username === "admin") {
    document.getElementById('users-btn').classList.remove('hidden');
}

                document.getElementById('login-screen').style.display = 'none';
                document.getElementById('control-panel').style.display = 'block';
                updateSystemStatus();
            } else {
                showNotification('Usuario o contraseña incorrectos');
            }
        })
        .catch(error => showNotification('Error al autenticar: ' + error));
}

function showNotification(message) {
    const notification = document.getElementById('notification');
    notification.textContent = message;
    notification.style.display = 'block';
    setTimeout(() => { notification.style.display = 'none'; }, 3000);
}

function sendCommand(action) {
    if (confirm(`¿Estás seguro de que quieres ${action === 'shutdown' ? 'apagar' : 'reiniciar'} el PC?`)) {
        fetch(`/${action}`, {
            method: 'POST',
            headers: { 'Authorization': 'Basic ' + btoa(username + ':' + password) }
        })
            .then(response => response.json())
            .then(data => showNotification(data.message))
            .catch(error => showNotification('Error: ' + error));
    }
}

function scheduleShutdown() {
    const hours = parseInt(document.getElementById('shutdown-hours').value || 0);
    const minutes = parseInt(document.getElementById('shutdown-minutes').value || 0);
    if (hours === 0 && minutes === 0) {
        showNotification('Por favor, ingresa un tiempo válido');
        return;
    }
    const timeStr = [];
    if (hours > 0) timeStr.push(`${hours} hora${hours > 1 ? 's' : ''}`);
    if (minutes > 0) timeStr.push(`${minutes} minuto${minutes > 1 ? 's' : ''}`);
    const timeDisplay = timeStr.join(' y ') || '0 minutos';
    if (confirm(`¿Programar apagado en ${timeDisplay}?`)) {
        fetch('/schedule_shutdown', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': 'Basic ' + btoa(username + ':' + password)
            },
            body: JSON.stringify({ hours, minutes })
        })
            .then(response => response.json())
            .then(data => showNotification(data.message))
            .catch(error => showNotification('Error: ' + error));
    }
}

function cancelShutdown() {
    fetch('/cancel_shutdown', {
        method: 'POST',
        headers: { 'Authorization': 'Basic ' + btoa(username + ':' + password) }
    })
        .then(response => response.json())
        .then(data => showNotification(data.message))
        .catch(error => showNotification('Error: ' + error));
}

function takeScreenshot() {
    fetch('/screenshot', {
        headers: { 'Authorization': 'Basic ' + btoa(username + ':' + password) }
    })
        .then(response => response.json())
        .then(data => {
            if (data.image) {
                const img = document.getElementById('screenshot');
                img.src = data.image;
                img.classList.remove('hidden');
                document.getElementById('stream').classList.add('hidden');
                showNotification('Captura tomada');
            } else {
                showNotification(data.message);
            }
        })
        .catch(error => showNotification('Error: ' + error));
}

function toggleStream() {
    const streamImg = document.getElementById('stream');
    const streamBtn = document.getElementById('stream-btn');
    if (!isStreaming) {
        streamImg.src = `/stream?auth=${btoa(username + ':' + password)}`;
        streamImg.classList.remove('hidden');
        document.getElementById('screenshot').classList.add('hidden');
        streamBtn.textContent = 'Detener Streaming';
        streamBtn.classList.remove('bg-green-600', 'hover:bg-green-700');
        streamBtn.classList.add('bg-red-600', 'hover:bg-red-700');
        showNotification('Streaming iniciado');
        isStreaming = true;
    } else {
        streamImg.src = '';
        streamImg.classList.add('hidden');
        streamBtn.textContent = 'Iniciar Streaming';
        streamBtn.classList.remove('bg-red-600', 'hover:bg-red-700');
        streamBtn.classList.add('bg-green-600', 'hover:bg-green-700');
        showNotification('Streaming detenido');
        isStreaming = false;
    }
}

function showProcessPanel() {
    document.getElementById('control-panel').style.display = 'none';
    document.getElementById('process-panel').style.display = 'block';
    updateProcesses();
}

function showControlPanel() {
    document.getElementById('process-panel').style.display = 'none';
    document.getElementById('user-panel').style.display = 'none';
    document.getElementById('control-panel').style.display = 'block';
    closeDetails();
}


function updateProcesses() {
    const searchInput = document.getElementById('search-process');
    if (!searchInput) return; // si no existe el panel, salimos
    const searchTerm = searchInput.value.toLowerCase();

    fetch('/processes', {
        headers: { 'Authorization': 'Basic ' + btoa(username + ':' + password) }
    })
        .then(response => response.json())
        .then(data => {
            if (data.message) {
                showNotification(data.message);
                return;
            }
            const { total_usage, applications, background_processes } = data;

            // actualizar solo si existen los elementos
            const cpuTotal = document.getElementById('cpu-total');
            const memoryUsed = document.getElementById('memory-used');
            const memoryTotal = document.getElementById('memory-total');
            const diskUsed = document.getElementById('disk-used');
            const diskTotal = document.getElementById('disk-total');

            if (cpuTotal) cpuTotal.textContent = `${total_usage.cpu_total}%`;
            if (memoryUsed) memoryUsed.textContent = total_usage.memory_used_mb;
            if (memoryTotal) memoryTotal.textContent = total_usage.memory_total_mb;
            if (diskUsed) diskUsed.textContent = total_usage.disk_used_gb;
            if (diskTotal) diskTotal.textContent = total_usage.disk_total_gb;

            // lista de aplicaciones
            const appList = document.getElementById('app-list');
            if (appList) {
                const filteredApps = applications.filter(proc => proc.name.toLowerCase().includes(searchTerm));
                appList.innerHTML = filteredApps.map(proc => `
                    <tr onclick='showDetails(${JSON.stringify(proc)})' style="cursor: pointer;">
                        <td>${proc.name}</td>
                        <td>${proc.pid}</td>
                        <td>${proc.cpu_percent}</td>
                        <td>${proc.memory_mb}</td>
                        <td><button onclick="killProcess(${proc.pid}); event.stopPropagation();" class="p-1 bg-red-600 hover:bg-red-700 rounded text-white text-xs">Terminar</button></td>
                    </tr>
                `).join('');
            }

            // lista de procesos en segundo plano
            const bgProcessList = document.getElementById('bg-process-list');
            if (bgProcessList) {
                const filteredBg = background_processes.filter(proc => proc.name.toLowerCase().includes(searchTerm));
                bgProcessList.innerHTML = filteredBg.map(proc => `
                    <tr onclick='showDetails(${JSON.stringify(proc)})' style="cursor: pointer;">
                        <td>${proc.name}</td>
                        <td>${proc.pid}</td>
                        <td>${proc.cpu_percent}</td>
                        <td>${proc.memory_mb}</td>
                        <td><button onclick="killProcess(${proc.pid}); event.stopPropagation();" class="p-1 bg-red-600 hover:bg-red-700 rounded text-white text-xs">Terminar</button></td>
                    </tr>
                `).join('');
            }
        })
        .catch(error => showNotification('Error al obtener procesos: ' + error));
}


function sortTable(section, key) {
    const sortKey = document.getElementById(`sort-${key}-${section}`);
    if (lastSorted.section === section && lastSorted.key === key) {
        sortDirection[section][key] = !sortDirection[section][key];
    } else {
        sortDirection[section] = { [key]: true };
        lastSorted = { section, key };
    }
    const sortOrder = sortDirection[section][key] ? 1 : -1;
    const listId = section === 'app' ? 'app-list' : 'bg-process-list';
    const list = document.getElementById(listId);
    const rows = Array.from(list.getElementsByTagName('tr'));
    rows.sort((a, b) => {
        const aValue = parseFloat(a.cells[key === 'name' ? 0 : key === 'pid' ? 1 : key === 'cpu' ? 2 : 3].textContent) || a.cells[key === 'name' ? 0 : key === 'pid' ? 1 : key === 'cpu' ? 2 : 3].textContent;
        const bValue = parseFloat(b.cells[key === 'name' ? 0 : key === 'pid' ? 1 : key === 'cpu' ? 2 : 3].textContent) || b.cells[key === 'name' ? 0 : key === 'pid' ? 1 : key === 'cpu' ? 2 : 3].textContent;
        return (aValue > bValue ? 1 : -1) * sortOrder;
    });
    rows.forEach(row => list.appendChild(row));

    for (let k in sortDirection[section]) {
        document.getElementById(`sort-${k}-${section}`).textContent = '';
    }
    sortKey.textContent = sortDirection[section][key] ? '↑' : '↓';
}

function showDetails(proc) {
    try {
        const nameEl = document.getElementById('detail-name');
        const pidEl = document.getElementById('detail-pid');
        const userEl = document.getElementById('detail-user');
        const uptimeEl = document.getElementById('detail-uptime');
        const modal = document.getElementById('details-modal');

        if (nameEl) nameEl.textContent = proc?.name || 'Desconocido';
        if (pidEl) pidEl.textContent = proc?.pid || 'N/A';
        if (userEl) userEl.textContent = proc?.username || 'Desconocido';

        if (uptimeEl) {
            if (proc?.uptime_seconds !== undefined) {
                const uptimeMinutes = Math.floor(proc.uptime_seconds / 60);
                const uptimeSeconds = Math.floor(proc.uptime_seconds % 60);
                uptimeEl.textContent = `${uptimeMinutes}m ${uptimeSeconds}s`;
            } else {
                uptimeEl.textContent = 'N/A';
            }
        }

        if (modal) modal.style.display = 'flex';
    } catch (e) {
        showNotification('Error al mostrar detalles: ' + e.message);
    }
}


function closeDetails() {
    const modal = document.getElementById('details-modal');
    if (modal) {
        modal.style.display = 'none';
    }
}


function killProcess(pid) {
    if (confirm(`¿Estás seguro de que quieres terminar el proceso con PID ${pid}?`)) {
        fetch(`/kill_process/${pid}`, {
            method: 'POST',
            headers: { 'Authorization': 'Basic ' + btoa(username + ':' + password) }
        })
            .then(response => response.json())
            .then(data => {
                showNotification(data.message);
                updateProcesses();
            })
            .catch(error => showNotification('Error: ' + error));
    }
}

function updateSystemStatus() {
    fetch('/system_status', {
        headers: { 'Authorization': 'Basic ' + btoa(username + ':' + password) }
    })
        .then(response => response.json())
        .then(data => {
            if (data.cpu_usage !== undefined) {
                const cpuUsage = document.getElementById('cpu-usage');
                const memoryUsage = document.getElementById('memory-usage');
                const diskUsage = document.getElementById('disk-usage');

                if (cpuUsage) cpuUsage.textContent = `${data.cpu_usage}%`;
                if (memoryUsage) memoryUsage.textContent = `${data.memory_used} / ${data.memory_total} GB`;
                if (diskUsage) diskUsage.textContent = `${data.disk_used} / ${data.disk_total} GB`;
            } else {
                showNotification(data.message);
            }
        })
        .catch(error => showNotification('Error al actualizar estado: ' + error));
}


document.getElementById('search-process').addEventListener('input', updateProcesses);

setInterval(() => {
    if (document.getElementById('control-panel').style.display === 'block') {
        updateSystemStatus();
    }
    if (document.getElementById('process-panel').style.display === 'block') {
        updateProcesses();
    }
}, 5000);


function showUserPanel() {
    if (username !== "admin") {
        showNotification("Acceso denegado. Solo el administrador puede gestionar usuarios.");
        return;
    }
    document.getElementById('control-panel').style.display = 'none';
    document.getElementById('user-panel').style.display = 'block';
    loadUsers();
}

function loadUsers() {
    fetch('/users', {
        headers: { 'Authorization': 'Basic ' + btoa(username + ':' + password) }
    })
        .then(res => res.json())
        .then(users => {
            const userList = document.getElementById('user-list');
            userList.innerHTML = '';
            Object.keys(users).forEach(u => {
                let li = document.createElement('li');
                li.className = "flex justify-between items-center user-item";
                li.innerHTML = `
                    <span>${u}</span>
                    ${u !== 'admin' ? 
                        `<button onclick="deleteUser('${u}')" class="p-1 bg-red-600 hover:bg-red-700 rounded text-white text-xs">Eliminar</button>` 
                        : `<span class="text-gray-400 text-xs">(admin)</span>`}
                `;
                userList.appendChild(li);
            });
        })
        .catch(err => showNotification("Error al cargar usuarios: " + err));
}

function addUser() {
    const newUsername = document.getElementById('new-username').value.trim();
    const newPassword = document.getElementById('new-password').value.trim();
    if (!newUsername || !newPassword) {
        showNotification("Completa todos los campos");
        return;
    }
    fetch('/add_user', {
        method: 'POST',
        headers: {
            'Authorization': 'Basic ' + btoa(username + ':' + password),
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ username: newUsername, password: newPassword })
    })
        .then(res => res.json())
        .then(data => {
            showNotification(data.message || data.error);
            loadUsers();
        })
        .catch(err => showNotification("Error al añadir usuario: " + err));
}

function deleteUser(u) {
    if (!confirm(`¿Eliminar al usuario ${u}?`)) return;
    fetch(`/delete_user/${u}`, {
        method: 'DELETE',
        headers: { 'Authorization': 'Basic ' + btoa(username + ':' + password) }
    })
        .then(res => res.json())
        .then(data => {
            showNotification(data.message || data.error);
            loadUsers();
        })
        .catch(err => showNotification("Error al eliminar usuario: " + err));
}

// ---- Tema oscuro / claro ----
document.addEventListener("DOMContentLoaded", () => {
  const btn = document.getElementById("toggle-theme");
  if (!btn) return;

  // aplicar tema guardado
  if (localStorage.getItem("theme") === "dark") {
    document.body.classList.add("dark-mode");
    btn.textContent = "☀️";
  } else {
    btn.textContent = "🌙";
  }

  btn.addEventListener("click", () => {
    document.body.classList.toggle("dark-mode");
    if (document.body.classList.contains("dark-mode")) {
      localStorage.setItem("theme", "dark");
      btn.textContent = "☀️";
    } else {
      localStorage.setItem("theme", "light");
      btn.textContent = "🌙";
    }
  });
});


