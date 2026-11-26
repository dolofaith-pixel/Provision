import * as THREE from 'three';
import { KoiVarietyId } from '../types';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTex(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export interface KoiPondTextures {
  koiMaps: Record<KoiVarietyId, THREE.CanvasTexture>;
  koiBump: THREE.CanvasTexture;
  finWhite: THREE.CanvasTexture;
  finGold: THREE.CanvasTexture;
  finCalico: THREE.CanvasTexture;
  lotusPadMap: THREE.CanvasTexture;
  lotusPadBump: THREE.CanvasTexture;
  pebbleMap: THREE.CanvasTexture;
  pebbleBump: THREE.CanvasTexture;
  pondBedMap: THREE.CanvasTexture;
  softShadow: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * 1024x512 High-Resolution Top-Down Nishikigoi Scale & Gill Bump Map.
 * UV convention: x=0 tail -> x=w snout, y=h/2 exact dorsal spine, y=0.25/0.75 flanks.
 */
function createKoiScaleBump(anisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const [c, ctx] = makeCanvas(w, h);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, w, h);

  // Large iconic carp/koi overlapping reticulated scales from tail to shoulder
  const stepX = 24;
  const stepY = 20;
  for (let row = 0; row <= Math.ceil(h / stepY); row++) {
    const y = row * stepY;
    const xOff = (row % 2) * (stepX * 0.5);
    for (let x = w * 0.04; x < w * 0.72; x += stepX) {
      const sx = x + xOff;
      const g = ctx.createRadialGradient(sx - 3, y, 2, sx, y, stepX * 0.58);
      g.addColorStop(0, 'rgba(222, 222, 222, 0.55)');
      g.addColorStop(0.75, 'rgba(130, 130, 130, 0.3)');
      g.addColorStop(1, 'rgba(42, 42, 42, 0.55)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, y, stepX * 0.54, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Smooth glossy Koi head plate (u > 0.72)
  const headFade = ctx.createLinearGradient(w * 0.69, 0, w * 0.77, 0);
  headFade.addColorStop(0, 'rgba(128, 128, 128, 0)');
  headFade.addColorStop(1, 'rgba(132, 132, 132, 0.94)');
  ctx.fillStyle = headFade;
  ctx.fillRect(w * 0.69, 0, w * 0.31, h);

  return finalizeTex(c, false, anisotropy);
}

function paintKoiScalesOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  rimColor: string,
  highlightColor: string
) {
  ctx.save();
  const stepX = 24;
  const stepY = 20;
  for (let row = 0; row <= Math.ceil(h / stepY); row++) {
    const y = row * stepY;
    const xOff = (row % 2) * (stepX * 0.5);
    for (let x = w * 0.05; x < w * 0.71; x += stepX) {
      const sx = x + xOff;
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(sx, y, stepX * 0.46, Math.PI * 0.68, Math.PI * 1.32);
      ctx.stroke();

      ctx.strokeStyle = highlightColor;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(sx + 2, y, stepX * 0.36, Math.PI * 0.75, Math.PI * 1.25);
      ctx.stroke();
    }
  }
  // Subtle dorsal spine sheen
  const spine = ctx.createLinearGradient(0, h * 0.38, 0, h * 0.62);
  spine.addColorStop(0, 'rgba(255,255,255,0)');
  spine.addColorStop(0.5, 'rgba(255,255,255,0.12)');
  spine.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = spine;
  ctx.fillRect(w * 0.1, h * 0.38, w * 0.75, h * 0.24);
  ctx.restore();
}

function drawOrganicBlotch(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rot: number,
  color: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(rx, 0);
  ctx.bezierCurveTo(rx * 0.9, ry * 0.95, -rx * 0.35, ry * 1.12, -rx * 0.92, ry * 0.35);
  ctx.bezierCurveTo(-rx * 1.08, -ry * 0.42, -rx * 0.28, -ry * 1.08, rx * 0.85, -ry * 0.68);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * 1024x512 Photorealistic Top-Down Nishikigoi Skin Textures (6 classic Japanese Koi varieties).
 */
function createKoiSkinTexture(variety: KoiVarietyId, anisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const [c, ctx] = makeCanvas(w, h);

  if (variety === 'kohaku') {
    // Pure porcelain pearl-white base with bold vermilion-scarlet dorsal saddles
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#dde1e6');
    bg.addColorStop(0.32, '#f9fafc');
    bg.addColorStop(0.5, '#ffffff');
    bg.addColorStop(0.68, '#f8f9fb');
    bg.addColorStop(1, '#dce0e6');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Rich crimson-vermilion Hi patches along dorsal back
    drawOrganicBlotch(ctx, w * 0.79, h * 0.5, 95, 78, 0.08, '#e33412');
    drawOrganicBlotch(ctx, w * 0.52, h * 0.48, 155, 118, -0.1, '#ee3d14');
    drawOrganicBlotch(ctx, w * 0.24, h * 0.53, 108, 86, 0.14, '#e03110');

    // Warm sunlit orange-red center depth on Hi patches
    drawOrganicBlotch(ctx, w * 0.52, h * 0.48, 110, 74, -0.1, 'rgba(255, 110, 32, 0.42)');
    paintKoiScalesOverlay(ctx, w, h, 'rgba(130, 82, 68, 0.2)', 'rgba(255, 250, 244, 0.24)');
  } else if (variety === 'yamabuki') {
    // Luminous metallic liquid-gold Yamabuki Ogon (matches golden Koi in reference photo!)
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#c87e0a');
    bg.addColorStop(0.24, '#f2a814');
    bg.addColorStop(0.5, '#ffe03d');
    bg.addColorStop(0.76, '#f2a814');
    bg.addColorStop(1, '#c47908');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Rich deeper amber-gold reticulated Matsuba dorsal net along spine
    const spineG = ctx.createLinearGradient(0, h * 0.28, 0, h * 0.72);
    spineG.addColorStop(0, 'rgba(210, 115, 10, 0)');
    spineG.addColorStop(0.5, 'rgba(205, 112, 8, 0.34)');
    spineG.addColorStop(1, 'rgba(210, 115, 10, 0)');
    ctx.fillStyle = spineG;
    ctx.fillRect(w * 0.08, h * 0.28, w * 0.64, h * 0.44);

    // Bright sunlit lemon-gold forehead glow
    drawOrganicBlotch(ctx, w * 0.82, h * 0.5, 110, 84, 0, 'rgba(255, 245, 130, 0.48)');
    paintKoiScalesOverlay(ctx, w, h, 'rgba(145, 76, 8, 0.42)', 'rgba(255, 252, 185, 0.38)');
  } else if (variety === 'sanke') {
    // Classic Tri-Color Taisho Sanke / Showa (porcelain white + scarlet red + sumi ink black!)
    ctx.fillStyle = '#f8f9fb';
    ctx.fillRect(0, 0, w, h);

    // Vermilion-red dorsal bands
    drawOrganicBlotch(ctx, w * 0.74, h * 0.46, 108, 92, 0.16, '#eb3a14');
    drawOrganicBlotch(ctx, w * 0.44, h * 0.54, 138, 106, -0.14, '#e43512');
    drawOrganicBlotch(ctx, w * 0.2, h * 0.48, 82, 72, 0.2, '#ea4218');

    // Velvety Sumi jet-black ink markings (iconic calico contrast!)
    drawOrganicBlotch(ctx, w * 0.62, h * 0.39, 54, 42, -0.25, '#12141a');
    drawOrganicBlotch(ctx, w * 0.55, h * 0.62, 62, 46, 0.3, '#101218');
    drawOrganicBlotch(ctx, w * 0.33, h * 0.42, 56, 38, -0.15, '#13161d');
    drawOrganicBlotch(ctx, w * 0.84, h * 0.56, 42, 32, 0.18, '#14171f');
    drawOrganicBlotch(ctx, w * 0.16, h * 0.58, 36, 28, -0.2, '#14161c');

    paintKoiScalesOverlay(ctx, w, h, 'rgba(55, 58, 66, 0.24)', 'rgba(255, 255, 255, 0.22)');
  } else if (variety === 'tancho') {
    // Iconic Japanese Tancho Koi: shimmering pure porcelain-silver body + single ruby forehead disc!
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#cfd8e0');
    bg.addColorStop(0.28, '#f4f7fa');
    bg.addColorStop(0.5, '#ffffff');
    bg.addColorStop(0.72, '#f2f6fa');
    bg.addColorStop(1, '#ccd6df');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Single circular crimson Tancho crown mark right on head (u ~ 0.81)
    const cg = ctx.createRadialGradient(w * 0.81, h * 0.5, 10, w * 0.81, h * 0.5, 62);
    cg.addColorStop(0, '#ff3a18');
    cg.addColorStop(0.8, '#d91f0d');
    cg.addColorStop(1, 'rgba(217, 31, 13, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(w * 0.81, h * 0.5, 60, 0, Math.PI * 2);
    ctx.fill();

    paintKoiScalesOverlay(ctx, w, h, 'rgba(130, 146, 162, 0.24)', 'rgba(255, 255, 255, 0.34)');
  } else if (variety === 'benigoi') {
    // Deep fiery vermilion-tangerine Benigoi Koi (glows vividly against dark pond water)
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#a82208');
    bg.addColorStop(0.26, '#e2440e');
    bg.addColorStop(0.5, '#ff6818');
    bg.addColorStop(0.74, '#e2440e');
    bg.addColorStop(1, '#a42008');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    drawOrganicBlotch(ctx, w * 0.58, h * 0.5, 220, 120, 0, 'rgba(255, 142, 42, 0.32)');
    paintKoiScalesOverlay(ctx, w, h, 'rgba(125, 28, 6, 0.34)', 'rgba(255, 206, 140, 0.3)');
  } else {
    // Pure Metallic Platinum Ogon Koi
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#b6c4cf');
    bg.addColorStop(0.28, '#eaf0f5');
    bg.addColorStop(0.5, '#ffffff');
    bg.addColorStop(0.72, '#e8eef3');
    bg.addColorStop(1, '#b4c2ce');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    paintKoiScalesOverlay(ctx, w, h, 'rgba(128, 144, 158, 0.28)', 'rgba(255, 255, 255, 0.45)');
  }

  return finalizeTex(c, true, anisotropy);
}

/**
 * 512x512 Silky Translucent Flowing Koi Pectoral & Caudal Veil Fin Textures with fine rays.
 */
function createKoiFinTexture(
  baseRgba: string,
  tipRgba: string,
  rayRgba: string,
  anisotropy: number,
  sumiSpot = false
): THREE.CanvasTexture {
  const size = 512;
  const [c, ctx] = makeCanvas(size, size);
  ctx.clearRect(0, 0, size, size);

  const g = ctx.createLinearGradient(0, 0, size, 0);
  g.addColorStop(0, baseRgba);
  g.addColorStop(0.55, baseRgba);
  g.addColorStop(1, tipRgba);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  if (sumiSpot) {
    ctx.fillStyle = 'rgba(16, 18, 24, 0.78)';
    ctx.beginPath();
    ctx.ellipse(size * 0.24, size * 0.46, size * 0.2, size * 0.16, 0.1, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 32; i++) {
    const y = ((i + 0.5) / 32) * size;
    ctx.strokeStyle = rayRgba;
    ctx.lineWidth = i % 2 === 0 ? 3 : 1.6;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size * 0.96, y);
    ctx.stroke();
  }

  return finalizeTex(c, true, anisotropy);
}

/**
 * 512x512 Vibrant Emerald Sculpted Lotus Leaf / Lily Pad Texture with radiating veins.
 */
function createLotusPadTextures(anisotropy: number) {
  const size = 512;
  const [cColor, ctx] = makeCanvas(size, size);
  const [cBump, bCtx] = makeCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Radial emerald-jade gradient (sunlit lime center -> lush botanical green outer edge)
  const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, size * 0.5);
  g.addColorStop(0, '#a6de5c');
  g.addColorStop(0.18, '#6dc044');
  g.addColorStop(0.7, '#4aa336');
  g.addColorStop(0.95, '#3b8d2b');
  g.addColorStop(1, '#2d7222');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // 22 radiating lotus leaf ribs/veins branching near outer margin
  for (let i = 0; i < 22; i++) {
    const ang = (i / 22) * Math.PI * 2;
    const xEnd = cx + Math.cos(ang) * size * 0.48;
    const yEnd = cy + Math.sin(ang) * size * 0.48;

    ctx.strokeStyle = 'rgba(182, 232, 118, 0.48)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(xEnd, yEnd);
    ctx.stroke();

    bCtx.strokeStyle = 'rgba(215, 215, 215, 0.55)';
    bCtx.lineWidth = 4;
    bCtx.beginPath();
    bCtx.moveTo(cx, cy);
    bCtx.lineTo(xEnd, yEnd);
    bCtx.stroke();

    // Subtle Y-fork near outer rim
    const bx = cx + Math.cos(ang) * size * 0.34;
    const by = cy + Math.sin(ang) * size * 0.34;
    for (const delta of [-0.14, 0.14]) {
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(cx + Math.cos(ang + delta) * size * 0.47, cy + Math.sin(ang + delta) * size * 0.47);
      ctx.stroke();
    }
  }

  // Pale golden-green central stem hub
  ctx.fillStyle = '#c8ec86';
  ctx.beginPath();
  ctx.arc(cx, cy, 14, 0, Math.PI * 2);
  ctx.fill();

  return {
    lotusPadMap: finalizeTex(cColor, true, anisotropy),
    lotusPadBump: finalizeTex(cBump, false, anisotropy),
  };
}

/**
 * 512x512 Speckled River-Stone Granite Pebble Texture (matches smooth river stones in reference photo).
 */
function createPebbleTextures(anisotropy: number) {
  const size = 512;
  const [cColor, ctx] = makeCanvas(size, size);
  const [cBump, bCtx] = makeCanvas(size, size);

  ctx.fillStyle = '#9e927c';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  let seed = 7331;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Warm mineral blotches
  for (let i = 0; i < 320; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 10 + rnd() * 34;
    ctx.fillStyle =
      rnd() > 0.5 ? 'rgba(186, 174, 148, 0.18)' : 'rgba(92, 84, 72, 0.2)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine natural granite salt-and-pepper river stone grains
  for (let i = 0; i < 14000; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 0.8 + rnd() * 2.2;
    const roll = rnd();
    ctx.fillStyle =
      roll > 0.62
        ? 'rgba(232, 224, 206, 0.35)'
        : roll > 0.24
          ? 'rgba(62, 56, 48, 0.38)'
          : 'rgba(164, 134, 96, 0.3)';
    ctx.fillRect(x, y, r, r);

    const g = roll > 0.5 ? 165 : 85;
    bCtx.fillStyle = `rgba(${g}, ${g}, ${g}, 0.32)`;
    bCtx.fillRect(x, y, r, r);
  }

  return {
    pebbleMap: finalizeTex(cColor, true, anisotropy),
    pebbleBump: finalizeTex(cBump, false, anisotropy),
  };
}

/**
 * 512x512 Submerged Dark Mineral Pond Bed Texture with soft pebbles & natural depth variation.
 */
function createPondBedTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const [c, ctx] = makeCanvas(size, size);

  ctx.fillStyle = '#24292b';
  ctx.fillRect(0, 0, size, size);

  let seed = 5519;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 420; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const rx = 10 + rnd() * 26;
    const ry = rx * (0.65 + rnd() * 0.45);
    const v = 26 + Math.floor(rnd() * 34);
    ctx.fillStyle = `rgba(${v + 4}, ${v + 8}, ${v + 9}, 0.35)`;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rnd() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTex(c, true, anisotropy, 3, 2);
}

function createSoftShadowTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const [c, ctx] = makeCanvas(size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(6, 10, 12, 0.58)');
  g.addColorStop(0.55, 'rgba(6, 10, 12, 0.24)');
  g.addColorStop(1, 'rgba(6, 10, 12, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return finalizeTex(c, true, anisotropy);
}

export function createKoiPondTextures(anisotropy: number): KoiPondTextures {
  const varieties: KoiVarietyId[] = [
    'kohaku',
    'yamabuki',
    'sanke',
    'tancho',
    'benigoi',
    'platinum',
  ];

  const koiMaps = {} as Record<KoiVarietyId, THREE.CanvasTexture>;
  for (const v of varieties) {
    koiMaps[v] = createKoiSkinTexture(v, anisotropy);
  }

  const koiBump = createKoiScaleBump(anisotropy);
  const finWhite = createKoiFinTexture(
    'rgba(255, 255, 255, 0.94)',
    'rgba(242, 248, 255, 0.42)',
    'rgba(220, 232, 242, 0.45)',
    anisotropy
  );
  const finGold = createKoiFinTexture(
    'rgba(255, 214, 62, 0.94)',
    'rgba(255, 242, 170, 0.44)',
    'rgba(218, 152, 22, 0.38)',
    anisotropy
  );
  const finCalico = createKoiFinTexture(
    'rgba(252, 252, 255, 0.94)',
    'rgba(240, 246, 252, 0.45)',
    'rgba(195, 206, 218, 0.42)',
    anisotropy,
    true
  );

  const { lotusPadMap, lotusPadBump } = createLotusPadTextures(anisotropy);
  const { pebbleMap, pebbleBump } = createPebbleTextures(anisotropy);
  const pondBedMap = createPondBedTexture(anisotropy);
  const softShadow = createSoftShadowTexture(anisotropy);

  return {
    koiMaps,
    koiBump,
    finWhite,
    finGold,
    finCalico,
    lotusPadMap,
    lotusPadBump,
    pebbleMap,
    pebbleBump,
    pondBedMap,
    softShadow,
    dispose: () => {
      Object.values(koiMaps).forEach((t) => t.dispose());
      koiBump.dispose();
      finWhite.dispose();
      finGold.dispose();
      finCalico.dispose();
      lotusPadMap.dispose();
      lotusPadBump.dispose();
      pebbleMap.dispose();
      pebbleBump.dispose();
      pondBedMap.dispose();
      softShadow.dispose();
    },
  };
}
