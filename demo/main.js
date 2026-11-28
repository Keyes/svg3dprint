// Uses the library the way a consumer would: the built package, bundled by Vite with no extra config.
import { build, init } from '../dist/index.js';
import { createView } from './view3d.js';

const $ = (id) => document.getElementById(id);
// Bundled as strings so the static build (GitHub Pages) needs no files outside demo/.
const FIXTURES = import.meta.glob('../test/fixtures/{flat-logo,illustrator,text-woff2}.svg', { query: '?raw', import: 'default', eager: true });
let source = null, name = 'drawing', result = null;
const view = createView($('view3d'));

window.svg3dprint = { state: () => ({ source: !!source, result }) }; // for automated checks

function download(data, filename, type) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function run() {
  if (!source) return;
  $('status').textContent = 'Building…';
  const t0 = performance.now();
  try {
    const width = parseFloat($('width').value);
    result = await build(source, {
      ...($('mode').value === 'relief' && { base: 1.2 }),
      ...(width > 0 && { width }),
      check: { minFeature: parseFloat($('minFeature').value) || 0.35 },
    });
    const ms = performance.now() - t0;
    $('preview').innerHTML = result.previewSvg();
    view.show(result.toSTL().map((f, i) => ({ data: f.data, color: result.layers[i].color })));
    const [x, y, z] = result.size;
    $('layers').innerHTML = '<tr><th>Part</th><th>z (mm)</th><th>Volume</th><th>Check</th></tr>' + result.layers.map((l) => {
      const { thin, gaps, floating } = l.issues;
      const problems = [thin && `${thin} too thin`, gaps && `${gaps} gaps`, floating && `${floating} floating`].filter(Boolean).join(', ');
      return `<tr><td><span class="swatch" style="background:${l.color}"></span> ${l.name}</td><td>${l.z}–${(l.z + l.height).toFixed(2)}</td><td>${l.volume.toFixed(0)} mm³</td><td class="${problems ? 'bad' : 'ok'}">${problems || 'ok'}</td></tr>`;
    }).join('');
    $('warnings').innerHTML = result.warnings.map((w) => `<li>${w.message}</li>`).join('');
    $('status').textContent = `${name}: ${x.toFixed(1)} × ${y.toFixed(1)} × ${z.toFixed(2)} mm, built in ${ms.toFixed(0)} ms`;
    $('dl3mf').disabled = $('dlstl').disabled = false;
  } catch (e) {
    result = null;
    $('status').textContent = `Error: ${e.message}`;
    console.error(e);
  }
}

async function load(text, filename) {
  source = text;
  name = filename.replace(/\.svg$/i, '');
  await run();
}

for (const [path, text] of Object.entries(FIXTURES)) {
  const f = path.split('/').pop();
  const b = Object.assign(document.createElement('button'), { textContent: f.replace('.svg', '') });
  b.onclick = () => load(text, f);
  $('fixtures').append(b);
}
$('file').onchange = async (e) => { const f = e.target.files[0]; if (f) await load(await f.text(), f.name); };
// Rebuild whenever a setting changes; there is no separate Build step.
for (const id of ['mode', 'width', 'minFeature']) $(id).onchange = run;
$('dl3mf').onclick = async () => download(await result.to3MF(name), `${name}.3mf`, 'model/3mf');
$('dlstl').onclick = () => { for (const f of result.toSTL()) download(f.data, `${name}.${f.name}.stl`, 'model/stl'); };

const t0 = performance.now();
init().then(() => {
  $('status').textContent = `Geometry kernel ready (${(performance.now() - t0).toFixed(0)} ms). Pick an SVG.`;
}, (e) => {
  $('status').textContent = `Geometry kernel failed to load: ${e.message}`;
  console.error(e);
});
