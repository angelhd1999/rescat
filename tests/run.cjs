// Runs every test in parallel, each with its own copy of the site: node tests/run.cjs (needs playwright)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const root = path.join(__dirname, '..');
const types = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.webmanifest': 'application/manifest+json',
};

function serve() {
  let version = 1;
  const server = http.createServer((req, res) => {
    if (req.url === '/__publish') version++; // lets a test simulate a new release
    const file = path.join(root, path.normalize(new URL(req.url, 'http://x').pathname.replace(/\/$/, '/index.html')));
    fs.readFile(file, 'latin1', (err, data) => {
      let body = data ?? '';
      if (file.endsWith('sw.js')) body = body.replace("'__VERSION__'", `'${version}'`);
      if (file.endsWith('index.html')) body = body.replace('<body>', `<body data-version="${version}">`);
      res.writeHead(err ? 404 : 200, {
        'content-type': types[path.extname(file)] ?? 'application/octet-stream',
        'cache-control': 'max-age=600', // same as GitHub Pages
      });
      res.end(Buffer.from(body, 'latin1'));
    });
  });
  return new Promise(resolve => server.listen(0, () => resolve(server)));
}

async function run(test) {
  const server = await serve();
  const GAME_URL = `http://localhost:${server.address().port}/`;
  return new Promise(resolve => {
    let output = '';
    const child = spawn(process.execPath, [path.join(__dirname, test)], { env: { ...process.env, GAME_URL }, timeout: 90000 });
    child.stdout.on('data', d => { output += d; });
    child.stderr.on('data', d => { output += d; });
    child.on('close', code => {
      console.log(`${code === 0 ? 'PASS' : 'FAIL'} ${test}`);
      if (code !== 0) console.log(output);
      resolve(code);
    });
  });
}

const tests = fs.readdirSync(__dirname).filter(f => f.endsWith('.cjs') && f !== 'run.cjs');
Promise.all(tests.map(run)).then(codes => process.exit(codes.every(code => code === 0) ? 0 : 1));
