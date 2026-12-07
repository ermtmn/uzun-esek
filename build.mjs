/*
 * www/ klasörünü oluşturur: game/index.html (web sürümüyle aynı oyun) + Firebase köprüsü + telefon özellikleri + yerel yazı tipleri.
 * Kullanım: npm run build   (Capacitor'a kopyalamak için: npm run sync)
 */
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const root = path.dirname(new URL(import.meta.url).pathname);
const out = path.join(root, 'www');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'fonts'), { recursive: true });

/* 1) Yazı tipleri: internetsiz de çalışsın diye uygulamanın içine gömülür (Türkçe harfler latin-ext'te). */
const LATIN = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
const LATIN_EXT = 'U+0100-02AF,U+0304,U+0308,U+0329,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF';
const fonts = [
  ['Baloo 2', 'baloo-2', [600, 800]],
  ['Nunito', 'nunito', [600, 700, 800]],
  ['Patrick Hand', 'patrick-hand', [400]]
];
let css = '';
for (const [family, pkg, weights] of fonts) {
  for (const w of weights) {
    for (const [sub, range] of [['latin-ext', LATIN_EXT], ['latin', LATIN]]) {
      const f = `${pkg}-${sub}-${w}-normal.woff2`;
      fs.copyFileSync(path.join(root, 'node_modules/@fontsource', pkg, 'files', f), path.join(out, 'fonts', f));
      css += `@font-face{font-family:"${family}";font-style:normal;font-weight:${w};font-display:swap;src:url(${f}) format("woff2");unicode-range:${range}}\n`;
    }
  }
}
fs.writeFileSync(path.join(out, 'fonts', 'fonts.css'), css);

/* 2) Firebase köprüsü + telefon özellikleri tek dosyada */
await build({
  entryPoints: [path.join(root, 'src/app-entry.js')],
  bundle: true, minify: true, format: 'iife', target: ['es2020', 'safari15'],
  outfile: path.join(out, 'app.js'), logLevel: 'warning'
});
fs.copyFileSync(path.join(root, 'www-src/firebase-config.js'), path.join(out, 'firebase-config.js'));

/* 3) Oyun dosyası: Google Fonts ve web'e özel satırlar çıkarılır, uygulama dosyaları eklenir */
let html = fs.readFileSync(path.join(root, 'game/index.html'), 'utf8');

html = html
  .replace(/<link rel="artifact-thumbnail"[^>]*>\n?/, '')
  .replace(/<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com">\n?/, '')
  .replace(/<link href="https:\/\/fonts\.googleapis\.com[^>]*>\n?/, '');
if (html.includes('fonts.googleapis.com')) throw new Error('Google Fonts bağlantısı kaldırılamadı');
html = html.replace('<style>', '<link rel="stylesheet" href="fonts/fonts.css">\n<script src="firebase-config.js"></script>\n<script src="app.js"></script>\n<style>');
fs.writeFileSync(path.join(out, 'index.html'), html);
console.log('www/ hazır:', fs.readdirSync(out).join(', '));
