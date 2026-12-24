// Контрольные снимки без сторонних пакетов: Chromium без окна + DevTools Protocol.
//   node tools/shoot.mjs [--gpu|--sw] [--size 1600x900] [--dpr 1] [--port 5261] [--out docs/previews] [--wait мс] [--format png|jpeg] имя=запрос …
//   node tools/shoot.mjs --sw overview='zone=overview&mood=golden' samovar='zone=samovar'
// Каждый снимок делает свежий браузер: иначе сцены копятся в памяти. --one — все снимки в одной вкладке, без перезагрузки.
// Сценарий между загрузкой и снимком: имя=запрос@@код (выполняется на странице, может вернуть Promise).
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { setTimeout as pause } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
const args = process.argv.slice(2), opt = { size: '1600x900', dpr: '1', port: '5261', out: 'docs/previews', wait: '1200', path: '', format: 'png' }, shots = []; let mode = 'sw', keep = false;
for (let i = 0; i < args.length; i++) { const a = args[i]; if (a === '--gpu') mode = 'gpu'; else if (a === '--sw') mode = 'sw'; else if (a === '--one') keep = true; else if (a.startsWith('--')) opt[a.slice(2)] = args[++i]; else { const k = a.indexOf('='); shots.push([a.slice(0, k), ...a.slice(k + 1).split('@@')]); } }
const root = fileURLToPath(new URL('..', import.meta.url)), [W, H] = opt.size.split('x').map(Number), out = opt.out.startsWith('/') ? opt.out : root + opt.out; fs.mkdirSync(out, { recursive: true });
const server = spawn('python3', [root + 'tools/serve.py', opt.port], { stdio: 'ignore' }), bin = ['/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome'].find(p => fs.existsSync(p));
let errors = 0, now = null;
const stop = () => { now?.close(); now = null; server.kill(); };
process.on('exit', stop); for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => { stop(); process.exit(1); });

/** Браузер на один снимок. Если он упал, все ожидания сразу получают ошибку. */
async function open() {
  const profile = fs.mkdtempSync('/tmp/orchard-'), chrome = spawn(bin, ['--headless=new', '--no-first-run', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--hide-scrollbars', '--disable-extensions', '--disable-background-networking', '--remote-debugging-port=0', `--user-data-dir=${profile}`, `--window-size=${W},${H}`,
    ...(mode === 'gpu' ? ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=gl'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']), 'about:blank'], { stdio: 'ignore', detached: true });
  const b = now = { close() { if (b.gone) return; b.gone = true; b.ws?.close(); try { process.kill(-chrome.pid, 'SIGKILL'); } catch { chrome.kill('SIGKILL'); } Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250); fs.rmSync(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 120 }); } };
  for (let i = 0; i < 150 && !fs.existsSync(profile + '/DevToolsActivePort'); i++) await pause(100);
  const port = fs.readFileSync(profile + '/DevToolsActivePort', 'utf8').split('\n')[0], page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(p => p.type === 'page');
  const ws = b.ws = new WebSocket(page.webSocketDebuggerUrl), calls = new Map(); let id = 0; await new Promise((y, n) => { ws.onopen = y; ws.onerror = n; });
  ws.onclose = () => { b.dead = true; for (const c of calls.values()) c[1](Error('браузер закрылся: возможно, не хватило памяти')); calls.clear(); };
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { const c = calls.get(m.id); calls.delete(m.id); m.error ? c[1](Error(m.error.message)) : c[0](m.result); return; } const p = m.params;
    if (m.method === 'Runtime.exceptionThrown') { errors++; console.log('ИСКЛЮЧЕНИЕ', p.exceptionDetails.exception?.description?.slice(0, 1500) ?? p.exceptionDetails.text); }
    if (m.method === 'Runtime.consoleAPICalled') { const t = p.args.map(a => a.value ?? a.description).join(' ').slice(0, 2600); if (['error', 'warning', 'assert'].includes(p.type)) errors++; console.log(`[${p.type}]`, t); }
    if (m.method === 'Log.entryAdded' && ['error', 'warning'].includes(p.entry.level)) { if (!/GPU stall due to ReadPixels|AudioContext/.test(p.entry.text)) { errors++; console.log('[журнал]', p.entry.text.slice(0, 600), p.entry.url ?? ''); } } };
  b.call = (method, params = {}) => b.dead ? Promise.reject(Error('браузер закрылся: возможно, не хватило памяти')) : new Promise((y, n) => { calls.set(++id, [y, n]); ws.send(JSON.stringify({ id, method, params })); });
  b.ev = async x => { const { result, exceptionDetails: d } = await b.call('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (d) throw Error(d.exception?.description ?? d.text); return result.value; };
  for (const d of ['Page', 'Runtime', 'Log']) await b.call(d + '.enable');
  await b.call('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: +opt.dpr, mobile: W < 700 });
  return b;
}
try {
  for (const [name, query, code] of shots) {
    const t0 = Date.now();
    if (!now) {
      await open(); await now.call('Page.navigate', { url: `http://127.0.0.1:${opt.port}/${opt.path}?${query}` });
      for (let i = 0; ; i++) { await pause(150); if (now.dead) throw Error('браузер закрылся: возможно, не хватило памяти'); if (await now.ev('window.__ready === true').catch(() => false)) break; if (i > 1600) throw Error('сцена не собралась'); }
    }
    if (code) { const r = await now.ev(`(async()=>{${code}})()`); if (r !== undefined && r !== null) console.log(name, '→', JSON.stringify(r)); }
    await pause(+opt.wait);
    const { data } = await now.call('Page.captureScreenshot', opt.format === 'jpeg' ? { format: 'jpeg', quality: 92 } : { format: 'png' }); fs.writeFileSync(`${out}/${name}.${opt.format === 'jpeg' ? 'jpg' : 'png'}`, Buffer.from(data, 'base64'));
    console.log('снимок', name, ((Date.now() - t0) / 1000).toFixed(1) + ' с'); if (!keep) { now.close(); now = null; await pause(400); }
  }
  console.log(errors ? `Замечаний в консоли: ${errors}` : 'Консоль чистая'); process.exitCode = errors ? 1 : 0;
} catch (e) { console.log('ОШИБКА', e.message); process.exitCode = 1; } finally { stop(); process.exit(); }
