// Bundles everything (code, fonts, styles, 3D library) into one index.html that also opens straight from disk.
import { build } from 'esbuild'; import fs from 'node:fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', write: false, target: 'es2020', legalComments: 'none' });
const font = f => `url(data:font/woff2;base64,${fs.readFileSync('src/fonts/' + f).toString('base64')})`;
const css = fs.readFileSync('src/game.css', 'utf8').replace(/url\(fonts\/([^)]+)\)/g, (_, f) => font(f));
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = fs.readFileSync('src/index.html', 'utf8').replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
fs.writeFileSync('index.html', html); console.log('index.html', (html.length / 1024).toFixed(0) + ' KB');
