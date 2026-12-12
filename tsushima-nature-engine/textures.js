import * as THREE from './three.module.min.js';

/**
 * Procedural High-Resolution Textures matching Ghost of Tsushima Biomes & Flora:
 * - Pampas plumes (Izu_pampas / Kam_pampas / Dec_reeds)
 * - Grass blade fiber detail
 * - Japanese Maple palm leaf & Sakura blossom (Forest_Red / Flowers_Vibrant)
 * - Furrowed Tree Bark (diffuse + bump)
 * - Mossy Cliff / Meadow Terrain texture
 * - Red Spider Lily / Alpine White Flower petals
 */

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function createTerrainTextures() {
  const size = 512;
  const diffCanvas = makeCanvas(size, size);
  const ctx = diffCanvas.getContext('2d');

  // Rich organic mossy earth + deep green turf base
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#2a3a1e');
  grad.addColorStop(0.5, '#344723');
  grad.addColorStop(1, '#26351a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Organic soil/moss speckles and grass thatch micro-fibers
  for (let i = 0; i < 6000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 1 + Math.random() * 3.5;
    const tone = Math.random();
    if (tone < 0.35) ctx.fillStyle = 'rgba(28, 38, 18, 0.35)';
    else if (tone < 0.7) ctx.fillStyle = 'rgba(68, 92, 42, 0.28)';
    else if (tone < 0.9) ctx.fillStyle = 'rgba(92, 86, 48, 0.25)';
    else ctx.fillStyle = 'rgba(110, 128, 60, 0.22)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine directional grass-mat streaks (helps TERRAIN_GRASS_SPEC_FAR_VALUE match distant blades)
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const ang = -0.5 + Math.random() * 1.0;
    const len = 6 + Math.random() * 14;
    ctx.strokeStyle = Math.random() > 0.5 ? 'rgba(84,110,48,0.32)' : 'rgba(34,46,20,0.35)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(diffCanvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRockTexture() {
  const size = 512;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#404347';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const w = 3 + Math.random() * 20;
    const h = 2 + Math.random() * 8;
    const v = 42 + Math.floor(Math.random() * 55);
    ctx.fillStyle = `rgba(${v}, ${v + 2}, ${v + 5}, 0.35)`;
    ctx.fillRect(x, y, w, h);
  }
  // Lichen / moss patches
  for (let i = 0; i < 220; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 4 + Math.random() * 16;
    ctx.fillStyle = 'rgba(65, 92, 46, 0.22)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBarkTextures() {
  const size = 512;
  const diff = makeCanvas(size, size);
  const bump = makeCanvas(size, size);
  const dCtx = diff.getContext('2d');
  const bCtx = bump.getContext('2d');

  dCtx.fillStyle = '#3b2d24';
  dCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Deep vertical bark furrows + gnarled Japanese maple/pine ridges
  for (let x = 0; x < size; x += 3) {
    const wave = Math.sin(x * 0.08) * 12;
    const shade = Math.floor(28 + Math.random() * 34);
    dCtx.strokeStyle = `rgba(${shade + 16}, ${shade + 6}, ${shade}, 0.55)`;
    dCtx.lineWidth = 1.5 + Math.random() * 2.5;
    dCtx.beginPath();
    dCtx.moveTo(x, 0);
    for (let y = 0; y <= size; y += 32) {
      dCtx.lineTo(x + Math.sin(y * 0.04 + x * 0.1) * 5 + wave * 0.15, y);
    }
    dCtx.stroke();

    const bv = Math.random() > 0.45 ? 190 : 45;
    bCtx.strokeStyle = `rgba(${bv}, ${bv}, ${bv}, 0.55)`;
    bCtx.lineWidth = 2 + Math.random() * 2;
    bCtx.beginPath();
    bCtx.moveTo(x, 0);
    for (let y = 0; y <= size; y += 32) {
      bCtx.lineTo(x + Math.sin(y * 0.04 + x * 0.1) * 5 + wave * 0.15, y);
    }
    bCtx.stroke();
  }

  // Subtle green moss near base / crevices
  for (let i = 0; i < 400; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    dCtx.fillStyle = 'rgba(66, 88, 42, 0.18)';
    dCtx.beginPath();
    dCtx.arc(x, y, 2 + Math.random() * 7, 0, Math.PI * 2);
    dCtx.fill();
  }

  const map = new THREE.CanvasTexture(diff);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 4);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bump);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 4);

  return { map, bumpMap };
}

