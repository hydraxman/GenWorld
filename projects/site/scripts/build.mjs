import { build } from 'esbuild';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildKnowledgePages } from '../../knowledge-tower/scripts/build-pages.mjs';
import { buildMarsLab } from '../../mars-lab/build.mjs';
import { destinations, scenes } from '../src/scenes.js';
import {verifyPackedQingming} from '../../tsinghua-campus/scripts/pack-qingming.mjs';

const site = path.resolve(import.meta.dirname, '..');
const repository = path.resolve(site, '..', '..');
export const output = path.join(repository, 'output', 'pages');
export let publishedCampusChunks = [];

const sceneHref = scene => scene.standalone ? scene.source : `scene.html?scene=${scene.id}`;

// Imported models may have their own node_modules in the Pages checkout.
const publishedRuntime = {
  name: 'published-runtime-dependencies',
  setup(context) {
    context.onResolve({ filter: /^(?:three(?:\/|$)|polygon-clipping$)/ }, args =>
      ({ path: fileURLToPath(import.meta.resolve(args.path)) }));
  },
};

async function copy(source, destination) {
  await mkdir(path.dirname(destination), { recursive: true });
  await cp(source, destination);
}

export async function buildSite() {
  await verifyPackedQingming();
  await rm(output, { recursive: true, force: true });
  await mkdir(output, { recursive: true });
  const cards = scenes.map(scene => {
    const card = `<a class="scene-card ${scene.id}" href="${sceneHref(scene)}">
    <div class="card-art" data-number="${scene.number}" aria-hidden="true"><div class="mini-model"></div></div>
    <div class="card-copy"><span class="card-category">${scene.category}</span>
    <div class="card-heading"><h3>${scene.title}</h3><span aria-hidden="true">↗</span></div>
    <span class="card-english">${scene.english}</span><p class="card-description">${scene.description}</p>
    <span class="card-detail">${scene.detail}</span></div></a>`;
    if (!scene.alternate) return card;
    return `<div class="edition-pair">${card}
      <a class="edition-link" href="${sceneHref(scene.alternate)}" aria-label="${scene.title} · ${scene.alternate.title}">${scene.alternate.title} <span aria-hidden="true">↗</span></a></div>`;
  }).join('\n');
  const links = destinations.map(scene =>
    `<a data-scene="${scene.id}" href="${sceneHref(scene)}">${scene.title}</a>`).join('');
  for (const file of ['index.html', 'scene.html']) {
    const html = (await readFile(path.join(site, file), 'utf8'))
      .replace('<!-- SCENE_CARDS -->', cards).replace('<!-- SCENE_LINKS -->', links)
      .replace('<!-- SCENE_COUNT -->', String(scenes.length).padStart(2, '0'));
    await writeFile(path.join(output, file), html);
  }
  for (const file of ['site.css', 'credits.html']) await copy(path.join(site, file), path.join(output, file));
  const splaytree = await readFile(path.join(repository, 'node_modules', 'splaytree', 'Readme.md'), 'utf8');
  const notice = splaytree.indexOf('The MIT License (MIT)');
  if (notice < 0) throw new Error('Missing splaytree license notice');
  await writeFile(path.join(output, 'LICENSE-geometry.txt'), [
    'polygon-clipping\n' + await readFile(path.join(repository, 'node_modules', 'polygon-clipping', 'LICENSE.md'), 'utf8'),
    'splaytree\n' + splaytree.slice(notice),
    'robust-predicates\n' + await readFile(path.join(repository, 'node_modules', 'robust-predicates', 'LICENSE'), 'utf8'),
  ].join('\n\n'));
  for (const [source, destination] of [
    ['LICENSE', 'LICENSE'], ['node_modules/three/LICENSE', 'LICENSE-three.txt'],
    ['projects/tsinghua-campus/index.html', 'scenes/campus/index.html'],
    ['projects/tsinghua-campus/style.css', 'scenes/campus/style.css'],
    ['projects/tsinghua-campus/src/second-gate-font-OFL.txt', 'scenes/campus/LICENSE-font.txt'],
    ['projects/tsinghua-campus/src/vendor/qingming/LICENSE.txt', 'scenes/campus/LICENSE-qingming.txt'],
    ['projects/courtyard/viewer.html', 'scenes/courtyard/index.html'],
    ['projects/wind-print/index.html', 'scenes/wind-print/index.html'],
    ['projects/wind-print/style.css', 'scenes/wind-print/style.css'],
    ['node_modules/p5/lib/p5.min.js', 'scenes/wind-print/vendor/p5.min.js'],
    ['node_modules/p5/lib/p5.js', 'scenes/wind-print/vendor/p5.js'],
    ['node_modules/p5/license.txt', 'scenes/wind-print/vendor/LICENSE.txt'],
    ['projects/mars-rover/index.html', 'scenes/mars-rover/index.html'],
    ['projects/mars-rover/models/perseverance.glb', 'scenes/mars-rover/models/perseverance.glb'],
    ['projects/mars-rover/models/ingenuity.glb', 'scenes/mars-rover/models/ingenuity.glb'],
    ['projects/mars-rover/models/curiosity.glb', 'scenes/mars-rover/models/curiosity.glb'],
    ['projects/mars-rover/models/mer_spirit_opportunity.glb', 'scenes/mars-rover/models/mer_spirit_opportunity.glb'],
    ['projects/mars-rover/vendor/three-bundle.js', 'scenes/mars-rover/vendor/three-bundle.js'],
    ['projects/mars-rover/vendor/draco/draco_wasm_wrapper.js', 'scenes/mars-rover/vendor/draco/draco_wasm_wrapper.js'],
    ['projects/mars-rover/vendor/draco/draco_decoder.wasm', 'scenes/mars-rover/vendor/draco/draco_decoder.wasm'],
    ['projects/microduck/index.html', 'scenes/microduck/index.html'],
    ['projects/mars-lab/index.html', 'scenes/mars-lab/index.html'],
  ]) await copy(path.join(repository, source), path.join(output, destination));
  for (const file of [
    'index.html', 'styles.css', 'README.md',
    ...['app', 'charts', 'content', 'diagrams', 'solvers'].map(name => `src/${name}.js`),
    'data/quant-data.json', 'dispatch.html', 'dispatch.css', 'src/dispatch.js', 'data/districts.json',
    ...['regions_2023', 'food_weights_100', 'city_humidity_1997', 'real_estate_20',
      'tire_wear_anova', 'supermarket_sales', 'hub_distance_matrix'].map(name => `data/${name}.csv`),
    ...['opt_fig1_1_prod', 'opt_fig1_2_lp', 'opt_fig2_1c_lp', 'opt_fig2_2_auto',
      'opt_fig4_1_net', 'opt_fig4_2_flow', 'opt_fig5_1_5_2', 'opt_fig6_1_6_2d',
      'rep_fig1_framework', 'rep_fig2_stats', 'rep_fig3_opt_network', 'rep_fig4_sensitivity',
      'stat_fig2_1_hist', 'stat_fig2_2_box', 'stat_fig2_2_qq', 'stat_fig3_1_3_3',
      'stat_fig4_1_reg', 'stat_fig4_2_diag', 'stat_fig5_1_tire', 'stat_fig5_2_supermarket'].map(name => `assets/figures/${name}.webp`),
  ]) await copy(path.join(repository, 'projects', 'quant-analysis', file), path.join(output, 'scenes', 'quant-analysis', file));
  await buildMarsLab(path.join(output, 'scenes', 'mars-lab', 'v2'), publishedRuntime);
  for (const file of ['transfer/index.html', 'transfer-math.js', 'zhurong.js', 'icenter-rover.js',
    'knowledge/index.html', 'knowledge/knowledge.css', 'knowledge/knowledge.js',
    ...['course','hardware','running-gear','platform','sampler','gravel-scoop','links','lesson'].map(name=>`knowledge/${name}.js`),
    'materials/school-hub.png','materials/school-hub-normal.png',
    'transfer/space/index.html', 'transfer/space/space.css', 'transfer/space/exhibit.js', 'transfer/space/orbits.js',
    ...['earth','mars','sun','galaxy'].map(name=>`transfer/space/maps/${name}.webp`),
    'materials/mer-cells.png', 'materials/mer-cells-normal.png', 'materials/blanket-normal.jpg']) {
    await copy(path.join(repository, 'projects', 'mars-rover', file), path.join(output, 'scenes', 'mars-rover', file));
  }
  for (const file of ['campus.json', 'provenance.json', 'gongzi-source.json', 'second-gate-anchor.json', 'old-library-match.json', 'landscape-evidence.json']) {
    await copy(path.join(repository, 'projects', 'tsinghua-campus', 'data', file),
      path.join(output, 'scenes', 'campus', 'data', file));
  }
  for (const file of ['source-footprint.json', 'campus-context.json']) {
    await copy(path.join(repository, 'projects', 'shunde', 'docs', file === 'source-footprint.json' ? 'courtyard' : '', file),
      path.join(output, 'scenes', 'campus', 'data', file));
  }
  for (const file of ['maple-color.png', 'Normal.png', 'Roughness.png', 'SOURCE.json']) {
    await copy(path.join(repository, 'projects', 'courtyard', 'assets', 'leaves', file),
      path.join(output, 'scenes', 'courtyard', 'assets', 'leaves', file));
  }
  await buildKnowledgePages(path.join(output, 'scenes', 'knowledge'));
  for (const file of [
    'index.html', 'knowledge-prototype.html', 'sources.html', 'sources.css',
    'knowledge-experiments/gallery.js', 'knowledge-experiments/gallery.css',
    'knowledge-prototype/app.js', 'knowledge-prototype/data.js', 'knowledge-prototype/style.css',
    'knowledge-prototype/fish.svg', 'knowledge-prototype/snake.svg', 'knowledge-prototype/framework.svg',
  ]) await copy(path.join(repository, 'projects', 'knowledge-atlas', file),
    path.join(output, 'scenes', 'knowledge-atlas', file));
  for (const project of ['courtyard', 'tsinghua-campus']) {
    const campus = project === 'tsinghua-campus';
    const result = await build({
      entryPoints: [path.join(repository, 'projects', project, 'src', 'main.js')],
      outfile: campus ? undefined : path.join(output, 'scenes', project, 'assets', 'scene.js'),
      outdir: campus ? path.join(output, 'scenes', 'campus', 'assets') : undefined, entryNames: 'scene',
      bundle: true, minify: true, format: campus ? 'esm' : 'iife', splitting: campus,
      chunkNames: 'chunks/[name]-[hash]', metafile: campus, target: 'chrome120',
      define: { __PHOTO_SITE_COUNT__: '0' },
      legalComments: 'inline',
      plugins: [publishedRuntime],
    });
    if (campus) {
      publishedCampusChunks = Object.keys(result.metafile.outputs).map(file => path.relative(output, path.resolve(file)).split(path.sep).join('/'))
        .filter(file => file !== 'scenes/campus/assets/scene.js').sort();
      const html = path.join(output, 'scenes', 'campus', 'index.html');
      await writeFile(html, (await readFile(html, 'utf8')).replace(
        '<script defer src="assets/scene.js"></script>', '<script type="module" src="assets/scene.js"></script>'));
    }
  }
  await build({
    entryPoints: [path.join(site, 'src', 'preview.js')], outfile: path.join(output, 'preview.js'),
    bundle: true, minify: true, format: 'iife', target: 'chrome120',
  });
  await build({
    entryPoints: [path.join(repository, 'projects', 'wind-print', 'src', 'main.js')],
    outfile: path.join(output, 'scenes', 'wind-print', 'studio.js'),
    bundle: true, minify: true, format: 'iife', target: 'chrome120',
  });
  const courtyard = path.join(output, 'scenes', 'courtyard', 'index.html');
  await writeFile(courtyard, (await readFile(courtyard, 'utf8')).replace('<head>', '<head><link rel="icon" href="data:,">'));
  await writeFile(path.join(output, '.nojekyll'), '');
  console.log('Navigation site built in output/pages');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await buildSite();
