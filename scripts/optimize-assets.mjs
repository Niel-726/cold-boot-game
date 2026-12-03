// Shrinks the shipped raster art for a web build: scene stills to 1280x720 and
// hero portraits to 512x512, both cover-cropped and JPEG quality 75.
import { loadImage, createCanvas } from 'canvas';
import { readFileSync, writeFileSync, statSync } from 'node:fs';

const QUALITY = 75;
const WIDE = ['aegis_wallpaper.jpg', 'cctv_b4_0213.jpg', 'cctv_b4_0214.jpg', 'cctv_b4_0215.jpg', 'cctv_corridor_0155.jpg'];
const SQUARE = ['portrait_vance.jpg', 'portrait_mercer.jpg', 'portrait_krell.jpg'];

function cover(image, width, height) {
  const scale = Math.max(width / image.width, height / image.height);
  const drawWidth = Math.round(image.width * scale);
  const drawHeight = Math.round(image.height * scale);
  const canvas = createCanvas(width, height);
  canvas.getContext('2d').drawImage(
    image,
    Math.round((width - drawWidth) / 2),
    Math.round((height - drawHeight) / 2),
    drawWidth,
    drawHeight,
  );
  return canvas;
}

async function shrink(file, width, height) {
  const path = `public/assets/${file}`;
  const before = statSync(path).size;
  const image = await loadImage(readFileSync(path));
  const bytes = cover(image, width, height).toBuffer('image/jpeg', { quality: QUALITY });
  writeFileSync(path, bytes);
  console.log(`${file}: ${Math.round(before / 1024)}KB -> ${Math.round(bytes.length / 1024)}KB (${width}x${height})`);
}

for (const file of WIDE) await shrink(file, 1280, 720);
for (const file of SQUARE) await shrink(file, 512, 512);
