const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const si = require('systeminformation');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Serve static files from 'public' directory
app.use(express.static(path.join(__dirname, 'public')));

io.on('connection', (socket) => {
    // console.log('Client connected');

    // Send data every 1 second
    const interval = setInterval(async () => {
        try {
            const data = await getSystemData();
            socket.emit('system-data', data);
        } catch (error) {
            console.error('Error fetching system data:', error);
        }
    }, 1000);

    socket.on('disconnect', () => {
        clearInterval(interval);
    });
});

async function getSystemData() {
    try {
        const [cpu, mem, currentLoad, fsSize, networkStats, osInfo, networkInterfaces] = await Promise.all([
            si.cpu(),
            si.mem(),
            si.currentLoad(),
            si.fsSize(),
            si.networkStats(),
            si.osInfo(),
            si.networkInterfaces()
        ]);

        // Get main network interface logic (simplistic: first active or default)
        const defaultNet = networkStats.length > 0 ? networkStats[0] : { rx_sec: 0, tx_sec: 0 };

        return {
            cpu: {
                manufacturer: cpu.manufacturer,
                brand: cpu.brand,
                speed: cpu.speed,
                cores: cpu.cores,
                load: currentLoad.currentLoad.toFixed(1),
                user: currentLoad.currentLoadUser.toFixed(1),
                sys: currentLoad.currentLoadSystem.toFixed(1),
                temp: (await si.cpuTemperature()).main || 'N/A' // Temp might fail on some Windows machines without admin/special drivers
            },
            memory: {
                total: mem.total,
                active: mem.active,
                usedPercent: ((mem.active / mem.total) * 100).toFixed(1)
            },
            storage: fsSize.map(drive => ({
                fs: drive.fs,
                type: drive.type,
                size: drive.size,
                used: drive.used,
                usePercent: drive.use.toFixed(1),
                mount: drive.mount
            })),
            network: {
                iface: defaultNet.iface,
                rx_sec: defaultNet.rx_sec, // Bytes per second
                tx_sec: defaultNet.tx_sec  // Bytes per second
            },
            os: {
                platform: osInfo.platform,
                distro: osInfo.distro,
                release: osInfo.release,
                hostname: osInfo.hostname,
                uptime: osInfo.uptime // seconds
            }
        };
    } catch (e) {
        console.error(e);
        return {};
    }
}

const startServer = (port) => {
    const serverInstance = server.listen(port, () => {
        console.log(`Server running on http://localhost:${port}`);
    }).on('error', (err) => {
        if (err.code === 'EADDRINUSE') {
            console.log(`Port ${port} is busy, trying ${port + 1}...`);
            startServer(port + 1);
        } else {
            console.error(err);
        }
    });
};

const PORT = 3000;
startServer(PORT);
