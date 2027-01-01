import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { buildSite, output, publishedCampusChunks } from '../scripts/build.mjs';
import { scenes } from '../src/scenes.js';

before(buildSite);
const read = file => readFile(path.join(output, file), 'utf8');

test('publishes an exact allowlist, with no research media, private files or source maps', async () => {
  const actual = (await readdir(output, { recursive: true, withFileTypes: true }))
    .filter(entry => entry.isFile())
    .map(entry => path.relative(output, path.join(entry.parentPath, entry.name)).split(path.sep).join('/')).sort();
  const expected = [
    ...publishedCampusChunks,
    '.nojekyll', 'index.html', 'scene.html', 'credits.html', 'site.css', 'preview.js', 'LICENSE', 'LICENSE-three.txt', 'LICENSE-geometry.txt',
    ...['.nojekyll', 'index.html', 'styles.css', 'DESIGN.md', 'LICENSE', 'LICENSE-three.txt', 'assets/scene.js',
      'assets/models/SOURCES.md', 'assets/models/kenney-assistant/character.glb',
      'assets/models/kenney-assistant/Textures/colormap.png', 'assets/models/kenney-fountain/pavement-fountain.glb',
      'assets/models/kenney-fountain/Textures/colormap.png'].map(file => `scenes/knowledge/${file}`),
    ...['index.html', 'style.css', 'assets/scene.js', 'LICENSE-font.txt', 'LICENSE-qingming.txt', 'data/campus.json', 'data/provenance.json',
      'data/gongzi-source.json', 'data/second-gate-anchor.json', 'data/old-library-match.json',
      'data/source-footprint.json', 'data/campus-context.json', 'data/landscape-evidence.json'].map(file => `scenes/campus/${file}`),
    ...['index.html', 'assets/scene.js', 'assets/leaves/maple-color.png', 'assets/leaves/Normal.png',
      'assets/leaves/Roughness.png', 'assets/leaves/SOURCE.json'].map(file => `scenes/courtyard/${file}`),
    ...['index.html', 'style.css', 'studio.js', 'vendor/p5.min.js', 'vendor/p5.js',
      'vendor/LICENSE.txt'].map(file => `scenes/wind-print/${file}`),
    ...['index.html', 'knowledge-prototype.html', 'sources.html', 'sources.css',
      'knowledge-experiments/gallery.js', 'knowledge-experiments/gallery.css',
      'knowledge-prototype/app.js', 'knowledge-prototype/data.js', 'knowledge-prototype/style.css',
      'knowledge-prototype/fish.svg', 'knowledge-prototype/snake.svg',
      'knowledge-prototype/framework.svg'].map(file => `scenes/knowledge-atlas/${file}`),
    ...['index.html', 'transfer/index.html', 'transfer-math.js', 'zhurong.js', 'icenter-rover.js',
      'knowledge/index.html', 'knowledge/knowledge.css', 'knowledge/knowledge.js',
      ...['course','hardware','running-gear','platform','sampler','gravel-scoop','links','lesson'].map(name=>`knowledge/${name}.js`),
      'materials/school-hub.png','materials/school-hub-normal.png',
      'transfer/space/index.html', 'transfer/space/space.css', 'transfer/space/exhibit.js', 'transfer/space/orbits.js',
      ...['earth','mars','sun','galaxy'].map(name=>`transfer/space/maps/${name}.webp`),
      'materials/mer-cells.png', 'materials/mer-cells-normal.png', 'materials/blanket-normal.jpg',
      'models/perseverance.glb', 'models/ingenuity.glb', 'models/curiosity.glb',
      'models/mer_spirit_opportunity.glb', 'vendor/three-bundle.js',
      'vendor/draco/draco_wasm_wrapper.js', 'vendor/draco/draco_decoder.wasm'].map(file => `scenes/mars-rover/${file}`),
    'scenes/microduck/index.html',
    'scenes/mars-lab/index.html', 'scenes/mars-lab/v2/index.html',
    ...['index.html', 'styles.css', 'README.md',
      ...['app', 'charts', 'content', 'diagrams', 'solvers'].map(name => `src/${name}.js`),
      'data/quant-data.json', 'dispatch.html', 'dispatch.css', 'src/dispatch.js', 'data/districts.json',
      ...['regions_2023', 'food_weights_100', 'city_humidity_1997', 'real_estate_20',
        'tire_wear_anova', 'supermarket_sales', 'hub_distance_matrix'].map(name => `data/${name}.csv`),
      ...['opt_fig1_1_prod', 'opt_fig1_2_lp', 'opt_fig2_1c_lp', 'opt_fig2_2_auto',
        'opt_fig4_1_net', 'opt_fig4_2_flow', 'opt_fig5_1_5_2', 'opt_fig6_1_6_2d',
        'rep_fig1_framework', 'rep_fig2_stats', 'rep_fig3_opt_network', 'rep_fig4_sensitivity',
        'stat_fig2_1_hist', 'stat_fig2_2_box', 'stat_fig2_2_qq', 'stat_fig3_1_3_3',
        'stat_fig4_1_reg', 'stat_fig4_2_diag', 'stat_fig5_1_tire', 'stat_fig5_2_supermarket'].map(name => `assets/figures/${name}.webp`),
    ].map(file => `scenes/quant-analysis/${file}`),
  ].sort();
  assert.equal(publishedCampusChunks.length, 2, 'Only the deferred exporter and shared runtime are separate chunks');
  for (const file of publishedCampusChunks) assert.match(file, /^scenes\/campus\/assets\/chunks\/(?:chunk|GLTFExporter)-[A-Z0-9]{8}\.js$/);
  assert.deepEqual(actual, expected);
});