/**
 * Feathery Silver/White Pampas Grass Plume Texture (Izu_pampas / Kam_pampas)
 */
export function createPampasPlumeTexture() {
  const w = 256, h = 512;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  // Central stem stalk
  const stemGrad = ctx.createLinearGradient(0, h, 0, 40);
  stemGrad.addColorStop(0, '#5d6b38');
  stemGrad.addColorStop(0.55, '#9ea075');
  stemGrad.addColorStop(1, '#ece6d8');
  ctx.strokeStyle = stemGrad;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h);
  ctx.quadraticCurveTo(w * 0.48, h * 0.5, w * 0.52, 24);
  ctx.stroke();

  // Dense feathery silky filaments fanning upward from top 65% of plume
  for (let i = 0; i < 420; i++) {
    const t = Math.random();
    const y = 30 + t * (h * 0.62);
    const widthEnvelope = Math.sin(Math.pow(t, 0.7) * Math.PI) * (w * 0.44);
    const side = Math.random() > 0.5 ? 1 : -1;
    const tipX = w * 0.5 + side * (8 + Math.random() * widthEnvelope);
    const tipY = y - (22 + Math.random() * 48);
    const bright = 220 + Math.floor(Math.random() * 35);
    const alpha = (0.35 + Math.random() * 0.55) * (1.0 - t * 0.25);

    ctx.strokeStyle = `rgba(${bright}, ${bright - 4}, ${bright - 14}, ${alpha.toFixed(2)})`;
    ctx.lineWidth = 1.0 + Math.random() * 1.4;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, y);
    ctx.quadraticCurveTo(w * 0.5 + side * widthEnvelope * 0.45, y - 16, tipX, tipY);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Layered Japanese Maple / Sakura Foliage Sprig Cluster Texture (CSprigSet)
 */
