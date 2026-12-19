const fs = require('node:fs');
const path = require('node:path');

const webDir = path.join(process.cwd(), 'www');
fs.mkdirSync(webDir, { recursive: true });

// The app loads the hosted AUREVA storefront through Capacitor's server.url.
// This local page is a safe fallback if the hosted page cannot be reached.
fs.writeFileSync(
  path.join(webDir, 'index.html'),
  '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>AUREVA FASHION</title><body style="margin:0;background:#080808;color:#f4ead8;font:16px Arial;display:grid;min-height:100vh;place-items:center"><main style="text-align:center;padding:24px"><h1>AUREVA FASHION</h1><p>Connect to the internet to view the latest collection.</p><a style="color:#d4af65" href="https://aureva-preview.aurevafashion.workers.dev">Open AUREVA</a></main></body></html>',
  'utf8'
);
console.log('Prepared Capacitor web fallback.');
