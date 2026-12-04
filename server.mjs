import http from 'node:http';
import { readFile, realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const root = await realpath(path.dirname(fileURLToPath(import.meta.url)));
const args = process.argv.slice(2);
const portIndex = args.indexOf('--port');
const portOption = args.find(arg => arg.startsWith('--port='));
const requestedPort = portIndex >= 0 ? args[portIndex + 1] : portOption?.slice(7) ?? process.env.PORT ?? '4173';
const port = Number(requestedPort);
if (!/^\d+$/.test(String(requestedPort)) || !Number.isInteger(port) || port < 1 || port > 65535) {
  console.error('Choose a port from 1 to 65535, for example: node server.mjs --port 4174');
  process.exit(1);
}

const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function insideRoot(filename) {
  const relative = path.relative(root, filename);
  return relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const sendError = (status, message) => {
    res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(req.method === 'HEAD' ? undefined : message);
  };

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    sendError(405, 'Method not allowed');
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
  } catch {
    sendError(400, 'Malformed URL');
    return;
  }

  if (/[\\\0:]/.test(pathname) || pathname.split('/').some(segment => segment.startsWith('.'))) {
    sendError(403, 'Forbidden');
    return;
  }

  let filename = path.resolve(root, `.${pathname}`);
  if (!insideRoot(filename)) {
    sendError(403, 'Forbidden');
    return;
  }

  try {
    if ((await stat(filename)).isDirectory()) filename = path.join(filename, 'index.html');
    filename = await realpath(filename);
    if (!insideRoot(filename)) {
      sendError(403, 'Forbidden');
      return;
    }
    if (!(await stat(filename)).isFile()) {
      sendError(404, 'Not found');
      return;
    }
    const content = await readFile(filename);
    res.writeHead(200, {
      'Content-Type': contentTypes[path.extname(filename).toLowerCase()] ?? 'application/octet-stream',
      'Content-Length': content.length,
    });
    res.end(req.method === 'HEAD' ? undefined : content);
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') sendError(404, 'Not found');
    else if (error.code === 'EACCES' || error.code === 'EPERM') sendError(403, 'Forbidden');
    else sendError(500, 'Unable to read this file');
  }
});

server.on('error', error => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Port ${port} is already in use. If Fortune Foundry is already running, open http://127.0.0.1:${port}. Otherwise use npm start -- --port ${port + 1}.`);
  } else console.error(`Unable to start Fortune Foundry: ${error.message}`);
  process.exitCode = 1;
});

server.listen(port, '127.0.0.1', () => {
  const url = `http://127.0.0.1:${port}`;
  console.log(`\nFortune Foundry is ready.\nLocal: ${url}\nPress Ctrl+C to stop.\n`);
  if (args.includes('--open')) {
    const command = process.platform === 'win32' ? 'cmd.exe' : process.platform === 'darwin' ? 'open' : 'xdg-open';
    const commandArgs = process.platform === 'win32' ? ['/c', 'start', '', url] : [url];
    const browser = spawn(command, commandArgs, { stdio: 'ignore', windowsHide: true });
    browser.on('error', () => console.log(`Open ${url} in your browser to play.`));
    browser.unref();
  }
});

process.on('SIGINT', () => server.close(() => process.exit(0)));
process.on('SIGTERM', () => server.close(() => process.exit(0)));
