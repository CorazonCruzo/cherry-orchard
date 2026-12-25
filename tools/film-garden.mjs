// Два плана из работающей сцены, шаг симуляции ровно в один кадр.
// node tools/film-garden.mjs [путь-к-новому-файлу.mp4]
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = resolve(process.argv[2] ?? join(root, 'docs/previews/garden-wind.mp4'));
if (existsSync(out)) throw Error('Укажите новое имя ролика. Файл уже существует ' + out);
const frames = mkdtempSync(join(tmpdir(), 'orchard-wind-'));
const fps = 24, length = 4 * fps;
const query = 'zone=overview&view=left&mood=morning&wind=.52&q=high&ui=0';
const shots = [];
for (let i=0; i<length*2; i++) {
  const t = (i % length) / (length - 1);
  const pan = .5 - .5 * Math.cos(t * Math.PI);
  const init = i === 0 ? 's.renderer.setAnimationLoop(null);' : i === length ? `
    await d.goTo("grass",{seconds:0});
    await d.setMood("golden",{seconds:0});
    d.setWind(.78);
    for (let j=0;j<15;j++) tick(performance.now(),1/${fps});` : '';
  const yaw = i < length ? -.62 + .16*pan : -.065 + .135*pan;
  const pitch = i < length ? .045 - .032*pan : .07 + .135*pan;
  const code = `
    const d=estateDirector, {stage:s,tick}=d.debug, r=s.rig;
    ${init}
    r.off.yaw = r.goal.yaw = ${yaw};
    r.off.pitch = r.goal.pitch = ${pitch};
    tick(performance.now(),1/${fps});`;
  shots.push(String(i).padStart(4, '0') + '=' + (i ? '' : query) + '@@' + code);
}

function run(bin, args) {
  const p = spawnSync(bin, args, { cwd:root, stdio:'inherit' });
  if (p.error) throw p.error;
  if (p.status !== 0) throw Error(bin + ' завершился с ошибкой');
}
try {
  run(process.execPath, ['tools/shoot.mjs','--gpu','--port','5266','--one','--wait','30',
    '--size','1600x900','--format','jpeg','--out',frames,...shots]);
  run('ffmpeg', ['-loglevel','error','-n','-framerate',String(fps),'-i',join(frames,'%04d.jpg'),
    '-vf','scale=1280:720:flags=lanczos','-an','-pix_fmt','yuv420p','-c:v','libx264',
    '-crf','20','-preset','slow','-maxrate','12M','-bufsize','16M','-movflags','+faststart',out]);
} finally {
  rmSync(frames, { recursive:true, force:true });
}
