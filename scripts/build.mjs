import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src');
const OUT = path.join(ROOT, 'index.html');

const PARTS = [
  ['/*__STYLE__*/', 'styles.css'],
  ['/*__SCRIPT_CORE__*/', 'core.js'],
  ['/*__SCRIPT_PHYSICS__*/', 'physics.js'],
  ['/*__SCRIPT_LEVELS__*/', 'levels.js'],
  ['/*__SCRIPT_RENDERER__*/', 'renderer.js'],
  ['/*__SCRIPT_APP__*/', 'app.js']
];

let html = fs.readFileSync(path.join(SRC, 'template.html'), 'utf8');
for (const [marker, file] of PARTS) {
  const content = fs.readFileSync(path.join(SRC, file), 'utf8');
  if (!html.includes(marker)) {
    throw new Error(`Missing build marker ${marker} in src/template.html`);
  }
  // Use a function callback so '$' sequences inside JS/CSS are preserved literally.
  html = html.replace(marker, () => content);
}

if (process.argv.includes('--check')) {
  if (!fs.existsSync(OUT)) {
    console.error('index.html does not exist. Run: npm run build');
    process.exit(1);
  }
  const existing = fs.readFileSync(OUT, 'utf8');
  if (existing !== html) {
    console.error('index.html is out of date with src/. Run: npm run build');
    process.exit(1);
  }
  console.log(`build --check OK (${Buffer.byteLength(html, 'utf8')} bytes)`);
  process.exit(0);
}

fs.writeFileSync(OUT, html, 'utf8');
console.log(`Built index.html (${Buffer.byteLength(html, 'utf8')} bytes)`);
