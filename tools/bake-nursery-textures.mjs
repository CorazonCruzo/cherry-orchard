#!/usr/bin/env node
// Запекает все процедурные текстуры детской (sheet, weave, laceEdge, curtainLace, linen, wood, brass, horseHair)
// из живых ES-модулей через headless Chromium + CDP в PNG-файлы для Blender (0 сторонних пакетов).
// Запуск: node tools/bake-nursery-textures.mjs [--port 5260] [--out /tmp/nursery-blender/textures]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { setTimeout as pause } from 'node:timers/promises';

const args = process.argv.slice(2);
let port = '5260';
let outDir = '/tmp/nursery-blender/textures';
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--port') port = args[++i];
  else if (args[i] === '--out') outDir = path.resolve(args[++i]);
}
fs.mkdirSync(outDir, { recursive: true });

const bin = ['/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome'].find(p => fs.existsSync(p));
if (!bin) throw new Error('Chromium не найден');

const profile = fs.mkdtempSync('/tmp/orchard-bake-');
const chrome = spawn(bin, [
  '--headless=new', '--no-first-run', '--mute-audio', '--hide-scrollbars',
  '--disable-extensions', '--disable-background-networking', '--remote-debugging-port=0',
  `--user-data-dir=${profile}`, '--window-size=256,256',
  '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', 'about:blank',
], { stdio: 'ignore', detached: true });

const cleanup = () => {
  try { process.kill(-chrome.pid, 'SIGKILL'); } catch { try { chrome.kill('SIGKILL'); } catch {} }
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 150);
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
};

try {
  for (let i = 0; i < 120 && !fs.existsSync(profile + '/DevToolsActivePort'); i++) await pause(100);
  const cdpPort = fs.readFileSync(profile + '/DevToolsActivePort', 'utf8').split('\n')[0];
  const pages = await (await fetch(`http://127.0.0.1:${cdpPort}/json/list`)).json();
  const page = pages.find(p => p.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  const calls = new Map();
  let seq = 0;
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id && calls.has(m.id)) {
      const [y, n] = calls.get(m.id);
      calls.delete(m.id);
      m.error ? n(new Error(m.error.message)) : y(m.result);
    }
  };
  const call = (method, params = {}) => new Promise((y, n) => {
    const id = ++seq;
    calls.set(id, [y, n]);
    ws.send(JSON.stringify({ id, method, params }));
  });
  await call('Page.enable');
  await call('Runtime.enable');
  // Переходим на корень dev-сервера, чтобы importmap и ES-модули работали с того же origin (без запуска 3D-сцены!)
  await call('Page.navigate', { url: `http://127.0.0.1:${port}/index.html?bake=1` });
  await pause(600);

  const bakeExpr = `(async () => {
    const [rt, wt, hc] = await Promise.all([
      import('/src/rooms/textures.js'),
      import('/src/world/textures.js'),
      import('/src/rooms/horse-coat.js'),
    ]);
    function texToDataUrl(t) {
      if (!t || !t.image) return null;
      const img = t.image;
      if (img instanceof HTMLCanvasElement) return img.toDataURL('image/png');
      if (img.data && img.width && img.height) {
        const w = img.width, h = img.height;
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const ctx = c.getContext('2d');
        const id = ctx.createImageData(w, h);
        const src = img.data;
        // DataTexture в Three.js имеет flipY = false (y=0 внизу) -> переворачиваем по Y для PNG/Blender!
        const flip = !t.flipY;
        for (let y = 0; y < h; y++) {
          const sy = flip ? (h - 1 - y) : y;
          const sOff = sy * w * 4;
          const dOff = y * w * 4;
          for (let x = 0; x < w * 4; x++) id.data[dOff + x] = src[sOff + x];
        }
        ctx.putImageData(id, 0, 0);
        return c.toDataURL('image/png');
      }
      return null;
    }
    const lin = wt.linen();
    const wd = wt.wood();
    const br = wt.brass();
    const hm = hc.horseCoatMaterials();
    const out = {
      'sheet.png':             texToDataUrl(rt.sheet_()),
      'weave.png':             texToDataUrl(rt.weave()),
      'bed-throw.png':         texToDataUrl(rt.bedThrowTex()),
      'lace-edge.png':         texToDataUrl(wt.laceEdge()),
      'curtain-lace.png':      texToDataUrl(wt.curtainLace()),
      'linen-albedo.png':      texToDataUrl(lin.map),
      'linen-normal.png':      texToDataUrl(lin.normalMap),
      'wood-albedo.png':       texToDataUrl(wd.map),
      'wood-normal.png':       texToDataUrl(wd.normalMap),
      'wood-rough.png':        texToDataUrl(wd.roughnessMap),
      'brass-albedo.png':      texToDataUrl(br.map),
      'brass-normal.png':      texToDataUrl(br.normalMap),
      'brass-rough.png':       texToDataUrl(br.roughnessMap),
      'horse-hair-albedo.png': texToDataUrl(hm.horseHair.map),
      'horse-hair-normal.png': texToDataUrl(hm.horseHair.normalMap),
    };
    return out;
  })()`;

  const { result, exceptionDetails } = await call('Runtime.evaluate', {
    expression: bakeExpr,
    returnByValue: true,
    awaitPromise: true,
  });
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text);

  const podmanTex = path.join(os.homedir(), '.local/share/blender-podman/tmp/nursery-blender/textures');
  const mirror = outDir === '/tmp/nursery-blender/textures' && fs.existsSync(path.join(os.homedir(), '.local/share/blender-podman/tmp'));
  if (mirror) fs.mkdirSync(podmanTex, { recursive: true });

  let count = 0;
  for (const [fname, dataUrl] of Object.entries(result.value || {})) {
    if (!dataUrl || !dataUrl.startsWith('data:image/png;base64,')) {
      console.warn('Пропущено:', fname);
      continue;
    }
    const buf = Buffer.from(dataUrl.slice('data:image/png;base64,'.length), 'base64');
    fs.writeFileSync(path.join(outDir, fname), buf);
    if (mirror) fs.writeFileSync(path.join(podmanTex, fname), buf);
    count++;
    console.log(`  ${fname.padEnd(24)} ${(buf.length / 1024).toFixed(1)} КБ`);
  }
  console.log(`Запечено процедурных текстур: ${count}`);
  ws.close();
} finally {
  cleanup();
}
