// Vuelve a renderizar el vídeo de portada, fotograma a fotograma, con Chrome y ffmpeg.
//   npm i --no-save puppeteer-core     y tener ffmpeg en el PATH
//   npx vite fueltracker-frontend      en otra terminal
//   node fueltracker-frontend/film/render.mjs "C:/Program Files/Google/Chrome/Application/chrome.exe"
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const FRAMES = 1080; // 36 s a 30 fps: una vuelta completa
const PASSES = 24; // pasadas que se promedian en cada fotograma
const OUT = fileURLToPath(new URL('../public/video/', import.meta.url));
// `first` es el fotograma con el que empieza el bucle; debe coincidir con la imagen fija .webp
const CUTS = [
  { name: 'garaje', size: [1920, 1080], first: 90, scale: '1920:1080' },
  { name: 'garaje-vertical', size: [1080, 1920], first: 100, scale: '720:1280' },
];

const browser = await puppeteer.launch({ executablePath: process.argv[2], headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
for (const { name, size: [w, h], first, scale } of CUTS) {
  const dir = mkdtempSync(join(tmpdir(), 'garaje-'));
  const page = await browser.newPage();
  await page.goto(`http://localhost:5173/film/index.html?w=${w}&h=${h}`);
  await page.waitForFunction('window.ready', { timeout: 90_000 });
  for (let i = 0; i < FRAMES; i++) {
    const jpeg = await page.evaluate((t, n) => window.shoot(t, n), ((i + first) % FRAMES) / FRAMES, PASSES);
    writeFileSync(join(dir, `${String(i).padStart(4, '0')}.jpg`), Buffer.from(jpeg, 'base64'));
    if (i % 100 === 0) console.log(name, `${i}/${FRAMES}`);
  }
  await page.close();
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', join(dir, '%04d.jpg'),
    '-vf', `scale=${scale}:flags=lanczos,hqdn3d=1.5:1:4:4`, '-c:v', 'libx264', '-preset', 'medium', '-crf', '28',
    '-x264-params', 'aq-mode=3', '-pix_fmt', 'yuv420p', '-g', '120', '-movflags', '+faststart', join(OUT, `${name}.mp4`)]);
  rmSync(dir, { recursive: true });
}
await browser.close();
