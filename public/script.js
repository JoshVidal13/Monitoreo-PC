const socket = io();

// DOM Elements
const els = {
    status: document.querySelector('.status'),
    connText: document.getElementById('connection-status'),
    hostname: document.getElementById('hostname'),
    osDistro: document.getElementById('os-distro'),
    uptime: document.getElementById('uptime'),
    cpuBrand: document.getElementById('cpu-brand'),
    cpuLoad: document.getElementById('cpu-load'),
    cpuBar: document.getElementById('cpu-bar'),
    cpuTemp: document.getElementById('cpu-temp'),
    cpuSpeed: document.getElementById('cpu-speed'),
    memPercent: document.getElementById('mem-percent'),
    memBar: document.getElementById('mem-bar'),
    memDetails: document.getElementById('mem-details'),
    netRx: document.getElementById('net-rx'),
    netTx: document.getElementById('net-tx'),
    netIface: document.getElementById('net-iface'),
    storageList: document.getElementById('storage-list')
};

// Chart Configuration
const ctx = document.getElementById('networkChart').getContext('2d');
const networkChart = new Chart(ctx, {
    type: 'line',
    data: {
        labels: [],
        datasets: [
            {
                label: 'Download (KB/s)',
                borderColor: '#2ea043',
                backgroundColor: 'rgba(46, 160, 67, 0.1)',
                data: [],
                tension: 0.3,
                fill: true
            },
            {
                label: 'Upload (KB/s)',
                borderColor: '#58a6ff',
                backgroundColor: 'rgba(88, 166, 255, 0.1)',
                data: [],
                tension: 0.3,
                fill: true
            }
        ]
    },
    options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: { labels: { color: '#c9d1d9' } }
        },
        scales: {
            y: {
                beginAtZero: true,
                grid: { color: '#30363d' },
                ticks: { color: '#8b949e' }
            },
            x: {
                grid: { display: false },
                ticks: { display: false } // Hide time labels for cleaner look
            }
        },
        animation: { duration: 0 } // Disable animation for performance
    }
});

const MAX_DATA_POINTS = 60;

// Socket Events
socket.on('connect', () => {
    els.status.classList.add('connected');
    els.connText.innerText = 'Connected';
});

socket.on('disconnect', () => {
    els.status.classList.remove('connected');
    els.connText.innerText = 'Disconnected';
});

socket.on('system-data', (data) => {
    updateSystemInfo(data);
    updateCPU(data.cpu);
    updateMemory(data.memory);
    updateNetwork(data.network);
    updateStorage(data.storage);
});

// Update Functions
function updateSystemInfo(data) {
    els.hostname.innerText = data.os.hostname;
    els.osDistro.innerText = `${data.os.distro} ${data.os.release}`;
    els.uptime.innerText = formatUptime(data.os.uptime);
    els.cpuBrand.innerText = `${data.cpu.manufacturer} ${data.cpu.brand} (${data.cpu.cores} Cores)`;
}

function updateCPU(cpu) {
    els.cpuLoad.innerText = `${cpu.load}%`;
    els.cpuBar.style.width = `${cpu.load}%`;
    els.cpuSpeed.innerText = cpu.speed;
    els.cpuTemp.innerText = cpu.temp;

    // Color change based on load
    const color = cpu.load > 80 ? '#da3633' : (cpu.load > 50 ? '#d29922' : '#58a6ff');
    els.cpuBar.style.backgroundColor = color;
}

function updateMemory(mem) {
    els.memPercent.innerText = `${mem.usedPercent}%`;
    els.memBar.style.width = `${mem.usedPercent}%`;
    els.memDetails.innerText = `${formatBytes(mem.active)} / ${formatBytes(mem.total)}`;
}

function updateNetwork(net) {
    els.netIface.innerText = `Interface: ${net.iface}`;
    els.netRx.innerText = formatSpeed(net.rx_sec);
    els.netTx.innerText = formatSpeed(net.tx_sec);

    // Chart Update
    const now = new Date().toLocaleTimeString();
    networkChart.data.labels.push(now);
    networkChart.data.datasets[0].data.push(net.rx_sec / 1024); // KB/s
    networkChart.data.datasets[1].data.push(net.tx_sec / 1024); // KB/s

    if (networkChart.data.labels.length > MAX_DATA_POINTS) {
        networkChart.data.labels.shift();
        networkChart.data.datasets[0].data.shift();
        networkChart.data.datasets[1].data.shift();
    }
    networkChart.update();
}

function updateStorage(drives) {
    els.storageList.innerHTML = '';
    drives.forEach(drive => {
        const percent = parseFloat(drive.usePercent);
        const color = percent > 90 ? '#da3633' : '#2ea043';

        const html = `
            <div class="disk-item">
                <div class="disk-info">
                    <strong>${drive.mount}</strong>
                    <span>${formatBytes(drive.used)} / ${formatBytes(drive.size)}</span>
                </div>
                <div class="progress-bar-bg">
                    <div class="progress-bar-fill" style="width: ${percent}%; background-color: ${color}"></div>
                </div>
            </div>
        `;
        els.storageList.insertAdjacentHTML('beforeend', html);
    });
}

// Helpers
function formatBytes(bytes) {
    if (!bytes) return '0 B';
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${sizes[i]}`;
}

function formatSpeed(bytesPerSec) {
    return formatBytes(bytesPerSec) + '/s';
}

function formatUptime(seconds) {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    return `${h}h ${m}m`;
}
