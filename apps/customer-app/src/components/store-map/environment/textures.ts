import * as THREE from 'three';

/**
 * Procedural canvas textures — generated once, shared by all materials.
 * No external assets, no network fetches.
 */

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return [c, c.getContext('2d')!];
}

function toTexture(c: HTMLCanvasElement, repeat = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.repeat.set(repeat, repeat);
  return tex;
}

// ---------------------------------------------------------------------------
// Floor — 2 m porcelain tiles: per-tile tint variance, grout, speckle, wear
// ---------------------------------------------------------------------------

let _floor: THREE.CanvasTexture | null = null;

export function floorTexture(): THREE.CanvasTexture {
  if (_floor) return _floor;
  const S = 512;
  const [c, g] = makeCanvas(S);
  g.fillStyle = '#e9e6e0';
  g.fillRect(0, 0, S, S);

  // 2×2 tiles per texture (each tile = 1 m of the 2 m repeat)
  const T = S / 2;
  for (let ty = 0; ty < 2; ty++) {
    for (let tx = 0; tx < 2; tx++) {
      const v = 228 + Math.floor(Math.random() * 14);
      g.fillStyle = `rgb(${v},${v - 3},${v - 9})`;
      g.fillRect(tx * T, ty * T, T, T);
      // soft mottling inside the tile
      for (let i = 0; i < 40; i++) {
        const a = Math.random() * 0.05;
        g.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(120,115,105,${a})`;
        const r = 6 + Math.random() * 30;
        g.beginPath();
        g.arc(tx * T + Math.random() * T, ty * T + Math.random() * T, r, 0, Math.PI * 2);
        g.fill();
      }
      // fine speckle
      for (let i = 0; i < 260; i++) {
        const s = Math.random() * 1.6 + 0.3;
        g.fillStyle = `rgba(${100 + Math.random() * 80 | 0},${95 + Math.random() * 70 | 0},${85 + Math.random() * 60 | 0},${0.05 + Math.random() * 0.06})`;
        g.fillRect(tx * T + Math.random() * T, ty * T + Math.random() * T, s, s);
      }
    }
  }
  // grout lines
  g.strokeStyle = '#cfc9bd';
  g.lineWidth = 5;
  for (let k = 0; k <= S; k += T) {
    g.beginPath(); g.moveTo(k, 0); g.lineTo(k, S); g.stroke();
    g.beginPath(); g.moveTo(0, k); g.lineTo(S, k); g.stroke();
  }
  // grout shadow highlight
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  g.lineWidth = 1.5;
  for (let k = 2; k <= S; k += T) {
    g.beginPath(); g.moveTo(k, 0); g.lineTo(k, S); g.stroke();
    g.beginPath(); g.moveTo(0, k); g.lineTo(S, k); g.stroke();
  }
  _floor = toTexture(c);
  return _floor;
}

// ---------------------------------------------------------------------------
// Melamine — speckled laminate for shelf boards & checkout bodies
// ---------------------------------------------------------------------------

let _melamine: THREE.CanvasTexture | null = null;

export function melamineTexture(): THREE.CanvasTexture {
  if (_melamine) return _melamine;
  const S = 256;
  const [c, g] = makeCanvas(S);
  g.fillStyle = '#ece7db';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 5200; i++) {
    const v = 200 + Math.random() * 45;
    g.fillStyle = `rgba(${v | 0},${(v - 6) | 0},${(v - 18) | 0},${0.16 + Math.random() * 0.2})`;
    const s = Math.random() * 1.8 + 0.4;
    g.fillRect(Math.random() * S, Math.random() * S, s, s);
  }
  // faint horizontal grain
  for (let y = 0; y < S; y += 3) {
    g.fillStyle = `rgba(150,140,120,${0.02 + Math.random() * 0.03})`;
    g.fillRect(0, y, S, 1);
  }
  _melamine = toTexture(c);
  return _melamine;
}

// ---------------------------------------------------------------------------
// Brushed metal — anisotropic-looking streak roughness map
// ---------------------------------------------------------------------------

let _brushed: THREE.CanvasTexture | null = null;

export function brushedMetalTexture(): THREE.CanvasTexture {
  if (_brushed) return _brushed;
  const S = 256;
  const [c, g] = makeCanvas(S);
  g.fillStyle = '#888888';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 1400; i++) {
    const y = Math.random() * S;
    const w = 20 + Math.random() * 120;
    const v = 90 + Math.random() * 90;
    g.strokeStyle = `rgba(${v | 0},${v | 0},${v | 0},${0.12 + Math.random() * 0.2})`;
    g.lineWidth = Math.random() * 1.4 + 0.3;
    g.beginPath();
    g.moveTo(Math.random() * S - w / 2, y);
    g.lineTo(Math.random() * S + w / 2, y + (Math.random() - 0.5) * 2);
    g.stroke();
  }
  _brushed = toTexture(c);
  return _brushed;
}

// ---------------------------------------------------------------------------
// Blob shadow — soft radial gradient for cheap contact grounding
// ---------------------------------------------------------------------------

let _blob: THREE.CanvasTexture | null = null;

export function blobShadowTexture(): THREE.CanvasTexture {
  if (_blob) return _blob;
  const S = 128;
  const [c, g] = makeCanvas(S);
  const grad = g.createRadialGradient(S / 2, S / 2, 6, S / 2, S / 2, S / 2);
  grad.addColorStop(0, 'rgba(10,15,25,0.55)');
  grad.addColorStop(0.55, 'rgba(10,15,25,0.28)');
  grad.addColorStop(1, 'rgba(10,15,25,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _blob = tex;
  return tex;
}

// ---------------------------------------------------------------------------
// Light pool — soft warm radial gradient for floor light pooling
// ---------------------------------------------------------------------------

let _pool: THREE.CanvasTexture | null = null;

export function lightPoolTexture(): THREE.CanvasTexture {
  if (_pool) return _pool;
  const S = 128;
  const [c, g] = makeCanvas(S);
  const grad = g.createRadialGradient(S / 2, S / 2, 4, S / 2, S / 2, S / 2);
  grad.addColorStop(0, 'rgba(255,244,220,0.9)');
  grad.addColorStop(0.5, 'rgba(255,244,220,0.35)');
  grad.addColorStop(1, 'rgba(255,244,220,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _pool = tex;
  return tex;
}

// ---------------------------------------------------------------------------
// Plastic — fine orange-peel noise for polymer surfaces
// ---------------------------------------------------------------------------

let _plastic: THREE.CanvasTexture | null = null;

export function plasticTexture(): THREE.CanvasTexture {
  if (_plastic) return _plastic;
  const S = 128;
  const [c, g] = makeCanvas(S);
  g.fillStyle = '#808080';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 2600; i++) {
    const v = 96 + Math.random() * 64;
    g.fillStyle = `rgba(${v | 0},${v | 0},${v | 0},0.5)`;
    g.fillRect(Math.random() * S, Math.random() * S, 1.4, 1.4);
  }
  _plastic = toTexture(c);
  return _plastic;
}
