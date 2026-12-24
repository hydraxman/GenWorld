import { build } from 'esbuild';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { sharedMedia } from '../build.mjs';

const root = path.resolve(import.meta.dirname, '..');
const { assets } = await sharedMedia();
const { outputFiles } = await build({
  entryPoints: [path.join(import.meta.dirname, 'plates.js')], bundle: true, format: 'iife', write: false,
});
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH, headless: true,
  args: ['--enable-webgl', '--enable-unsafe-swiftshader'],
});
const descriptions = {
  dorm: 'Predawn student room, original sleeping figure, telescope and campus skyline. GenWorld Mars and rover imagery.',
  forge: 'Orange and alloy classroom printer. Empty frame and print bed.',
  head: 'Moving print head and brass nozzle, registered to the print bed.',
  mount: 'Pair of camera mounts for a single build plate.',
  measure: 'Morning inspection of the same bracket with a caliper and drawing.',
};
const selected = process.argv.slice(2);
try {
  const page = await browser.newPage();
  page.on('pageerror', error => console.error(error.message));
  await page.addScriptTag({ content: outputFiles[0].text });
  await page.evaluate(media => window.loadPlates(media), {
    dusk: assets.dusk, mars: assets.mars, vehicle: assets.survey,
  });
  for (const [id, caption] of Object.entries(descriptions)) {
    if (selected.length && !selected.includes(id)) continue;
    for (const light of ['neutral', 'grazing', 'final']) {
      const uri = await page.evaluate((name, rig) => window.plate(name, rig), id, light);
      const folder = path.join(root, light === 'final' ? 'art' : 'qa');
      const file = path.join(folder, `${id}${light === 'final' ? '' : '-' + light}.webp`);
      await mkdir(folder, { recursive: true });
      await writeFile(file, Buffer.from(uri.split(',')[1], 'base64'));
      if (light === 'final') {
        const prompt = `${caption} Original Three.js render from scripts/plates.js and src/printer.js.`;
        await writeFile(file + '.json', JSON.stringify({ prompt, createdAt: new Date().toISOString() }, null, 2) + '\n');
        console.log(id, path.basename(file));
      }
    }
  }
} finally {
  await browser.close();
}
