// Tiny static file server for local play: `npm start`, then open the printed address.
// `--open` also opens the game in the default browser (play.cmd uses this).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exec } from 'node:child_process';
import { buildAudioManifest } from './audio-manifest.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const localAudio = join(root, 'audio', 'local').toLowerCase();
const LOOPBACK = /^(127\.|::1$|::ffff:127\.)/;
const firstPort = Number(process.env.PORT || 8080);
const open = process.argv.includes('--open');
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg',
};

function openBrowser(url) {
  const cmd = process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`;
  exec(cmd, (err) => { if (err) console.log(`Open ${url} in your browser.`); });
}

// Is the thing already listening on this port a copy of this game?
async function isBlockbound(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(1500) });
    return (await res.text()).includes('<title>Blockbound</title>');
  } catch { return false; }
}

function listen(port, triesLeft = 10) {
  const url = `http://localhost:${port}/`;
  const server = createServer(async (req, res) => {
    try {
      let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (path.endsWith('/')) path += 'index.html';
      const file = join(root, normalize(path).replace(/^([/\\])+/, ''));
      if (!file.startsWith(root)) throw new Error('outside root');
      // audio/local/ is for this computer only: other devices on the network get a 404.
      if (file.toLowerCase().startsWith(localAudio) && !LOOPBACK.test(req.socket.remoteAddress || '')) throw new Error('local only');
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': types[extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(body);
    } catch {
      res.writeHead(404, { 'content-type': 'text/plain' });
      res.end('Not found');
    }
  });
  server.on('error', async (e) => {
    if (e.code !== 'EADDRINUSE') throw e;
    if (await isBlockbound(url)) {
      console.log(`Blockbound is already running at ${url}`);
      if (open) openBrowser(url);
      setTimeout(() => process.exit(0), 300);
    } else if (triesLeft > 0) {
      listen(port + 1, triesLeft - 1);
    } else {
      console.error(`No free port found from ${firstPort} to ${port}. Set PORT to a free one and try again.`);
      process.exit(1);
    }
  });
  server.listen(port, () => {
    console.log(`Blockbound running at ${url}`);
    console.log('Keep this window open while you play. Close it (or press Ctrl+C) to stop.');
    if (open) openBrowser(url);
  });
}

// Pick up any sound files added to audio/ since last time.
try { await buildAudioManifest(); } catch (e) { console.log(`Could not list the audio folder: ${e.message}`); }
listen(firstPort);
