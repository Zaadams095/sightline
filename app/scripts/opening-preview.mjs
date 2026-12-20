// Builds design/opening-preview.html: the sign-in opening in a browser, before any app build.
//
//   node scripts/opening-preview.mjs        (from app/)
//
// It runs the app's own timing and motion code (src/components/brand/opening-timeline.ts and
// opening-frame.ts, with the TypeScript types stripped) and the same traced shapes
// (mark-geometry.ts), so timings, easings, pivots and positions match the app. What differs
// is listed on the page.
import fs from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const app = path.join(here, '..');
const brand = path.join(app, 'src/components/brand');
const out = path.join(app, '..', 'design', 'opening-preview.html');

const geo = await import(pathToFileURL(path.join(brand, 'mark-geometry.ts')).href);
const timeline = await import(pathToFileURL(path.join(brand, 'opening-timeline.ts')).href);
const tokens = fs.readFileSync(path.join(app, 'src/theme/tokens.ts'), 'utf8');

/** BRAND / THIRD_PARTY colours, read from the theme file (it imports app code, so not imported here). */
function brandColors() {
  const block = tokens.slice(tokens.indexOf('export const BRAND = {'), tokens.indexOf('} as const;', tokens.indexOf('export const BRAND = {')));
  return Object.fromEntries([...block.matchAll(/(\w+): '([^']+)'/g)].map((m) => [m[1], m[2]]));
}
const BRAND = brandColors();

/** The app's motion code as plain browser JavaScript. */
function motionSource() {
  const strip = (file) =>
    stripTypeScriptTypes(fs.readFileSync(path.join(brand, file), 'utf8'))
      .replace(/^import .*$/gm, '')
      .replace(/^export /gm, '');
  return strip('opening-timeline.ts') + '\n' + strip('opening-frame.ts');
}

const { GRID, HOUSE, LENS, BLADE, BLADE_COUNT, GLINT, GLOW, BEAM, beamPolygon, beamArc } = geo;
const svg = (body, defs = '') =>
  `<svg width="100%" height="100%" viewBox="0 0 ${GRID} ${GRID}" xmlns="http://www.w3.org/2000/svg"><defs>${defs}</defs>${body}</svg>`;

// Same shapes and colours as src/components/brand/sightline-mark.tsx.
const PARTS = {
  glow: svg(
    `<circle cx="${GLOW.cx}" cy="${GLOW.cy}" r="${GLOW.r}" fill="url(#g)"/>`,
    `<radialGradient id="g" cx="${GLOW.cx}" cy="${GLOW.cy}" r="${GLOW.r}" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="${BRAND.glow}" stop-opacity="0.9"/><stop offset="0.45" stop-color="${BRAND.glow}" stop-opacity="0.4"/>
      <stop offset="1" stop-color="${BRAND.glow}" stop-opacity="0"/></radialGradient>`,
  ),
  beam: svg(
    `<polygon points="${beamPolygon()}" fill="url(#b)"/>
     <path d="${beamArc()}" stroke="${BRAND.rim}" stroke-width="${BEAM.arc.width}" stroke-opacity="0.85" fill="none" stroke-linecap="round"/>`,
    `<linearGradient id="b" x1="0" y1="${BEAM.apex.y}" x2="0" y2="${BEAM.apex.y + BEAM.depth}" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="${BRAND.beam}" stop-opacity="0.95"/><stop offset="0.55" stop-color="${BRAND.beam}" stop-opacity="0.6"/>
      <stop offset="1" stop-color="${BRAND.beam}" stop-opacity="0"/></linearGradient>`,
  ),
  house: svg(`<path d="${HOUSE.d}" stroke="${BRAND.house}" stroke-width="${HOUSE.width}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`),
  lens: svg(
    `<circle cx="${LENS.cx}" cy="${LENS.cy}" r="${LENS.body}" fill="${BRAND.lensBody}" stroke="${BRAND.rim}" stroke-width="${LENS.rimWidth}"/>
     <circle cx="${LENS.cx}" cy="${LENS.cy}" r="${LENS.barrel}" fill="${BRAND.lensBarrel}"/>
     <circle cx="${LENS.cx}" cy="${LENS.cy}" r="${LENS.glass}" fill="${BRAND.lensGlass}"/>`,
  ),
  blades: svg(
    `<g transform="translate(${LENS.cx} ${LENS.cy})">${Array.from(
      { length: BLADE_COUNT },
      (_, k) => `<path d="${BLADE}" fill="${BRAND.blade}" transform="rotate(${(360 / BLADE_COUNT) * k})"/>`,
    ).join('')}<circle r="${LENS.hole}" fill="${BRAND.lensBody}"/></g>`,
  ),
  lid: svg(`<circle cx="${LENS.cx}" cy="${LENS.cy}" r="${LENS.glass}" fill="${BRAND.lensBody}"/>`),
  glint: svg(
    `<ellipse cx="${GLINT.cx}" cy="${GLINT.cy}" rx="${GLINT.rx}" ry="${GLINT.ry}" fill="${BRAND.glint}" fill-opacity="0.9" transform="rotate(${GLINT.rotate} ${GLINT.cx} ${GLINT.cy})"/>`,
  ),
};

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Sightline — sign-in opening preview</title>
<style>
  :root { color-scheme: dark; }
  body { margin: 0; min-height: 100vh; display: flex; gap: 32px; align-items: flex-start; justify-content: center; padding: 32px;
         background: #1b1d24; color: #e8e9ee; font: 14px -apple-system, system-ui, sans-serif; }
  .phone { position: relative; width: 390px; height: 844px; border-radius: 48px; overflow: hidden; box-shadow: 0 0 0 10px #000, 0 20px 60px rgba(0,0,0,.6); }
  .screen { position: absolute; inset: 0; background: var(--bg); }
  .layer { position: absolute; inset: 0; }
  .abs { position: absolute; }
  .tile { background: ${BRAND.tile}; border: 1px solid ${BRAND.tileEdge}; }
  .name { position: absolute; left: 16px; right: 16px; text-align: center; color: var(--text); }
  .name h1 { margin: 0; font-size: 28px; font-weight: 700; letter-spacing: -0.5px; }
  .name p { margin: 6px 0 0; color: var(--muted); font-size: 16px; }
  .form { position: absolute; left: 16px; right: 16px; display: flex; flex-direction: column; gap: 16px; }
  .card { background: var(--surface); border: 1px solid var(--border); border-radius: 20px; padding: 16px; display: flex; flex-direction: column; gap: 12px; }
  .btn { min-height: 52px; border-radius: 14px; display: flex; align-items: center; justify-content: center; font-weight: 600; font-size: 16px; }
  .apple { background: var(--text); color: var(--bg); } .google { background: var(--raised); color: var(--text); border: 1px solid var(--border); }
  .primary { background: #7C5CFF; color: #fff; }
  .or { display: flex; align-items: center; gap: 8px; color: var(--muted); font-size: 12px; } .or::before, .or::after { content: ''; flex: 1; height: 1px; background: var(--border); }
  .input { min-height: 52px; border-radius: 12px; border: 1.5px solid var(--border); background: var(--bg); color: var(--muted); display: flex; align-items: center; padding: 0 12px; font-size: 16px; }
  .small { color: var(--muted); font-size: 12px; text-align: center; } .small a { color: #7C5CFF; text-decoration: none; }
  .panel { max-width: 420px; line-height: 1.5; } .panel h2 { margin-top: 0; } .panel button { font: inherit; padding: 8px 14px; border-radius: 8px; border: 0; background: #7C5CFF; color: #fff; cursor: pointer; margin: 0 6px 6px 0; }
  .panel label { display: block; margin: 8px 0; } code { background: #2a2d36; padding: 1px 5px; border-radius: 4px; } #clock { font-variant-numeric: tabular-nums; }
  .dark { --bg:#0B0D12; --surface:#13161D; --raised:#1B1F28; --border:rgba(255,255,255,.08); --text:#F2F4F7; --muted:#9AA1AD; }
  .light { --bg:#F4F5F8; --surface:#FFFFFF; --raised:#FFFFFF; --border:rgba(15,20,30,.08); --text:#0E1116; --muted:#5E6673; }
</style></head>
<body>
<div class="phone dark" id="phone">
  <div class="screen">
    <div class="name" id="name" style="top:${59 + 24 + 96 + 16}px"><h1>Sightline</h1><p>Sign in to see your cameras.</p></div>
    <div class="form" id="form" style="top:${59 + 24 + 96 + 16 + 64 + 16}px">
      <div class="card">
        <div class="btn apple"> Continue with Apple</div><div class="btn google">G&nbsp; Continue with Google</div>
        <div class="or">or</div>
        <div style="color:var(--muted);font-size:13px;font-weight:600">Email</div><div class="input">you@example.com</div>
        <div class="btn primary">Email me a code</div><div class="small">No password needed. We’ll email you a 6-digit code.</div>
      </div>
      <div class="small">By continuing, you confirm you’re 13 or older and agree to the <a href="#">Terms</a> and <a href="#">Privacy Policy</a>.</div>
    </div>
  </div>
  <div class="layer" id="night" style="background:${BRAND.night}"></div>
  <div class="abs tile" id="badge"></div>
  <div class="abs" id="mark">
    ${Object.entries(PARTS).map(([k, v]) => `<div class="layer" id="p-${k}">${v}</div>`).join('\n    ')}
    <img class="layer" id="raster" src="../app/assets/images/splash-logo.png" width="100%" height="100%" alt="">
  </div>
</div>
<div class="panel">
  <h2>Sign-in opening</h2>
  <p>Runs the app's own timing code (<code>opening-timeline.ts</code>, <code>opening-frame.ts</code>) and traced shapes (<code>mark-geometry.ts</code>). Total: <b>${timeline.OPENING_TOTAL} ms</b>. <span id="clock"></span></p>
  <button id="play">Replay</button><button id="slow">Replay at ¼ speed</button><button id="theme">Light / dark</button>
  <label><input type="checkbox" id="reduce"> Reduce Motion (skips straight to the final layout)</label>
  <label>Scrub: <input type="range" id="scrub" min="0" max="${timeline.OPENING_TOTAL}" value="0" style="width:260px"></label>
  <h3>Differences from the app</h3>
  <ul>
    <li>The phone is an iPhone 390 × 844 pt with a 59 pt top inset; the splash centre and the tile position follow the app's formulas for that size. Android uses a 288 pt splash.</li>
    <li>The form below the logo is a static HTML copy for timing only. The real form uses the app's components, the chosen accent colour and text size.</li>
    <li>The browser draws SVG and the launch image with its own antialiasing, so the handoff (launch image → shapes, first ${timeline.OPENING.handoff.dur} ms) may look slightly different from the phone.</li>
    <li>Frames run on <code>requestAnimationFrame</code>; on the phone they run on the UI thread through Reanimated.</li>
  </ul>
</div>
<script>
// Wrapped so names like \`top\` don't clash with the browser's globals.
(() => {
${motionSource()}
const S = 300, W = 390, H = 844, TOP = 59;
const rest = { x: W / 2, y: TOP + 24 + REST_TILE / 2 };
const left = (W - S) / 2, top = (H - S) / 2, restScale = REST_MARK / S;
const $ = (id) => document.getElementById(id);
const u = (v) => (v * S) / 64;
const lensPivot = u(${LENS.cx}) + 'px ' + u(${LENS.cy}) + 'px', housePivot = u(${HOUSE.base.x}) + 'px ' + u(${HOUSE.base.y}) + 'px';
Object.assign($('mark').style, { left: left + 'px', top: top + 'px', width: S + 'px', height: S + 'px' });
Object.assign($('badge').style, { left: rest.x - REST_TILE / 2 + 'px', top: rest.y - REST_TILE / 2 + 'px', width: REST_TILE + 'px', height: REST_TILE + 'px', borderRadius: REST_TILE_RADIUS + 'px' });
for (const id of ['p-beam', 'p-blades', 'p-lid']) $(id).style.transformOrigin = lensPivot;
$('p-house').style.transformOrigin = housePivot;
const show = (el, o) => { el.style.opacity = o; el.style.display = o > 0 ? '' : 'none'; };

function render(ms) {
  const f = openingFrame(ms);
  show($('night'), f.night);
  show($('raster'), f.raster);
  $('mark').style.transform = 'translate(' + f.glide * (rest.x - W / 2) + 'px,' + f.glide * (rest.y - H / 2) + 'px) scale(' + (1 + f.glide * (restScale - 1)) + ')';
  show($('badge'), f.badgeOpacity); $('badge').style.transform = 'scale(' + f.badgeScale + ')';
  $('p-beam').style.transform = 'rotate(' + f.beamDeg + 'deg)';
  $('p-house').style.transform = 'scaleX(' + f.houseX + ') scaleY(' + f.houseY + ')';
  $('p-blades').style.transform = 'rotate(' + f.bladesDeg + 'deg)';
  show($('p-lid'), f.lid > 0 ? 1 : 0); $('p-lid').style.transform = 'scale(' + f.lid + ')';
  $('name').style.opacity = f.name; $('name').style.transform = 'translateY(' + OPENING.name.rise * (1 - f.name) + 'px)';
  $('form').style.opacity = f.form; $('form').style.transform = 'translateY(' + OPENING.form.rise * (1 - f.form) + 'px)';
  $('clock').textContent = Math.round(ms) + ' ms';
  $('scrub').value = ms;
}
let raf = 0;
function play(speed) {
  cancelAnimationFrame(raf);
  if ($('reduce').checked) return render(OPENING_TOTAL);
  const start = performance.now();
  const tick = (now) => { const ms = Math.min(OPENING_TOTAL, (now - start) * speed); render(ms); if (ms < OPENING_TOTAL) raf = requestAnimationFrame(tick); };
  render(0);
  // Hold the launch-screen frame briefly, as the phone shows the native splash first.
  setTimeout(() => { raf = requestAnimationFrame(tick); }, 400);
}
$('play').onclick = () => play(1);
$('slow').onclick = () => play(0.25);
$('theme').onclick = () => { const p = $('phone'); p.classList.toggle('dark'); p.classList.toggle('light'); };
$('scrub').oninput = (e) => { cancelAnimationFrame(raf); render(Number(e.target.value)); };
$('raster').complete ? play(1) : $('raster').addEventListener('load', () => play(1));
window.preview = { render, play };
})();
</script>
</body></html>
`;

fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log('Wrote', path.relative(process.cwd(), out));
