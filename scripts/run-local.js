// One-command local presentation launcher for IronCore Pro Gear.
// Starts XAMPP MySQL if needed, launches the Express API on :5000, serves frontend/ on :8080
// (pointing /js/config.js to localhost:5000 in memory without modifying frontend/js/config.js),
// and opens http://localhost:8080 in your browser.
const http = require('node:http');
const net = require('node:net');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const BACKEND = path.join(ROOT, 'backend');
const FRONTEND = path.join(ROOT, 'frontend');
const XAMPP_MYSQL = 'C:\\xampp\\mysql\\bin\\mysqld.exe';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml'
};

function portOpen(port, host = '127.0.0.1') {
  return new Promise(resolve => {
    const sock = net.createConnection({ port, host });
    sock.once('connect', () => { sock.destroy(); resolve(true); });
    sock.once('error', () => resolve(false));
  });
}

async function waitForPort(port, label, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await portOpen(port)) return true;
    await new Promise(r => setTimeout(r, 400));
  }
  throw new Error(`Timed out waiting for ${label} on port ${port}`);
}

function startFrontendServer() {
  return new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      const url = new URL(req.url, 'http://localhost:8080');
      if (url.pathname === '/js/config.js') {
        res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'no-store' });
        return res.end("const API_URL = 'http://localhost:5000/api';\n");
      }
      const fp = path.join(FRONTEND, url.pathname === '/' ? 'index.html' : url.pathname);
      if (!fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
        res.writeHead(404);
        return res.end('Not found');
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(fp).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      fs.createReadStream(fp).pipe(res);
    });
    srv.on('error', reject);
    srv.listen(8080, () => resolve(srv));
  });
}

function openBrowser(url) {
  if (process.platform === 'win32') {
    spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
  }
}

(async () => {
  console.log('\n======================================================');
  console.log('  IronCore Pro Gear - Presentation Launcher');
  console.log('======================================================\n');

  // 1. Ensure local MySQL (port 3306) is running
  if (await portOpen(3306)) {
    console.log('[OK] MySQL is already running on port 3306.');
  } else if (fs.existsSync(XAMPP_MYSQL)) {
    console.log('[..] Starting XAMPP MySQL...');
    spawn(XAMPP_MYSQL, ['--defaults-file=C:\\xampp\\mysql\\bin\\my.ini', '--standalone'], { detached: true, stdio: 'ignore' }).unref();
    await waitForPort(3306, 'XAMPP MySQL', 20000);
    console.log('[OK] XAMPP MySQL started.');
  } else {
    console.log('[!] MySQL is not running on port 3306. Start MySQL in XAMPP first, then retry.');
    process.exit(1);
  }

  // 2. Start Backend API on port 5000 if not already listening
  let apiProc = null;
  if (await portOpen(5000)) {
    console.log('[OK] Backend API is already running on port 5000.');
  } else {
    console.log('[..] Starting Express Backend API on port 5000...');
    apiProc = spawn(process.execPath, ['server.js'], {
      cwd: BACKEND,
      stdio: 'inherit',
      env: {
        PORT: '5000',
        DB_HOST: '127.0.0.1',
        DB_PORT: '3306',
        DB_USER: 'root',
        DB_PASSWORD: '',
        DB_NAME: 'gym_management',
        DB_SSL: 'false',
        JWT_SECRET: 'local-presentation-secret-ironcore-2026',
        FRONTEND_URL: '',
        FRONTEND_BASE_URL: 'http://localhost:8080',
        ...process.env
      }
    });
    await waitForPort(5000, 'Backend API', 15000);
    console.log('[OK] Backend API ready on http://localhost:5000/api');
  }

  // 3. Start Local Frontend Server on port 8080 if not already listening
  let webServer = null;
  if (await portOpen(8080)) {
    console.log('[OK] Local frontend is already running on http://localhost:8080');
  } else {
    webServer = await startFrontendServer();
    console.log('[OK] Local frontend ready on http://localhost:8080');
  }

  console.log('\n------------------------------------------------------');
  console.log('  Local Demo URL : http://localhost:8080');
  console.log('  Live Cloud URL : https://nvcdd.github.io/gym-project/');
  console.log('');
  console.log('  Demo Logins (Password: DemoPass!2026):');
  console.log('    Admin    : admin@ironcore.demo');
  console.log('    Staff    : staff@ironcore.demo');
  console.log('    Customer : sara@ironcore.demo');
  console.log('------------------------------------------------------');
  console.log('  Keep this window open while presenting.');
  console.log('  Press Ctrl + C when finished.\n');

  openBrowser('http://localhost:8080');

  const cleanup = () => {
    if (webServer) webServer.close();
    if (apiProc && !apiProc.killed) apiProc.kill();
    process.exit(0);
  };
  process.on('SIGINT', cleanup);
  process.on('SIGTERM', cleanup);
})().catch(err => {
  console.error('\n[ERROR]', err.message);
  process.exit(1);
});