export function createFoliageSprigTexture(mode = 'maple') {
  const size = 512;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  const drawMapleLeaf = (cx, cy, scale, rot, fill, veinCol) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.scale(scale, scale);

    ctx.fillStyle = fill;
    ctx.beginPath();
    // 7-lobed Japanese Momiji maple silhouette
    const lobes = [
      [0, -52], [11, -24], [38, -36], [22, -10],
      [48, 2], [18, 12], [28, 34], [6, 20],
      [0, 32], [-6, 20], [-28, 34], [-18, 12],
      [-48, 2], [-22, -10], [-38, -36], [-11, -24]
    ];
    ctx.moveTo(lobes[0][0], lobes[0][1]);
    for (let i = 1; i < lobes.length; i++) {
      ctx.lineTo(lobes[i][0], lobes[i][1]);
    }
    ctx.closePath();
    ctx.fill();

    // Subtle veins
    ctx.strokeStyle = veinCol;
    ctx.lineWidth = 1.6;
    const tips = [[0, -44], [32, -30], [42, 2], [24, 28], [-32, -30], [-42, 2], [-24, 28]];
    for (const [tx, ty] of tips) {
      ctx.beginPath();
      ctx.moveTo(0, 12);
      ctx.lineTo(tx, ty);
      ctx.stroke();
    }
    ctx.restore();
  };

  const drawSakuraCluster = (cx, cy, scale, rot, fill) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.scale(scale, scale);

    for (let p = 0; p < 5; p++) {
      ctx.save();
      ctx.rotate((p * Math.PI * 2) / 5);
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-15, -18, -14, -38, -3, -40);
      ctx.lineTo(0, -34); // characteristic sakura petal notch
      ctx.lineTo(3, -40);
      ctx.bezierCurveTo(14, -38, 15, -18, 0, 0);
      ctx.fill();
      ctx.restore();
    }
    // Stamen center
    ctx.fillStyle = 'rgba(255, 190, 210, 0.95)';
    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // Thin dark twigs connecting leaves inside the sprig card
  ctx.strokeStyle = 'rgba(42, 28, 22, 0.85)';
  ctx.lineWidth = 3;
  for (let t = 0; t < 6; t++) {
    ctx.beginPath();
    ctx.moveTo(size * 0.5, size * 0.92);
    ctx.quadraticCurveTo(
      size * (0.3 + Math.random() * 0.4),
      size * (0.4 + Math.random() * 0.3),
      size * (0.15 + Math.random() * 0.7),
      size * (0.12 + Math.random() * 0.45)
    );
    ctx.stroke();
  }

  // Paint ~26 overlapping foliage/blossom sprites with natural value variation (white/tinted base so biome color uniforms multiply cleanly!)
  for (let i = 0; i < 28; i++) {
    const r = Math.random() * (size * 0.36);
    const a = Math.random() * Math.PI * 2;
    const cx = size * 0.5 + Math.cos(a) * r;
    const cy = size * 0.48 + Math.sin(a) * r;
    const sc = 0.75 + Math.random() * 0.7;
    const rot = Math.random() * Math.PI * 2;
    const lum = 205 + Math.floor(Math.random() * 50);

    if (mode === 'sakura') {
      const col = `rgba(${lum}, ${Math.floor(lum * 0.88)}, ${Math.floor(lum * 0.93)}, 0.96)`;
      drawSakuraCluster(cx, cy, sc * 0.78, rot, col);
    } else {
      const warm = Math.floor(Math.random() * 30);
      const col = `rgba(${lum}, ${Math.max(150, lum - warm)}, ${Math.max(130, lum - warm * 1.4)}, 0.97)`;
      drawMapleLeaf(cx, cy, sc, rot, col, 'rgba(255,255,255,0.22)');
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Single crisp Leaf / Petal texture for GPU Particle System (CParticleSystemNew)
 */
export function createSingleLeafParticleTexture(isBlossom = false) {
  const size = 128;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  ctx.translate(64, 64);

  if (isBlossom) {
    // Crisp sakura petal
    const g = ctx.createLinearGradient(0, -44, 0, 40);
    g.addColorStop(0, '#fff5f8');
    g.addColorStop(1, '#ffb7d0');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 40);
    ctx.bezierCurveTo(-28, 12, -26, -34, -5, -42);
    ctx.lineTo(0, -32);
    ctx.lineTo(5, -42);
    ctx.bezierCurveTo(26, -34, 28, 12, 0, 40);
    ctx.fill();
  } else {
    // Crisp maple leaf particle
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 54);
    g.addColorStop(0, '#ff8f3c');
    g.addColorStop(0.65, '#e84118');
    g.addColorStop(1, '#b8250a');
    ctx.fillStyle = g;
    ctx.beginPath();
    const lobes = [
      [0, -52], [11, -24], [38, -36], [22, -10],
      [48, 2], [18, 12], [28, 34], [6, 20],
      [0, 32], [-6, 20], [-28, 34], [-18, 12],
      [-48, 2], [-22, -10], [-38, -36], [-11, -24]
    ];
    ctx.moveTo(lobes[0][0], lobes[0][1]);
    for (let i = 1; i < lobes.length; i++) ctx.lineTo(lobes[i][0], lobes[i][1]);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Wildflower Head Texture (FlowerSet01..05 / Grass_RedFlower / StrawFlowers)
 */
export function createFlowerTexture() {
  const size = 128;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  ctx.translate(64, 64);

  // Delicate 6-petal radial wildflower
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);
    const g = ctx.createLinearGradient(0, 0, 0, -52);
    g.addColorStop(0, '#ffd4e2');
    g.addColorStop(0.3, '#ffffff');
    g.addColorStop(1, '#fff3f6');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-14, -18, -12, -46, 0, -54);
    ctx.bezierCurveTo(12, -46, 14, -18, 0, 0);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
