import type { CctvScene } from '../data/worldData';

export type CameraScene = CctvScene;

function randomFor(seed: number): () => number {
  let value = seed | 0;
  return () => {
    value = (value + 0x6d2b79f5) | 0;
    let result = Math.imul(value ^ (value >>> 15), value | 1);
    result ^= result + Math.imul(result ^ (result >>> 7), result | 61);
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
  };
}

function drawReticle(context: CanvasRenderingContext2D, width: number, height: number, scene: CameraScene, timestamp: string): void {
  const boxes: Record<CameraScene, [number, number, number, number]> = {
    corridor: [0.6, 0.3, 0.18, 0.55],
    server_rack: [0.48, 0.22, 0.24, 0.55],
    airlock: [0.42, 0.28, 0.22, 0.44],
    rack_empty: [0.4, 0.2, 0.24, 0.6],
    mercer_cloner: [0.4, 0.36, 0.24, 0.52],
    rack_amber: [0.38, 0.16, 0.26, 0.68],
  };
  const [bx, by, bw, bh] = boxes[scene];
  const x = width * bx, y = height * by, w = width * bw, h = height * bh;
  context.strokeStyle = 'rgba(158, 232, 173, 0.9)';
  context.lineWidth = 2;
  const corner = Math.min(w, h) * 0.22;
  for (const [cx, cy, dx, dy] of [
    [x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1],
  ]) {
    context.beginPath();
    context.moveTo(cx + dx * corner, cy);
    context.lineTo(cx, cy);
    context.lineTo(cx, cy + dy * corner);
    context.stroke();
  }
  context.fillStyle = '#9ee8ad';
  context.font = '12px monospace';
  context.textAlign = 'left';
  context.fillText(`MOTION ${timestamp}`, x, Math.max(14, y - 6));
}

function drawScanlines(context: CanvasRenderingContext2D, width: number, height: number): void {
  context.fillStyle = 'rgba(0, 0, 0, 0.18)';
  for (let y = 0; y < height; y += 3) context.fillRect(0, y, width, 1);
  const vignette = context.createRadialGradient(width / 2, height / 2, height * 0.16, width / 2, height / 2, width * 0.72);
  vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vignette.addColorStop(1, 'rgba(0, 0, 0, 0.6)');
  context.fillStyle = vignette;
  context.fillRect(0, 0, width, height);
}

export function drawSurveillance(
  canvas: HTMLCanvasElement,
  scene: CameraScene,
  seed: number,
  timestamp: string,
): void {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D context is unavailable for CCTV rendering.');
  const { width, height } = canvas;
  const random = randomFor(seed);
  context.imageSmoothingEnabled = false;
  context.fillStyle = '#06100d';
  context.fillRect(0, 0, width, height);

  if (scene === 'corridor') {
    context.fillStyle = '#0c2118';
    context.beginPath();
    context.moveTo(width * 0.28, height * 0.18);
    context.lineTo(width * 0.72, height * 0.18);
    context.lineTo(width * 0.96, height);
    context.lineTo(width * 0.04, height);
    context.closePath();
    context.fill();
    context.strokeStyle = '#41835b';
    context.lineWidth = 3;
    for (const x of [0.28, 0.72]) {
      context.beginPath();
      context.moveTo(width * x, height * 0.18);
      context.lineTo(width * (x < 0.5 ? 0.04 : 0.96), height);
      context.stroke();
    }
    context.fillStyle = '#91b99b';
    context.fillRect(width * 0.47, height * 0.39, width * 0.06, height * 0.18);
    context.fillStyle = '#e2bb70';
    context.fillRect(width * 0.49, height * 0.43, width * 0.02, height * 0.03);
  } else if (scene === 'server_rack' || scene === 'rack_empty' || scene === 'mercer_cloner' || scene === 'rack_amber') {
    for (let index = 0; index < 4; index += 1) {
      const x = width * (0.08 + index * 0.22);
      context.fillStyle = index % 2 === 0 ? '#132a20' : '#0d1d17';
      context.fillRect(x, height * 0.12, width * 0.17, height * 0.78);
      context.strokeStyle = '#4c9864';
      context.strokeRect(x, height * 0.12, width * 0.17, height * 0.78);
      for (let row = 0; row < 7; row += 1) {
        context.fillStyle = scene === 'rack_amber'
          ? '#e5b35d'
          : scene === 'rack_empty'
            ? '#6fe09b'
            : row % 3 === 0 ? '#e5b35d' : '#6fe09b';
        context.fillRect(x + width * 0.04, height * (0.2 + row * 0.09), 5, 5);
        context.fillStyle = '#264a35';
        context.fillRect(x + width * 0.07, height * (0.2 + row * 0.09), width * 0.08, 3);
      }
    }
    if (scene === 'mercer_cloner') {
      const center = width * 0.53;
      context.fillStyle = '#9b8a6f';
      context.fillRect(center - 9, height * 0.28, 19, 34);
      context.fillStyle = '#d1b58a';
      context.fillRect(center - 6, height * 0.2, 13, 14);
      context.fillStyle = '#b7c8b7';
      context.fillRect(center + 22, height * 0.48, 28, 16);
      context.strokeStyle = '#e2bb70';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(center + 6, height * 0.49);
      context.lineTo(center + 22, height * 0.53);
      context.stroke();
    }
  } else {
    context.fillStyle = '#10251c';
    context.fillRect(width * 0.2, height * 0.08, width * 0.6, height * 0.84);
    context.strokeStyle = '#71d894';
    context.lineWidth = 4;
    context.strokeRect(width * 0.25, height * 0.13, width * 0.5, height * 0.75);
    context.fillStyle = '#173b29';
    context.fillRect(width * 0.38, height * 0.2, width * 0.24, height * 0.58);
    context.fillStyle = '#e1b467';
    context.fillRect(width * 0.66, height * 0.47, 8, 24);
  }

  for (let index = 0; index < 540; index += 1) {
    const alpha = 0.04 + random() * 0.22;
    context.fillStyle = `rgba(174, 255, 190, ${alpha})`;
    context.fillRect(Math.floor(random() * width), Math.floor(random() * height), 2 + Math.floor(random() * 5), 1);
  }
  drawReticle(context, width, height, scene, timestamp);
  drawScanlines(context, width, height);
  context.fillStyle = '#8de8a8';
  context.font = '16px monospace';
  context.textAlign = 'left';
  context.fillText(`${scene.toUpperCase()} / ${timestamp}`, 16, 24);
  context.textAlign = 'right';
  context.fillText('REC / LOCAL BUFFER', width - 16, height - 14);
}

