// Запуск из корня проекта: node tools/check-garden.mjs
// Функции для замеров и проверки сцены исполняются внутри Chromium через shoot.mjs.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

async function high() {
  const d = window.estateDirector, { stage, tick } = d.debug;
  const renderer = stage.renderer, info = renderer.info, gl = renderer.getContext();
  renderer.setAnimationLoop(null);
  const frame = () => tick(performance.now(), 1/60);
  const pixel = new Uint8Array(4);
  const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
  const report = {
    gpu: gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
    size: stage.pipeline.size.toArray(),
  };
  for (const zone of ['overview','orchard','grass','bench']) {
    if (zone !== 'overview') await d.goTo(zone, {seconds:0});
    for (let i=0; i<8; i++) frame();
    sync();
    // Без этого three оставит в статистике только последний экранный прямоугольник.
    info.autoReset = false;
    info.reset();
    frame();
    const { triangles, calls } = info.render;
    info.autoReset = true;
    sync();
    const ms = [];
    for (let i=0; i<3; i++) {
      const start = performance.now();
      for (let j=0; j<20; j++) frame();
      sync();
      ms.push((performance.now()-start)/20);
    }
    report[zone] = {triangles, calls, ms};
  }
  return report;
}

async function auto() {
  const { quality, pipeline } = window.estateDirector.debug.stage;
  if (quality.fixed) throw Error('Автоподстройка выключена');
  // Пишем только фактические отрисовки. Пропущенные вызовы rAF не считаются.
  const log = [], draw = pipeline.render, windows = [];
  const wait = ms => new Promise(resolve => setTimeout(resolve,ms));
  pipeline.render = function(...args) {
    draw.apply(this,args);
    log.push({ time:performance.now(), raf:quality.at });
  };
  try {
    await wait(4000);
    for (let i=0; i<2; i++) {
      log.length = 0;
      await wait(6000);
      if (log.length < 2) throw Error('Недостаточно кадров');
      const seconds = (log.at(-1).time-log[0].time)/1000;
      const intervals = log.slice(1).map((f,k) => f.raf-log[k].raf).sort((a,b) => a-b);
      const frames = intervals.length;
      windows.push({ frames, seconds, fps:frames/seconds, median:intervals[frames>>1],
        p95:intervals[Math.floor(.95*frames)], scale:quality.k, n:quality.n });
    }
    return windows;
  } finally {
    pipeline.render = draw;
  }
}

async function tour() {
  const d = window.estateDirector, { stage:s, tick, G } = d.debug;
  const r = s.renderer, gl = r.getContext(), render = r.render.bind(r);
  const check = (ok, what) => { if (!ok) throw Error(what); };
  const step = (n=1) => { for (let i=0; i<n; i++) tick(performance.now(),.07); };
  r.setAnimationLoop(null);
  let reflections = 0;
  r.render = (scene,camera) => {
    if (camera === s.rooms.mirrorCam) reflections++;
    return render(scene,camera);
  };
  const zones = s.registry.list();
  check(zones.length === 11, 'Число зон');
  for (const {id} of zones) {
    const flight = d.goTo(id,{seconds:.52});
    for (let i=0; i<20 && s.rig.flight; i++) step();
    check(!s.rig.flight, 'Перелёт в '+id);
    step(2);
    await flight;
    check(d.state.zone === id && s.camera.position.toArray().every(Number.isFinite), id);
    check(gl.getError() === gl.NO_ERROR, 'WebGL в '+id);
    if (['dining','nursery','study'].includes(id)) {
      const w = s.registry.items.get('win-'+id), wind = s.wind.target;
      check(w.enabled(), 'Окно в '+id);
      w.act();
      check(s.wind.target !== wind, 'Ветер в '+id);
      w.act();
    }
  }
  check(reflections > 0, 'Зеркало столовой');
  for (const mood of ['noon','storm','golden','dusk','morning']) {
    await d.setMood(mood,{seconds:0});
    step(2);
    check(s.atmosphere.mood === mood, mood);
  }
  await d.goTo('overview',{seconds:0});
  for (const value of [0,1]) {
    s.ui.wind.value = value;
    s.ui.wind.dispatchEvent(new Event('input'));
    step();
    check(s.wind.target === value, 'Ползунок ветра');
  }
  d.setWind(.7);
  step(6);
  check(+s.ui.wind.value === .7 && G.uWind.value.z > 0, 'setWind');
  for (const target of [0,1]) {
    const change = d.transform('bloom',target,{seconds:.3});
    step(3);
    check(G.uBloomAmt.value > 0 && G.uBloomAmt.value < 1, 'Переход bloom');
    step(3);
    await change;
    check(G.uBloomAmt.value === target,'bloom');
  }
  await d.goTo('samovar',{seconds:0});
  d.samovar.settle(97,.6);
  s.ui.bBrew.click();
  step(34);
  const cup = s.cups.pour;
  check(cup.teaAmt > 0 && cup.waterAmt === 0,'Чайник');
  s.ui.bTap.click();
  step(34);
  s.ui.bTap.click();
  step(8);
  check(cup.teaAmt > 0 && cup.waterAmt > 0 && !s.samovar.tapOpen,'Вода в чашке');
  check(!gl.isContextLost() && gl.getError() === gl.NO_ERROR,'WebGL');
  return {zones:zones.map(z => z.id), reflections, tea:cup.teaAmt, water:cup.waterAmt};
}

const dir = mkdtempSync(join(tmpdir(),'cherry-check-'));
const view = 'zone=overview&view=left&mood=morning&ui=0';
try {
  const result = spawnSync(process.execPath, [
    'tools/shoot.mjs','--gpu','--port','5274','--size','1600x1036',
    '--wait','200','--format','jpeg','--out',dir,
    'high='+view+'&q=high@@return ('+high+')()',
    'auto='+view+'@@return ('+auto+')()',
    'tour='+view+'&q=high@@return ('+tour+')()',
  ], { stdio:'inherit' });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  rmSync(dir,{recursive:true,force:true});
}
