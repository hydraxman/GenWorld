import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const lab = import.meta.dirname;
const read = file => readFile(path.join(lab, file), 'utf8');

function between(source, start, end) {
  const first = source.indexOf(start);
  const last = source.indexOf(end, first + start.length);
  if (first < 0 || last < 0) throw new Error(`Missing Mars lab source section: ${start}`);
  return source.slice(first + start.length, last);
}

// The published original is immutable. Read its media manifest as data, never run its player.
export async function sharedMedia() {
  const original = await read('index.html');
  return {
    assets: JSON.parse(between(original, '<script>const ASSETS=', ';\n')),
    sky: between(original, '<img src="', '" id="universe"'),
    mark: between(original, '<link rel="icon" href="', '">'),
    css: between(original, '<style>', '</style>'),
    license: between(original, '<details><summary>许可与署名</summary><pre>', '</pre>'),
  };
}

export async function buildMarsLab(output, publishedRuntime) {
  const { assets, sky, mark, css, license } = await sharedMedia();
  const encode = async (name, mime) =>
    `data:${mime};base64,${(await readFile(path.join(lab, 'art', name))).toString('base64')}`;
  for (const name of ['lookout', 'dorm', 'forge', 'head', 'mount', 'measure']) {
    assets[name] = await encode(`${name}.webp`, 'image/webp');
  }
  assets.chimes = await encode('morning.mp3', 'audio/mpeg');
  const extra = (await read('src/morning.css')).replace('@@GLYPHS', await encode('morning.woff', 'font/woff'));
  const rover = await read('../mars-rover/index.html');
  const surface = between(rover, 'function marsHeight(x, z)', '// Dust motes & wheel puffs');
  const { outputFiles } = await build({
    entryPoints: [path.join(lab, 'src', 'app.js')],
    bundle: true, minify: true, write: false, format: 'esm', target: 'es2022',
    plugins: [publishedRuntime, { name: 'mars-surface', setup(context) {
      context.onResolve({ filter: /^mars-surface$/ }, () => ({ path: 'terrain', namespace: 'mars' }));
      context.onLoad({ filter: /.*/, namespace: 'mars' }, () => ({
        contents: `import * as THREE from 'three';
          export function buildTerrain(scene) {function marsHeight(x, z)${surface}
          return {terrainMesh,surfaceHeight}}`,
        resolveDir: lab,
      }));
    } }],
  });
  const app = `const ASSETS=${JSON.stringify(assets)};\n${outputFiles[0].text}`;
  const page = (await read('src/template.html')).replaceAll('@@MARK', mark).replace('@@SKY', sky)
    .replace('@@CSS', () => css + extra).replace('@@LICENSE', () => license)
    .replace('@@APP', () => app.replaceAll(/<\/script/gi, '<\\/script'));
  await mkdir(output, { recursive: true });
  await writeFile(path.join(output, 'index.html'), page.replaceAll('\r\n', '\n'));
}
