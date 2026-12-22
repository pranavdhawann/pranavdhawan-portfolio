import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { transform as transformJavaScript } from 'esbuild';
import { transform as transformCss } from 'lightningcss';
import sharp from 'sharp';
import { composePortrait, optimizeImages } from './optimize-images.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publish = path.join(root, 'public');
const assets = [
  'index.html',
  '404.html',
  'styles.css',
  'script.js',
  'site-common.js',
  'theme-init.js',
  'Pranav_Dhawan_Resume.pdf',
  'robots.txt',
  'sitemap.xml',
  'privacy.html',
  'favicon.svg',
  'favicon.ico',
  'llms.txt',
  'images/photo.png',
  'images/eye.png',
  'images/og-card.png',
  'blog/feed.xml',
  ...(await readdir(path.join(root, 'blog'))).filter(name => name.endsWith('.html')).map(name => 'blog/' + name),
];
const browserScripts = ['script.js', 'site-common.js', 'theme-init.js'];
const fontAssets = [
  {
    source: 'node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2',
    output: 'dm-sans-variable.woff2',
  },
  {
    source: 'node_modules/@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2',
    output: 'space-grotesk-variable.woff2',
  },
];

await rm(publish, { recursive: true, force: true });
await mkdir(publish, { recursive: true });
await Promise.all(assets.map((asset) => cp(path.join(root, asset), path.join(publish, asset), { recursive: true })));

const fontsDirectory = path.join(publish, 'fonts');
await mkdir(fontsDirectory, { recursive: true });
const fingerprint = data => createHash('sha256').update(data).digest('hex').slice(0, 12);
let cssSource = await readFile(path.join(root, 'styles.css'), 'utf8');
let home = await readFile(path.join(root, 'index.html'), 'utf8');
for (const { source, output } of fontAssets) {
  const font = await readFile(path.join(root, source));
  const versioned = output.replace('.woff2', `.${fingerprint(font)}.woff2`);
  await writeFile(path.join(fontsDirectory, versioned), font);
  cssSource = cssSource.replaceAll(output, versioned);
  home = home.replaceAll(output, versioned);
}

const images = path.join(publish, 'images');
await writeFile(path.join(images, 'portrait.png'), await composePortrait(images));
await optimizeImages(images);

const cardVersion = fingerprint(await readFile(path.join(images, 'og-card.png')));
for (const page of assets.filter(name => name.endsWith('.html'))) {
  const target = path.join(publish, page);
  const html = page === 'index.html' ? home : await readFile(target, 'utf8');
  await writeFile(target, html.replaceAll('images/og-card.png', `images/og-card.png?v=${cardVersion}`));
}

await sharp(path.join(root, 'favicon.svg'), { density: 300 })
  .resize(180, 180)
  .png()
  .toFile(path.join(publish, 'apple-touch-icon.png'));

const cssPath = path.join(root, 'styles.css');
const minifiedCss = transformCss({
  filename: cssPath,
  code: Buffer.from(cssSource),
  minify: true,
});
await writeFile(path.join(publish, 'styles.css'), minifiedCss.code);

await Promise.all(browserScripts.map(async (relativePath) => {
  const sourcePath = path.join(root, relativePath);
  const { code } = await transformJavaScript(await readFile(sourcePath, 'utf8'), {
    minify: true,
    target: 'es2020',
    legalComments: 'none',
  });
  await writeFile(path.join(publish, relativePath), code);
}));
