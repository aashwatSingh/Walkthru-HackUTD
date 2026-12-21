// Builds the public sample-data demo for GitHub Pages into dist/.   npm run build:pages
// Pages serves files, not routes, so every address someone can reload or open from a QR code gets its own copy of
// index.html (on Vercel, vercel.json does this).
import { cpSync, mkdirSync } from 'node:fs';
import { build, createServer } from 'vite';

process.env.BASE_PATH ??= '/walkthru-hackutd/';
process.env.VITE_DEMO_MODE = 'true';
// Blank on purpose: a developer's .env.local must never connect the public demo to a real database.
process.env.VITE_SUPABASE_URL = '';
process.env.VITE_SUPABASE_ANON_KEY = '';
await build();

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { seedState } = await vite.ssrLoadModule('/src/lib/mockData.js');
await vite.close();

const rooms = seedState().units.map((unit) => unit.unit_code);
const routes = ['login', 'my-unit', 'admin', 'admin/qr', ...rooms.flatMap((code) => [`inspect/${code}`, `report/${code}`])];
for (const route of routes) {
  mkdirSync(`dist/${route}`, { recursive: true });
  cpSync('dist/index.html', `dist/${route}/index.html`);
}
console.log(`dist/ is ready for ${process.env.BASE_PATH} (${routes.length} routes)`);