test('every entry opens a distinct route under the repository subpath', async () => {
  const home = await read('index.html');
  const preview = await read('scene.html');
  const base = new URL('https://example.test/GenWorld/');
  assert.deepEqual(scenes.map(scene => scene.id), ['knowledge', 'campus', 'courtyard', 'wind-print', 'knowledge-atlas', 'mars-rover', 'microduck', 'mars-lab', 'quant-analysis']);
  assert.equal(new Set(scenes.map(scene => scene.source)).size, scenes.length);
  assert.deepEqual(scenes.map(scene => scene.number), ['01', '02', '03', '04', '05', '06', '07', '08', '09']);
  for (const scene of scenes) {
    const href = scene.standalone ? scene.source : `scene.html?scene=${scene.id}`;
    assert.ok(home.includes(`class="scene-card ${scene.id}" href="${href}"`));
    assert.ok(preview.includes(`data-scene="${scene.id}" href="${href}"`));
    const route = new URL(scene.source, base);
    assert.ok(route.pathname.startsWith('/GenWorld/scenes/'));
    await access(path.join(output, route.pathname.slice('/GenWorld/'.length), 'index.html'));
  }
  assert.doesNotMatch(home + preview, /scene\.html\?scene=shunde|data-scene="shunde"/);
  assert.match(await read('scenes/campus/index.html'), /id="view-shunde"/);
});

test('dispatch is playable from both the catalog and the quantitative analysis lab', async () => {
  assert.match(await read('index.html'), /class="edition-link" href="scenes\/quant-analysis\/dispatch\.html"/);
  assert.match(await read('scenes/quant-analysis/index.html'), /href="dispatch\.html"/);
  const outlines = JSON.parse(await read('scenes/quant-analysis/data/districts.json'));
  for (const code of ['BJ','SH','TJ','JS','ZJ','GD','FJ','HB','CQ','NM']) {
    assert.match(outlines[code], /^M[\d., MZ-]+Z$/);
  }
});

test('keeps the original Mars lab byte-identical and offers both editions from the same catalog entry', async () => {
  const original = await readFile(path.resolve(import.meta.dirname, '../../mars-lab/index.html'));
  const published = await readFile(path.join(output, 'scenes/mars-lab/index.html'));
  assert.ok(published.equals(original));
  assert.equal(createHash('sha256').update(published).digest('hex'),
    '8baad3e5730fe12b18db7a162973bdbd6fade9f3fd29fa7d74bab323188e6c46');
  assert.match(await read('index.html'), /class="edition-link" href="scenes\/mars-lab\/v2\/"/);
  assert.match(await read('scene.html'), /data-scene="mars-lab-v2" href="scenes\/mars-lab\/v2\/"/);
});

