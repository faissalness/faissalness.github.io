const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
// Normalize line endings so the same assertion works in a CRLF Windows checkout
// and in the LF GitHub Actions runner.
const workflow = fs.readFileSync(path.join(root, '.github', 'workflows', 'deploy-pages.yml'), 'utf8').replace(/\r\n?/g, '\n');
const allowlistSection = workflow.split('for file in \\\n')[1]?.split('; do')[0];
assert.ok(allowlistSection, 'Pages workflow must use an explicit public file allowlist');
const allowlist = allowlistSection.replace(/\\/g, '').trim().split(/\s+/).filter(Boolean);
const required = [
  'index.html', 'meet.html', 'gods.html', 'notes.html', 'random.html', 'qr.html', 'pip.html', 'ground-zero.html',
  'app.js', 'private-page.js', 'notes.js', 'pip.js', 'ground-zero.js', 'note-crypto.mjs', 'random.js', 'qr-client.js', 'qr-tech.js', 'qr-url.js', 'qr-ux.css',
  'destinations.js', 'firebase-config.js', 'styles.css', 'favicon.svg', 'qr.png',
  'coin-toss.html', 'coin-toss.js', 'jim-yass-06.js', 'jim-yass-06.css', 'jim-yass-06-audio.js',
  'jim-yass-06-entry.js', 'jim-yass-06-entry.css', 'equb-08.js', 'equb-08.css', 'fj-dialog.mjs', 'fj-dialog.css'
];

assert.ok(workflow.includes('actions/upload-pages-artifact@v3') && workflow.includes('actions/deploy-pages@v4'),
  'Pages workflow must upload and deploy the static artifact');
assert.ok(required.every(file => allowlist.includes(file)), 'Public allowlist must contain the site assets');
assert.ok(allowlist.every(file => !/(worker|firestore\.rules|wrangler|\.map|backup|test)/i.test(file)),
  `Public allowlist must exclude backend, rules, maps, backups, and tests: ${allowlist.join(', ')}`);
assert.ok(allowlist.every(file => fs.existsSync(path.join(root, file))), 'Every allowlisted file must exist');
assert.ok(workflow.includes("-iname '*.map'") && workflow.includes("-iname '*worker*'"),
  'Build must fail if worker or source-map files appear in the public artifact');
assert.ok(workflow.includes('cp -- pip.html dist/pip/index.html') && workflow.includes('cp -- qr.html dist/qr/index.html'),
  'The PIP and QR clean routes must be included in the published artifact');

const publicPages = ['index.html', 'meet.html', 'gods.html', 'notes.html', 'random.html', 'qr.html', 'pip.html', 'ground-zero.html'];
const allPublicPagesHtml = publicPages.map(file => fs.readFileSync(path.join(root, file), 'utf8')).join('\n');
assert.ok(!allPublicPagesHtml.includes('Content-Security-Policy'),
  'Published pages must not carry inline CSP meta tags');
assert.ok(!allPublicPagesHtml.includes('img-src'),
  'Published pages must not carry duplicated img-src CSP directives');
assert.ok(!allPublicPagesHtml.includes('font-src'),
  'Published pages must not carry duplicated font-src CSP directives');

console.log('=== PAGES PUBLIC ARTIFACT ALLOWLIST: 8 / 8 PASSED ===');