export type RasterFocus = { zoom: number; cx: number; cy: number };

export function drawRasterStill(canvas: HTMLCanvasElement, image: HTMLImageElement, scene: CameraScene, timestamp: string, focus?: RasterFocus): void {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D context is unavailable for CCTV rendering.');
  const { width, height } = canvas;
  const zoom = Math.max(1, focus?.zoom ?? 1);
  const sourceWidth = image.naturalWidth / zoom;
  const sourceHeight = image.naturalHeight / zoom;
  const sourceX = Math.min(Math.max(0, (focus?.cx ?? 0.5) * image.naturalWidth - sourceWidth / 2), image.naturalWidth - sourceWidth);
  const sourceY = Math.min(Math.max(0, (focus?.cy ?? 0.5) * image.naturalHeight - sourceHeight / 2), image.naturalHeight - sourceHeight);
  const scale = Math.max(width / sourceWidth, height / sourceHeight);
  const drawWidth = sourceWidth * scale;
  const drawHeight = sourceHeight * scale;
  context.imageSmoothingEnabled = true;
  context.drawImage(image, sourceX, sourceY, sourceWidth, sourceHeight, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
  drawReticle(context, width, height, scene, timestamp);
  drawScanlines(context, width, height);
  context.fillStyle = '#8de8a8';
  context.font = '16px monospace';
  context.textAlign = 'left';
  context.fillText(`${scene.toUpperCase()} / ${timestamp}`, 16, 24);
  context.textAlign = 'right';
  context.fillText('REC / LOCAL BUFFER', width - 16, height - 14);
}

export function drawRasterPortrait(canvas: HTMLCanvasElement, image: HTMLImageElement, employeeName: string): void {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D context is unavailable for portrait rendering.');
  const { width, height } = canvas;
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const drawWidth = image.naturalWidth * scale;
  const drawHeight = image.naturalHeight * scale;
  context.imageSmoothingEnabled = true;
  context.drawImage(image, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
  drawScanlines(context, width, height);
  context.fillStyle = '#d2ead5';
  context.font = '8px monospace';
  context.textAlign = 'center';
  context.fillText(employeeName.toUpperCase().slice(0, 18), width / 2, height - 5);
}

export function drawAudioWaveform(canvas: HTMLCanvasElement, values: Uint8Array, clarity: number, frequency: number, target: number): void {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D context is unavailable for audio visualization.');
  const { width, height } = canvas;
  const normalizedClarity = Math.max(0, Math.min(1, clarity));
  context.fillStyle = '#050b08';
  context.fillRect(0, 0, width, height);
  context.strokeStyle = 'rgba(100, 160, 115, 0.22)';
  context.lineWidth = 1;
  for (let line = 1; line < 4; line += 1) {
    const y = Math.floor((height * line) / 4) + 0.5;
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(width, y);
    context.stroke();
  }
  const targetX = width * ((target - 500) / 2500);
  const frequencyX = width * ((frequency - 500) / 2500);
  context.strokeStyle = 'rgba(226, 187, 112, 0.55)';
  context.beginPath();
  context.moveTo(targetX, 0);
  context.lineTo(targetX, height);
  context.stroke();
  context.fillStyle = normalizedClarity >= 0.75 ? '#9ee8ad' : '#6ea17a';
  context.beginPath();
  for (let index = 0; index < values.length; index += 1) {
    const x = (index / (values.length - 1)) * width;
    const sample = (values[index] - 128) / 128;
    const y = height / 2 + sample * height * 0.42 * (0.35 + normalizedClarity * 0.65);
    if (index === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  }
  context.strokeStyle = normalizedClarity >= 0.75 ? '#9ee8ad' : '#6ea17a';
  context.lineWidth = 2;
  context.stroke();
  context.strokeStyle = 'rgba(226, 187, 112, 0.9)';
  context.setLineDash([3, 3]);
  context.beginPath();
  context.moveTo(frequencyX, 0);
  context.lineTo(frequencyX, height);
  context.stroke();
  context.setLineDash([]);
}

export function drawAudioSpectrum(canvas: HTMLCanvasElement, values: Uint8Array, clarity: number): void {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D context is unavailable for audio visualization.');
  const { width, height } = canvas;
  const normalizedClarity = Math.max(0, Math.min(1, clarity));
  context.fillStyle = '#050b08';
  context.fillRect(0, 0, width, height);
  context.strokeStyle = 'rgba(100, 160, 115, 0.22)';
  context.lineWidth = 1;
  for (let line = 1; line < 4; line += 1) {
    const y = Math.floor((height * line) / 4) + 0.5;
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(width, y);
    context.stroke();
  }
  const count = 48;
  const gap = 3;
  const barWidth = Math.max(2, (width - gap * (count - 1)) / count);
  for (let index = 0; index < count; index += 1) {
    const spectrumIndex = Math.floor((index / count) * values.length);
    const signal = (values[spectrumIndex] ?? 0) / 255;
    const heightScale = signal * (0.45 + normalizedClarity * 0.55);
    const barHeight = Math.max(2, height * heightScale);
    const x = index * (barWidth + gap);
    const y = height - barHeight;
    context.fillStyle = normalizedClarity >= 0.75 ? '#9ee8ad' : '#6ea17a';
    context.fillRect(Math.floor(x), Math.floor(y), Math.ceil(barWidth), Math.ceil(barHeight));
  }
}

export function drawPortrait(canvas: HTMLCanvasElement, employeeName: string, seed: number): void {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D context is unavailable for portrait rendering.');
  const { width, height } = canvas;
  const random = randomFor(seed);
  context.imageSmoothingEnabled = false;
  context.fillStyle = '#10251b';
  context.fillRect(0, 0, width, height);
  for (let index = 0; index < 38; index += 1) {
    context.fillStyle = index % 2 === 0 ? '#173a29' : '#0b1a13';
    context.fillRect(Math.floor(random() * width), Math.floor(random() * height), 5, 5);
  }
  context.fillStyle = '#76977d';
  context.fillRect(width * 0.26, height * 0.17, width * 0.48, height * 0.48);
  context.fillStyle = seed % 2 ? '#c29c77' : '#ae8768';
  context.fillRect(width * 0.32, height * 0.24, width * 0.36, height * 0.34);
  context.fillStyle = '#18251c';
  context.fillRect(width * 0.34, height * 0.35, width * 0.1, 4);
  context.fillRect(width * 0.56, height * 0.35, width * 0.1, 4);
  context.fillStyle = '#3e332a';
  context.fillRect(width * 0.43, height * 0.49, width * 0.14, 3);
  context.fillStyle = seed % 3 === 0 ? '#334e48' : '#243c35';
  context.beginPath();
  context.moveTo(width * 0.12, height);
  context.lineTo(width * 0.24, height * 0.7);
  context.lineTo(width * 0.76, height * 0.7);
  context.lineTo(width * 0.9, height);
  context.closePath();
  context.fill();
  drawScanlines(context, width, height);
  context.fillStyle = '#d2ead5';
  context.font = '8px monospace';
  context.textAlign = 'center';
  context.fillText(employeeName.toUpperCase().slice(0, 18), width / 2, height - 5);
}