test('the morning cut shares all original media and is independently playable offline', async () => {
  const original = await read('scenes/mars-lab/index.html');
  const v2 = await read('scenes/mars-lab/v2/index.html');
  const media = html => JSON.parse(html.match(/const ASSETS=(\{.+\});\n/)[1]);
  const source = media(original), next = media(v2);
  for (const [key, value] of Object.entries(source)) {
    assert.ok(next[key] === value, `Missing shared asset ${key}`);
  }
  assert.ok(next.chimes.startsWith('data:audio/mpeg;') && next.dorm.startsWith('data:image/webp;'));
  assert.ok(!v2.includes('东墙') && !v2.includes('@@'));
  const markup = v2.split('<script')[0];
  for (const [, url] of markup.matchAll(/(?:href|src)="([^"]+)"/g)) {
    assert.ok(url.startsWith('data:'), 'V2 must not depend on another page or on a CDN');
  }
  assert.ok(markup.includes('Copyright 2014-2021 Adobe') && markup.includes('SIL OPEN FONT LICENSE'));
});

test('all local links and scripts in published HTML resolve', async () => {
  for (const file of ['index.html', 'scene.html', 'credits.html', 'scenes/knowledge/index.html',
    'scenes/campus/index.html', 'scenes/courtyard/index.html', 'scenes/wind-print/index.html',
    'scenes/knowledge-atlas/index.html', 'scenes/knowledge-atlas/knowledge-prototype.html',
    'scenes/knowledge-atlas/sources.html', 'scenes/mars-rover/index.html', 'scenes/mars-rover/transfer/index.html',
    'scenes/mars-rover/transfer/space/index.html', 'scenes/mars-rover/knowledge/index.html',
    'scenes/quant-analysis/index.html', 'scenes/quant-analysis/dispatch.html']) {
    const base = new URL(file, 'https://example.test/GenWorld/');
    for (const [, link] of (await read(file)).matchAll(/(?:href|src)="([^"]+)"/g)) {
      const url = new URL(link, base);
      if (url.origin !== base.origin) continue;
      assert.ok(url.pathname.startsWith('/GenWorld/'), `Root-absolute link in ${file}: ${link}`);
      const target = url.pathname.slice('/GenWorld/'.length);
      await access(path.join(output, target, target.endsWith('/') ? 'index.html' : ''));
    }
  }
});

test('retains third-party attribution and downloadable map databases', async () => {
  assert.match(await read('LICENSE'), /MIT License/);
  assert.match(await read('LICENSE-three.txt'), /Copyright/);
  assert.match(await read('LICENSE-geometry.txt'), /Mike Fogel/);
  assert.match(await read('LICENSE-geometry.txt'), /Alexander Milevski/);
  assert.match(await read('LICENSE-geometry.txt'), /public domain/);
  assert.match(await read('scenes/campus/LICENSE-font.txt'), /SIL OPEN FONT LICENSE/);
  assert.match(await read('scenes/campus/LICENSE-qingming.txt'), /Copyright \(c\) 2026 BubuAi/);
  assert.match(await read('scenes/campus/assets/scene.js'), /Copyright \(c\) 2026 BubuAi/);
  assert.match(await read('scenes/knowledge/assets/models/SOURCES.md'), /CC0/);
  assert.equal(JSON.parse(await read('scenes/courtyard/assets/leaves/SOURCE.json')).license, 'CC0');
  assert.equal(JSON.parse(await read('scenes/campus/data/campus.json')).type, 'FeatureCollection');
  assert.equal(JSON.parse(await read('scenes/campus/data/landscape-evidence.json')).source.sha256.length, 64);
  assert.match(await read('credits.html'), /ODbL 1\.0/);
  assert.match(await read('scenes/wind-print/vendor/LICENSE.txt'), /GNU LESSER GENERAL PUBLIC LICENSE/);
  assert.match(await read('credits.html'), /LGPL 2\.1/);
});

test('retains the full Anatomy MIT notice in both shared exhibit bundles', async () => {
  const source = await readFile(path.resolve(import.meta.dirname, '..', '..', '..', 'shared', 'knowledge-labs', 'anatomy-finishes.js'), 'utf8');
  const notice = source.slice(source.indexOf('MIT License'), source.indexOf('*/')).split('\n')
    .map(line => line.trim().replace(/^\* ?/, '').trim()).filter(Boolean);
  for (const file of ['scenes/campus/assets/scene.js', 'scenes/knowledge/assets/scene.js']) {
    const bundle = await read(file);
    for (const line of notice) assert.ok(bundle.includes(line), `Missing Anatomy license line in ${file}: ${line}`);
  }
  assert.match(await read('credits.html'), /Copyright \(c\) 2026 Ryan/);
});
