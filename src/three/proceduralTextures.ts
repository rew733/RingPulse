import * as THREE from 'three';

export function createRingCanvasTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Base dark slate championship canvas
  const grad = ctx.createRadialGradient(size / 2, size / 2, 60, size / 2, size / 2, size * 0.65);
  grad.addColorStop(0, '#1e2430');
  grad.addColorStop(0.55, '#151922');
  grad.addColorStop(1, '#0d1016');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle woven canvas texture grain
  ctx.strokeStyle = 'rgba(255,255,255,0.018)';
  ctx.lineWidth = 1;
  for (let i = 0; i < size; i += 8) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  // Outer perimeter safety border
  ctx.strokeStyle = 'rgba(220, 38, 38, 0.45)';
  ctx.lineWidth = 10;
  ctx.strokeRect(48, 48, size - 96, size - 96);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 2;
  ctx.strokeRect(72, 72, size - 144, size - 144);

  // Center championship emblem circles
  ctx.strokeStyle = 'rgba(220, 38, 38, 0.38)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 200, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(245, 158, 11, 0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 168, 0, Math.PI * 2);
  ctx.stroke();

  // Subtle center crosshair for stance alignment
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(size / 2 - 42, size / 2);
  ctx.lineTo(size / 2 + 42, size / 2);
  ctx.moveTo(size / 2, size / 2 - 42);
  ctx.lineTo(size / 2, size / 2 + 42);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.5, 'rgba(0, 0, 0, 0.32)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createFocusMittTexture(
  label: string,
  active: boolean,
  hitFlash: boolean,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Matte obsidian leather base
  const bg = ctx.createRadialGradient(size / 2, size / 2, 20, size / 2, size / 2, size * 0.52);
  bg.addColorStop(0, hitFlash ? '#2b1215' : '#1b1d22');
  bg.addColorStop(1, '#0c0d10');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Outer crimson trim ring
  ctx.strokeStyle = hitFlash ? '#10B981' : active ? '#EF4444' : '#7F1D1D';
  ctx.lineWidth = 24;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.44, 0, Math.PI * 2);
  ctx.stroke();

  // Precision concentric target rings
  ctx.strokeStyle = hitFlash ? '#34D399' : active ? '#F59E0B' : 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.28, 0, Math.PI * 2);
  ctx.stroke();

  // Inner bullseye fill
  ctx.fillStyle = hitFlash ? '#10B981' : active ? '#DC2626' : '#27272A';
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.16, 0, Math.PI * 2);
  ctx.fill();

  // Crisp target numeral
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 108px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, size / 2, size / 2 + 5);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createHeavyBagTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Matte black heavy-duty leather
  ctx.fillStyle = '#14161a';
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical leather panel seams
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 3;
  for (let x = 64; x < w; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }

  // Crimson chest/head target band
  ctx.fillStyle = '#991B1B';
  ctx.fillRect(0, h * 0.24, w, h * 0.22);

  // Satin gold trim stripes
  ctx.fillStyle = '#D97706';
  ctx.fillRect(0, h * 0.23, w, 10);
  ctx.fillRect(0, h * 0.46, w, 10);

  // Lower body-shot marker band
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fillRect(0, h * 0.56, w, h * 0.14);

  // Clean white target bullseyes on front seam
  const drawMarker = (cy: number, r: number) => {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(w / 2, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(w / 2, cy, r * 0.32, 0, Math.PI * 2);
    ctx.fill();
  };
  drawMarker(h * 0.35, 34);
  drawMarker(h * 0.63, 28);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}
