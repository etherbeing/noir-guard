import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const TAG = '[security-tests]';

process.exitCode = 0;

function fail(message) {
  console.error(`${TAG} FAIL > ${message}`);
  process.exitCode = 1;
}

function pass(message) {
  console.log(`${TAG} PASS > ${message}`);
}

// 1) Service worker presence
const swPath = path.join(__dirname, '..', 'service-worker.js');
if (!fs.existsSync(swPath)) {
  fail('service-worker.js is missing');
} else pass('service-worker.js exists');

// 2) CSP in index.html
const indexHtml = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
if (!/Content-Security-Policy/.test(indexHtml)) {
  fail('CSP meta tag not present in index.html');
} else pass('CSP meta tag present in index.html');

// 3) offline page exists
const offlinePath = path.join(__dirname, '..', 'offline.html');
if (!fs.existsSync(offlinePath)) {
  fail('offline.html is missing');
} else pass('offline.html exists');

if (process.exitCode === 0) {
  console.log(`${TAG} All checks completed successfully.`);
} else {
  console.error(`${TAG} Some checks failed. Review the above output.`);
}
