import {fileURLToPath} from 'node:url';
// npm run check-theme [theme ...]   Structure check for theme folders (see library/themes/BUILDING-A-THEME.md).
// Reel looks (theme.json "reel": true) only need the single world kit, so piece-count minimums are skipped for them.
// A theme that "extends" another uses the parent's piece files it does not have itself (themeFile in pipeline/tools.mjs),
// so those count as its own. Fonts, captions, effects, transitions and Lottie files are not inherited.
import fs from 'node:fs'; import path from 'node:path';
import {themeParent} from './tools.mjs';
const root = fileURLToPath(new URL('../library/themes/', import.meta.url));
const all = JSON.parse(fs.readFileSync(path.join(root, 'index.json'), 'utf8'));
const wanted = process.argv.slice(2).filter(a => !a.startsWith('-')), themes = wanted.length ? wanted : all;
const MIN = {overlays: 12, text: 19, effects: 6, transitions: 8, fonts: 10, captions: 5, d3: 10, three: 6, lottie: 10};
const files = (d, ext) => { if (!fs.existsSync(d)) return null; const out = new Set(); const w = (p, rel) => { for (const f of fs.readdirSync(p, {withFileTypes: true})) { const q = path.join(p, f.name), r = rel ? `${rel}/${f.name}` : f.name; if (f.isDirectory()) w(q, r); else if (!ext || f.name.endsWith(ext)) out.add(r); } }; w(d, ''); return out; };
const count = (d, ext) => files(d, ext)?.size ?? -1;
/** The theme and the themes it extends, nearest first. */
const lineage = t => { const out = [t]; for (let hop = 0, p; hop < 4 && (p = themeParent(path.join(root, out.at(-1)))); hop++) out.push(p); return out; };
/** Piece files in `rel` (e.g. text/pieces) that a theme can load: its own and its parents'. */
const pieces = (t, rel) => { const found = lineage(t).map(x => files(path.join(root, x, rel), '.js')).filter(Boolean); return found.length ? new Set(found.flatMap(s => [...s])).size : -1; };
const captionCount = file => { if (!fs.existsSync(file)) return -1; const c = JSON.parse(fs.readFileSync(file, 'utf8')); return (Array.isArray(c) ? c : c.items ?? []).length; };
let bad = 0;
for (const t of themes) {
  const b = path.join(root, t), issues = [], th = fs.existsSync(`${b}/theme.json`) ? JSON.parse(fs.readFileSync(`${b}/theme.json`, 'utf8')) : null;
  if (!th) { console.log(`FAIL ${t}: no theme.json`); bad++; continue; }
  if (!th.colors || !Object.keys(th.colors).length) issues.push('theme.json has no colors');
  if (!th.fonts || !Object.keys(th.fonts).length) issues.push('theme.json has no fonts');
  const kit = ['kit.js', 'hud.js'].find(f => fs.existsSync(`${b}/${f}`)); if (!kit) issues.push('no kit.js (or hud.js)');
  else if (!/theme\.json/.test(fs.readFileSync(`${b}/${kit}`, 'utf8'))) issues.push(`${kit} does not read theme.json (hard-coded palette?)`);
  if (!fs.existsSync(`${b}/RULES.md`)) issues.push('no RULES.md');
  if (fs.existsSync(`${b}/tokens.json`) || fs.existsSync(`${b}/sync-tokens.mjs`)) issues.push('leftover tokens.json / sync-tokens.mjs (theme.json is the only source)');
  if (!th.reel) {
    const ovDir = fs.existsSync(`${b}/overlays`) ? 'overlays' : fs.existsSync(`${b}/hud`) ? 'hud' : 'overlays';
    const n = {overlays: pieces(t, `${ovDir}/pieces`), text: pieces(t, 'text/pieces'), effects: count(`${b}/effects/clips`), transitions: count(`${b}/transitions/clips`), fonts: count(`${b}/fonts/files`), captions: captionCount(`${b}/captions/catalog.json`), d3: pieces(t, 'd3/pieces'), three: pieces(t, 'three/pieces'), lottie: count(`${b}/lottie/animations`, '.json')};
    for (const [k, m] of Object.entries(MIN)) if (n[k] < m) issues.push(`${k}: ${n[k]} (minimum ${m})`);
  }
  // Projects are never committed, so a missing demo is a reminder for the theme's author, not a failure.
  const demo = th.demo || `${t}-demo`, note = fs.existsSync(path.join(root, '../../projects', demo, 'storyboard.json')) ? '' : `\n  · no demo project yet: projects/${demo}`;
  console.log((issues.length ? `FAIL ${t}\n  - ${issues.join('\n  - ')}` : `ok   ${t}`) + note); if (issues.length) bad++;
}
process.exit(bad ? 1 : 0);

