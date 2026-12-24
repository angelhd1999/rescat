// Serves the game and runs every test in parallel: node tests/run.cjs (needs playwright)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const root = path.join(__dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

const server = http.createServer((req, res) => {
  const file = path.join(root, path.normalize(new URL(req.url, 'http://x').pathname.replace(/\/$/, '/index.html')));
  fs.readFile(file, (err, data) => {
    res.writeHead(err ? 404 : 200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' });
    res.end(data);
  });
}).listen(0, async () => {
  const GAME_URL = `http://localhost:${server.address().port}/`;
  const tests = fs.readdirSync(__dirname).filter(f => f.endsWith('.cjs') && f !== 'run.cjs');
  const codes = await Promise.all(tests.map(test => new Promise(resolve => {
    let output = '';
    const child = spawn(process.execPath, [path.join(__dirname, test)], { env: { ...process.env, GAME_URL }, timeout: 90000 });
    child.stdout.on('data', d => { output += d; });
    child.stderr.on('data', d => { output += d; });
    child.on('close', code => {
      console.log(`${code === 0 ? 'PASS' : 'FAIL'} ${test}`);
      if (code !== 0) console.log(output);
      resolve(code);
    });
  })));
  process.exit(codes.every(code => code === 0) ? 0 : 1);
});
