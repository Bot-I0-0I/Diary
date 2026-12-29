import * as THREE from 'three';
import type { CoverTheme } from '../../types/diary';

function seededRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function createWalnutWoodTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Rich warm oiled walnut base so sage linen, brass, and stoneware pop crisply
    ctx.fillStyle = '#7C5D43';
    ctx.fillRect(0, 0, w, h);

    // Subtle plank tonal bands
    const planks = 6;
    const plankH = h / planks;
    for (let p = 0; p < planks; p++) {
      const y0 = p * plankH;
      const shade = Math.round((seededRand(p + 1) - 0.5) * 16);
      ctx.fillStyle = `rgb(${124 + shade}, ${93 + Math.round(shade * 0.78)}, ${67 + Math.round(shade * 0.62)})`;
      ctx.fillRect(0, y0, w, plankH);

      // Organic longitudinal walnut wood grain streaks
      for (let i = 0; i < 72; i++) {
        const gy = y0 + seededRand(p * 100 + i) * plankH;
        const alpha = 0.08 + seededRand(p * 200 + i) * 0.14;
        const dark = seededRand(p * 300 + i) > 0.3;
        ctx.strokeStyle = dark
          ? `rgba(46, 31, 18, ${alpha})`
          : `rgba(176, 140, 106, ${alpha * 0.72})`;
        ctx.lineWidth = 0.8 + seededRand(p * 400 + i) * 2.4;
        ctx.beginPath();
        const wave = 1.6 + seededRand(p * 500 + i) * 3.8;
        const freq = 0.008 + seededRand(p * 600 + i) * 0.012;
        const phase = seededRand(p * 700 + i) * Math.PI * 2;
        for (let x = 0; x <= w; x += 24) {
          const yy = gy + Math.sin(x * freq + phase) * wave;
          if (x === 0) ctx.moveTo(x, yy);
          else ctx.lineTo(x, yy);
        }
        ctx.stroke();
      }

      // Plank bevel seam
      ctx.strokeStyle = 'rgba(34, 22, 13, 0.36)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, y0);
      ctx.lineTo(w, y0);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(186, 150, 114, 0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, y0 + 1.5);
      ctx.lineTo(w, y0 + 1.5);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.2, 2.2);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createWalnutRoughnessTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#c8c8c8'; // ~0.78 satin matte wood
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 2) {
      const v = Math.round(182 + Math.sin(y * 0.25) * 14 + (seededRand(y) - 0.5) * 18);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, y, size, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.2, 2.2);
  tex.needsUpdate = true;
  return tex;
}

export function createLinenBumpTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 2) {
      for (let x = 0; x < size; x += 2) {
        const warp = Math.sin(x * 0.72) * 11;
        const weft = Math.cos(y * 0.72) * 11;
        const grain = (seededRand(x * 31 + y) - 0.5) * 16;
        const v = Math.max(82, Math.min(182, Math.round(128 + warp + weft + grain)));
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createCoverTitleTexture(
  theme: CoverTheme,
  ownerName: string,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const w = 512;
  const h = 680;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Rich bookcloth gradient with subtle spine shadow along left edge
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, theme.spine);
    grad.addColorStop(0.14, theme.primary);
    grad.addColorStop(0.75, theme.primary);
    grad.addColorStop(1, theme.spine);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Fine woven cloth lines
    ctx.strokeStyle = 'rgba(255,255,255,0.045)';
    ctx.lineWidth = 1;
    for (let y = 0; y < h; y += 4) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.045)';
    for (let x = 0; x < w; x += 5) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }

    // Blind-debossed spine hinge crease on left
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(32, 0);
    ctx.lineTo(32, h);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.09)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(36, 0);
    ctx.lineTo(36, h);
    ctx.stroke();

    // Inset antique brass foil border
    ctx.strokeStyle = theme.foil;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 2;
    ctx.strokeRect(56, 52, w - 98, h - 104);
    ctx.globalAlpha = 0.36;
    ctx.lineWidth = 1;
    ctx.strokeRect(66, 62, w - 118, h - 124);
    ctx.globalAlpha = 1;

    // Centered foil emblem diamond above title
    ctx.save();
    ctx.translate(w / 2 + 6, 178);
    ctx.strokeStyle = theme.foil;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(14, 0);
    ctx.lineTo(0, 14);
    ctx.lineTo(-14, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = theme.foil;
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Foil-stamped book title
    ctx.font = '600 62px "Playfair Display", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.fillText('PastelPage', w / 2 + 8, 250);
    ctx.fillStyle = theme.foil;
    ctx.fillText('PastelPage', w / 2 + 6, 248);

    // Subtle tracked subtitle
    ctx.fillStyle = theme.inkOnCover;
    ctx.globalAlpha = 0.78;
    ctx.font = '500 15px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('PRIVATE   JOURNAL', w / 2 + 6, 304);
    ctx.globalAlpha = 1;

    // Delicate brass rule line
    ctx.strokeStyle = theme.foil;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(166, 344);
    ctx.lineTo(w - 154, 344);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Owner inscription near bottom
    const label = ownerName.trim() ? ownerName.trim() : 'Quiet Daily Reflections';
    ctx.fillStyle = theme.inkOnCover;
    ctx.globalAlpha = 0.85;
    ctx.font = 'italic 24px "Playfair Display", Georgia, serif';
    ctx.fillText(label.slice(0, 26), w / 2 + 6, h - 118);
    ctx.globalAlpha = 1;

    // Tiny subtle year marker
    ctx.fillStyle = theme.foil;
    ctx.globalAlpha = 0.65;
    ctx.font = '500 13px "JetBrains Mono", monospace';
    ctx.fillText(String(new Date().getFullYear()), w / 2 + 6, h - 84);
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createPageEdgesTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#F2EBDD';
    ctx.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 2) {
      const shade = 224 + Math.round(Math.sin(x * 2.1) * 12 + (seededRand(x) - 0.5) * 14);
      ctx.fillStyle = `rgb(${shade}, ${shade - 7}, ${shade - 19})`;
      ctx.fillRect(x, 0, 1, h);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function createDeskShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 18, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(20, 13, 7, 0.62)');
    grad.addColorStop(0.5, 'rgba(20, 13, 7, 0.28)');
    grad.addColorStop(1, 'rgba(20, 13, 7, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createWindowSunTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    // Soft hazy late-afternoon window sunlight cast diagonally across the walnut desk
    ctx.save();
    ctx.filter = 'blur(22px)';
    const panes = [
      [58, 72, 182, 162],
      [268, 72, 182, 162],
      [58, 258, 182, 162],
      [268, 258, 182, 162],
    ];
    for (const [x, y, pw, ph] of panes) {
      const grad = ctx.createLinearGradient(x, y, x + pw, y + ph);
      grad.addColorStop(0, 'rgba(255, 234, 188, 0.24)');
      grad.addColorStop(1, 'rgba(255, 218, 164, 0.05)');
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, pw, ph);
    }
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createRibbonTailGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const hw = 0.09;
  shape.moveTo(-hw, 0.42);
  shape.lineTo(hw, 0.42);
  shape.lineTo(hw, -0.42);
  shape.lineTo(0, -0.26);
  shape.lineTo(-hw, -0.42);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelSegments: 2,
  });
  geo.translate(0, -0.42, -0.006);
  return geo;
}
