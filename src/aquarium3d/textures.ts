import * as THREE from 'three';
import { FishSpeciesId } from '../types';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(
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

export interface AquariumTextures {
  sandMap: THREE.CanvasTexture;
  sandBump: THREE.CanvasTexture;
  rockMap: THREE.CanvasTexture;
  rockBump: THREE.CanvasTexture;
  brainMap: THREE.CanvasTexture;
  brainBump: THREE.CanvasTexture;
  softParticle: THREE.CanvasTexture;
  fishMaps: Record<FishSpeciesId, THREE.CanvasTexture>;
  fishFinMaps: Record<FishSpeciesId, THREE.CanvasTexture>;
  fishScaleBump: THREE.CanvasTexture;
  fishEyeIrisGold: THREE.CanvasTexture;
  fishEyeIrisSilver: THREE.CanvasTexture;
  fishEyeIrisBlue: THREE.CanvasTexture;
  dispose: () => void;
}

function createSandTextures(anisotropy: number) {
  const size = 1024;
  const [cColor, ctx] = makeCanvas(size, size);
  const [cBump, bCtx] = makeCanvas(size, size);

  ctx.fillStyle = '#d0c4ab';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Soft realistic underwater current sand ripples
  for (let y = 0; y < size; y += 2) {
    const wave =
      Math.sin((y / size) * Math.PI * 10) * 0.65 +
      Math.sin((y / size) * Math.PI * 22 + 1.2) * 0.35;
    const norm = wave * 0.5 + 0.5;
    const shade = Math.round(186 + norm * 32);
    ctx.fillStyle = `rgba(${shade + 14}, ${shade + 6}, ${shade - 10}, 0.28)`;
    ctx.fillRect(0, y, size, 2);

    const bShade = Math.round(98 + norm * 62);
    bCtx.fillStyle = `rgba(${bShade}, ${bShade}, ${bShade}, 0.5)`;
    bCtx.fillRect(0, y, size, 2);
  }

  // High-resolution aragonite coral sand grains, shell fragments & subtle warm speckles
  let seed = 1337;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 24000; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 0.7 + rnd() * 2.1;
    const roll = rnd();
    if (roll > 0.52) {
      ctx.fillStyle = `rgba(248, 241, 224, ${0.16 + rnd() * 0.34})`;
    } else if (roll > 0.14) {
      ctx.fillStyle = `rgba(122, 108, 86, ${0.14 + rnd() * 0.26})`;
    } else {
      // Tiny pink/coral crushed aragonite flecks
      ctx.fillStyle = `rgba(196, 152, 140, ${0.18 + rnd() * 0.22})`;
    }
    ctx.fillRect(x, y, r, r);

    const g = roll > 0.5 ? 168 + Math.floor(rnd() * 72) : 58 + Math.floor(rnd() * 52);
    bCtx.fillStyle = `rgba(${g}, ${g}, ${g}, 0.38)`;
    bCtx.fillRect(x, y, r, r);
  }

  return {
    sandMap: finalizeTexture(cColor, true, anisotropy, 5, 3),
    sandBump: finalizeTexture(cBump, false, anisotropy, 5, 3),
  };
}

function createLiveRockTextures(anisotropy: number) {
  const size = 1024;
  const [cColor, ctx] = makeCanvas(size, size);
  const [cBump, bCtx] = makeCanvas(size, size);

  ctx.fillStyle = '#4e4a45';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  let seed = 8821;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Layered limestone strata, coralline purple-magenta crust & reef pores
  for (let i = 0; i < 1600; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 6 + rnd() * 44;
    const roll = rnd();
    let col = 'rgba(74, 70, 64, 0.26)';
    if (roll < 0.26) col = 'rgba(142, 72, 122, 0.26)'; // crustose coralline pink-purple
    else if (roll < 0.38) col = 'rgba(176, 98, 146, 0.18)'; // bright magenta coralline rim
    else if (roll < 0.54) col = 'rgba(116, 108, 92, 0.25)'; // warm calcareous rock
    else if (roll < 0.68) col = 'rgba(48, 76, 62, 0.22)'; // marine algae tint
    else if (roll < 0.88) col = 'rgba(26, 25, 24, 0.32)'; // deep reef crevices

    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();

    const bv = roll < 0.55 ? 168 + Math.floor(rnd() * 76) : 24 + Math.floor(rnd() * 52);
    bCtx.beginPath();
    bCtx.arc(x, y, r * 0.68, 0, Math.PI * 2);
    bCtx.fillStyle = `rgba(${bv}, ${bv}, ${bv}, 0.3)`;
    bCtx.fill();
  }

  // Fine porous micro-pits for tactile live-rock realism
  for (let i = 0; i < 4000; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 1 + rnd() * 3.5;
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(20, 18, 16, 0.35)' : 'rgba(200, 186, 170, 0.18)';
    ctx.fillRect(x, y, r, r);
    const bv = rnd() > 0.5 ? 25 : 225;
    bCtx.fillStyle = `rgba(${bv}, ${bv}, ${bv}, 0.4)`;
    bCtx.fillRect(x, y, r, r);
  }

  return {
    rockMap: finalizeTexture(cColor, true, anisotropy, 2, 2),
    rockBump: finalizeTexture(cBump, false, anisotropy, 2, 2),
  };
}

function createBrainCoralTextures(anisotropy: number) {
  const size = 512;
  const [cColor, ctx] = makeCanvas(size, size);
  const [cBump, bCtx] = makeCanvas(size, size);

  ctx.fillStyle = '#755630';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#363636';
  bCtx.fillRect(0, 0, size, size);

  ctx.lineCap = 'round';
  bCtx.lineCap = 'round';
  for (let row = 0; row < 22; row++) {
    const baseY = (row / 22) * size;
    ctx.beginPath();
    bCtx.beginPath();
    for (let x = 0; x <= size; x += 6) {
      const wave =
        Math.sin(x * 0.048 + row * 1.45) * 14 +
        Math.cos(x * 0.095 - row * 0.9) * 7;
      const y = baseY + wave;
      if (x === 0) {
        ctx.moveTo(x, y);
        bCtx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
        bCtx.lineTo(x, y);
      }
    }
    ctx.strokeStyle = '#dfb874';
    ctx.lineWidth = 10.5;
    ctx.stroke();

    ctx.strokeStyle = '#f2da9d';
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.strokeStyle = '#3c2a14';
    ctx.lineWidth = 3;
    ctx.stroke();

    bCtx.strokeStyle = '#ececec';
    bCtx.lineWidth = 11;
    bCtx.stroke();
  }

  return {
    brainMap: finalizeTexture(cColor, true, anisotropy, 2, 2),
    brainBump: finalizeTexture(cBump, false, anisotropy, 2, 2),
  };
}

function createSoftParticleTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 64;
  const [c, ctx] = makeCanvas(size, size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.32, 'rgba(220, 248, 255, 0.55)');
  grad.addColorStop(1, 'rgba(220, 248, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return finalizeTexture(c, true, anisotropy);
}

/**
 * 1024x512 high-resolution biological fish scale + operculum (gill slit) + lateral line bump map.
 * Gives every fish genuine light-catching cycloid scale micro-relief under reef LEDs.
 */
function createFishScaleBumpMap(anisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const [c, ctx] = makeCanvas(w, h);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, w, h);

  // Overlapping imbricated cycloid scales across body (from tail u=0.04 to gill u=0.72)
  const stepX = 16;
  const stepY = 12;
  for (let row = 0; row <= Math.ceil(h / stepY); row++) {
    const y = row * stepY;
    const xOff = (row % 2) * (stepX * 0.5);
    for (let x = w * 0.02; x < w * 0.74; x += stepX) {
      const sx = x + xOff;
      // Scale convex highlight
      const g = ctx.createRadialGradient(sx - 2, y, 1, sx, y, stepX * 0.58);
      g.addColorStop(0, 'rgba(218, 218, 218, 0.55)');
      g.addColorStop(0.75, 'rgba(130, 130, 130, 0.35)');
      g.addColorStop(1, 'rgba(42, 42, 42, 0.55)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, y, stepX * 0.54, 0, Math.PI * 2);
      ctx.fill();

      // Crisp posterior scale rim
      ctx.strokeStyle = 'rgba(40, 40, 40, 0.45)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(sx, y, stepX * 0.52, Math.PI * 0.65, Math.PI * 1.35);
      ctx.stroke();
    }
  }

  // Smooth head plate forward of gill cover
  const headGrad = ctx.createLinearGradient(w * 0.7, 0, w * 0.8, 0);
  headGrad.addColorStop(0, 'rgba(128, 128, 128, 0)');
  headGrad.addColorStop(1, 'rgba(132, 132, 132, 0.88)');
  ctx.fillStyle = headGrad;
  ctx.fillRect(w * 0.7, 0, w * 0.3, h);

  // Anatomical gill cover (operculum) groove & raised ridge
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(w * 0.735, h * 0.18);
  ctx.quadraticCurveTo(w * 0.695, h * 0.5, w * 0.75, h * 0.82);
  ctx.strokeStyle = 'rgba(18, 18, 18, 0.85)';
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(w * 0.742, h * 0.18);
  ctx.quadraticCurveTo(w * 0.703, h * 0.5, w * 0.757, h * 0.82);
  ctx.strokeStyle = 'rgba(230, 230, 230, 0.55)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  // Delicate curved sensory lateral line
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(w * 0.12, h * 0.48);
  ctx.quadraticCurveTo(w * 0.42, h * 0.34, w * 0.7, h * 0.42);
  ctx.strokeStyle = 'rgba(72, 72, 72, 0.45)';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.restore();

  return finalizeTexture(c, false, anisotropy);
}

/**
 * 256x256 realistic fish eye iris with fibrous ring, dark limbal border & specular depth.
 */
function createFishEyeIrisTexture(
  irisOuter: string,
  irisInner: string,
  anisotropy: number
): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#090b0f';
  ctx.fillRect(0, 0, size, size);

  // Outer iris gradient
  const g = ctx.createRadialGradient(cx, cy, size * 0.16, cx, cy, size * 0.48);
  g.addColorStop(0, irisInner);
  g.addColorStop(0.55, irisOuter);
  g.addColorStop(0.88, '#1a1b20');
  g.addColorStop(1, '#08090d');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.48, 0, Math.PI * 2);
  ctx.fill();

  // Radial organic iris fibers
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(10,12,18,0.28)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * size * 0.22, Math.sin(a) * size * 0.22);
    ctx.lineTo(Math.cos(a) * size * 0.44, Math.sin(a) * size * 0.44);
    ctx.stroke();
  }
  ctx.restore();

  // Deep jet-black central pupil
  ctx.fillStyle = '#020305';
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.25, 0, Math.PI * 2);
  ctx.fill();

  // Crisp glossy catchlight reflections
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.beginPath();
  ctx.ellipse(cx - size * 0.1, cy - size * 0.12, size * 0.065, size * 0.045, -0.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(175, 240, 255, 0.45)';
  ctx.beginPath();
  ctx.arc(cx + size * 0.11, cy + size * 0.12, size * 0.025, 0, Math.PI * 2);
  ctx.fill();

  return finalizeTexture(c, true, anisotropy);
}

/**
 * Helper to draw realistic high-res overlapping scale shimmer, countershading, gill shadow,
 * and subtle mouth detailing onto any 1024x512 fish skin texture.
 */
function paintAnatomicalDetails(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  scaleHighlight: string,
  gillShadow = 'rgba(12, 10, 14, 0.42)'
) {
  // Fine scale sheen across torso
  ctx.save();
  ctx.strokeStyle = scaleHighlight;
  ctx.lineWidth = 1.25;
  const stepX = 16;
  const stepY = 12;
  for (let row = 1; row < h / stepY; row++) {
    const y = row * stepY;
    const xOff = (row % 2) * (stepX * 0.5);
    for (let x = w * 0.06; x < w * 0.72; x += stepX) {
      ctx.beginPath();
      ctx.arc(x + xOff, y, stepX * 0.45, Math.PI * 0.72, Math.PI * 1.28);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Subtle countershading: slightly deeper dorsal crest, pearlescent belly highlight
  // Note: in our body UV, v=0 is bottom belly (canvas y = h) and v=1 is top dorsal (canvas y = 0)
  const dorsalShade = ctx.createLinearGradient(0, 0, 0, h * 0.24);
  dorsalShade.addColorStop(0, 'rgba(6, 12, 22, 0.28)');
  dorsalShade.addColorStop(1, 'rgba(6, 12, 22, 0)');
  ctx.fillStyle = dorsalShade;
  ctx.fillRect(0, 0, w, h * 0.24);

  const bellyLight = ctx.createLinearGradient(0, h * 0.76, 0, h);
  bellyLight.addColorStop(0, 'rgba(255, 252, 245, 0)');
  bellyLight.addColorStop(1, 'rgba(255, 250, 240, 0.16)');
  ctx.fillStyle = bellyLight;
  ctx.fillRect(0, h * 0.76, w, h * 0.24);

  // Curved gill cover (operculum) shadow line
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(w * 0.735, h * 0.2);
  ctx.quadraticCurveTo(w * 0.695, h * 0.5, w * 0.748, h * 0.8);
  ctx.strokeStyle = gillShadow;
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();

  // Subtle mouth line at snout (u ~ 0.96)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(w * 0.92, h * 0.53);
  ctx.quadraticCurveTo(w * 0.96, h * 0.52, w * 0.995, h * 0.5);
  ctx.strokeStyle = 'rgba(18, 12, 14, 0.45)';
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.restore();
}

/**
 * 1024x512 Photorealistic Species Skin Textures.
 * Canvas coordinate mapping on sculpted fish body:
 *   x = 0 -> tail peduncle (u = 0)
 *   x = w -> snout tip (u = 1)
 *   y = 0 -> dorsal back (v = 1)
 *   y = h -> ventral belly (v = 0)
 */
function createFishSkinTexture(
  species: FishSpeciesId,
  anisotropy: number
): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const [c, ctx] = makeCanvas(w, h);

  if (species === 'clownfish') {
    // Rich Amphiprion ocellaris orange-tangerine gradient with deeper dorsal saddle
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#b93608');
    grad.addColorStop(0.22, '#eb5612');
    grad.addColorStop(0.55, '#ff771c');
    grad.addColorStop(0.84, '#f56817');
    grad.addColorStop(1, '#d14b10');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Organic mottled vibrancy
    const glow = ctx.createRadialGradient(w * 0.55, h * 0.48, 30, w * 0.55, h * 0.48, w * 0.42);
    glow.addColorStop(0, 'rgba(255, 168, 60, 0.24)');
    glow.addColorStop(1, 'rgba(255, 120, 20, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Helper for organically curved pearl-white bars with crisp feathered black rims
    const drawCurvedBand = (
      xTop: number,
      xMid: number,
      xBot: number,
      halfWTop: number,
      halfWMid: number,
      halfWBot: number,
      borderPx: number
    ) => {
      const tracePath = (extra: number) => {
        ctx.beginPath();
        ctx.moveTo(xTop - halfWTop - extra, -10);
        ctx.quadraticCurveTo(xMid - halfWMid - extra, h * 0.5, xBot - halfWBot - extra, h + 10);
        ctx.lineTo(xBot + halfWBot + extra, h + 10);
        ctx.quadraticCurveTo(xMid + halfWMid + extra, h * 0.5, xTop + halfWTop + extra, -10);
        ctx.closePath();
      };

      // Charcoal-black organic border
      tracePath(borderPx);
      ctx.fillStyle = '#151210';
      ctx.fill();

      // Pearl-white inner bar with subtle warm cream shading
      tracePath(0);
      const wg = ctx.createLinearGradient(0, 0, 0, h);
      wg.addColorStop(0, '#eae3d7');
      wg.addColorStop(0.45, '#ffffff');
      wg.addColorStop(1, '#efe7da');
      ctx.fillStyle = wg;
      ctx.fill();
    };

    // Tail peduncle bar
    drawCurvedBand(w * 0.14, w * 0.16, w * 0.14, 24, 28, 22, 11);
    // Iconic forward-bulging middle saddle bar
    drawCurvedBand(w * 0.47, w * 0.54, w * 0.47, 50, 62, 42, 13);
    // Head / operculum curved headband
    drawCurvedBand(w * 0.74, w * 0.785, w * 0.75, 36, 40, 32, 12);

    paintAnatomicalDetails(ctx, w, h, 'rgba(255, 226, 185, 0.22)');
  } else if (species === 'blue-tang') {
    // Vivid cobalt-royal blue surgeonfish body
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#0a2978');
    grad.addColorStop(0.28, '#1452d6');
    grad.addColorStop(0.62, '#1f6ff2');
    grad.addColorStop(0.88, '#1550cc');
    grad.addColorStop(1, '#0d3494');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle iridescent cyan flank sheen
    const sheen = ctx.createRadialGradient(w * 0.52, h * 0.52, 20, w * 0.52, h * 0.52, w * 0.4);
    sheen.addColorStop(0, 'rgba(92, 202, 255, 0.25)');
    sheen.addColorStop(1, 'rgba(20, 82, 214, 0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, w, h);

    // Iconic jet-black painter's palette sweeping from eye to caudal spine
    ctx.save();
    ctx.fillStyle = '#090c14';
    ctx.beginPath();
    ctx.moveTo(w * 0.84, h * 0.36);
    ctx.bezierCurveTo(w * 0.68, h * 0.14, w * 0.34, h * 0.08, w * 0.04, h * 0.22);
    ctx.lineTo(w * 0.04, h * 0.38);
    ctx.bezierCurveTo(w * 0.25, h * 0.34, w * 0.32, h * 0.62, w * 0.55, h * 0.58);
    ctx.bezierCurveTo(w * 0.7, h * 0.55, w * 0.78, h * 0.46, w * 0.86, h * 0.44);
    ctx.closePath();
    ctx.fill();

    // Lower black caudal wedge outline
    ctx.beginPath();
    ctx.moveTo(w * 0.02, h * 0.64);
    ctx.quadraticCurveTo(w * 0.15, h * 0.6, w * 0.24, h * 0.52);
    ctx.lineTo(w * 0.02, h * 0.76);
    ctx.closePath();
    ctx.fill();

    // Royal blue oval "thumbhole" window inside the black palette
    ctx.fillStyle = '#1b66e8';
    ctx.beginPath();
    ctx.ellipse(w * 0.48, h * 0.38, w * 0.145, h * 0.115, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Sharp triangular canary-yellow caudal wedge (u = 0..0.24)
    const yellowGrad = ctx.createLinearGradient(0, h * 0.5, w * 0.25, h * 0.5);
    yellowGrad.addColorStop(0, '#ffe438');
    yellowGrad.addColorStop(0.75, '#f7c919');
    yellowGrad.addColorStop(1, '#e5b10e');
    ctx.fillStyle = yellowGrad;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.32);
    ctx.lineTo(w * 0.24, h * 0.5);
    ctx.lineTo(0, h * 0.68);
    ctx.closePath();
    ctx.fill();

    paintAnatomicalDetails(ctx, w, h, 'rgba(148, 215, 255, 0.2)', 'rgba(5, 8, 18, 0.55)');
  } else if (species === 'yellow-tang') {
    // Luminous sunlit Zebrasoma flavescens lemon-canary yellow
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#d8960c');
    grad.addColorStop(0.2, '#f9cc20');
    grad.addColorStop(0.55, '#ffea4d');
    grad.addColorStop(0.85, '#f7d128');
    grad.addColorStop(1, '#d89b10');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle sunlit translucent core glow
    const core = ctx.createRadialGradient(w * 0.52, h * 0.5, 40, w * 0.52, h * 0.5, w * 0.38);
    core.addColorStop(0, 'rgba(255, 255, 185, 0.36)');
    core.addColorStop(1, 'rgba(255, 224, 50, 0)');
    ctx.fillStyle = core;
    ctx.fillRect(0, 0, w, h);

    // Pearlescent horizontal pale-gold midline blaze
    const blaze = ctx.createLinearGradient(0, h * 0.42, 0, h * 0.58);
    blaze.addColorStop(0, 'rgba(255, 255, 240, 0)');
    blaze.addColorStop(0.5, 'rgba(255, 255, 244, 0.42)');
    blaze.addColorStop(1, 'rgba(255, 255, 240, 0)');
    ctx.fillStyle = blaze;
    ctx.fillRect(w * 0.14, h * 0.42, w * 0.56, h * 0.16);

    // Crisp ivory-white defensive caudal scalpel spine
    ctx.fillStyle = '#fffef6';
    ctx.shadowColor = 'rgba(130, 88, 0, 0.45)';
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.ellipse(w * 0.13, h * 0.5, 28, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    paintAnatomicalDetails(ctx, w, h, 'rgba(255, 252, 200, 0.28)', 'rgba(140, 92, 8, 0.36)');
  } else if (species === 'moorish-idol') {
    // Pure ivory-silk anterior + rich golden posterior saddle + velvet-black broad bars
    const baseGrad = ctx.createLinearGradient(0, 0, w, 0);
    baseGrad.addColorStop(0, '#f4efe2');
    baseGrad.addColorStop(0.32, '#f2c130');
    baseGrad.addColorStop(0.52, '#fae282');
    baseGrad.addColorStop(0.62, '#fbf9f2');
    baseGrad.addColorStop(1, '#f7f4eb');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    // Posterior broad velvet-black band (slightly raked)
    ctx.fillStyle = '#111218';
    ctx.beginPath();
    ctx.moveTo(w * 0.14, 0);
    ctx.lineTo(w * 0.34, 0);
    ctx.lineTo(w * 0.29, h);
    ctx.lineTo(w * 0.11, h);
    ctx.closePath();
    ctx.fill();

    // Subtle pale ice-blue pinstripe edge on rear black bar
    ctx.strokeStyle = 'rgba(175, 215, 242, 0.55)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(w * 0.145, 0);
    ctx.lineTo(w * 0.115, h);
    ctx.stroke();

    // Anterior broad velvet-black ocular/head band
    ctx.fillStyle = '#111218';
    ctx.beginPath();
    ctx.moveTo(w * 0.58, 0);
    ctx.lineTo(w * 0.81, 0);
    ctx.lineTo(w * 0.76, h);
    ctx.lineTo(w * 0.54, h);
    ctx.closePath();
    ctx.fill();

    // Bright tangerine-orange snout saddle with crisp black outline & black lower jaw
    ctx.fillStyle = '#14151b';
    ctx.beginPath();
    ctx.ellipse(w * 0.9, h * 0.42, w * 0.085, h * 0.13, -0.08, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f2781c';
    ctx.beginPath();
    ctx.ellipse(w * 0.9, h * 0.42, w * 0.072, h * 0.105, -0.08, 0, Math.PI * 2);
    ctx.fill();

    // Black chin patch
    ctx.fillStyle = '#14151b';
    ctx.fillRect(w * 0.88, h * 0.54, w * 0.12, h * 0.18);

    paintAnatomicalDetails(ctx, w, h, 'rgba(200, 200, 195, 0.16)', 'rgba(10, 10, 14, 0.48)');
  } else if (species === 'emperor-angel') {
    // Pomacanthus imperator — Emperor Angelfish: royal-blue flank with luminous diagonal golden stripes,
    // cobalt-black face mask edged in electric cyan, and deep violet chest
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0f2f8a');
    bg.addColorStop(0.5, '#1b4cc4');
    bg.addColorStop(1, '#0c205e');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // 14 iconic gently arched luminous yellow-gold longitudinal stripes
    for (let i = 0; i < 14; i++) {
      const yStart = h * (0.06 + (i / 13) * 0.88);
      ctx.beginPath();
      ctx.moveTo(w * 0.04, yStart - h * 0.05);
      ctx.quadraticCurveTo(w * 0.36, yStart - h * 0.02, w * 0.72, yStart + h * 0.06);
      ctx.strokeStyle = i % 2 === 0 ? '#ffd845' : '#f2bc24';
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Subtle electric-cyan shimmer border on top of each gold stripe
      ctx.strokeStyle = 'rgba(110, 215, 255, 0.35)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Golden-yellow tail peduncle transition
    const tailGrad = ctx.createLinearGradient(0, 0, w * 0.16, 0);
    tailGrad.addColorStop(0, '#ffbf26');
    tailGrad.addColorStop(0.65, '#f0a614');
    tailGrad.addColorStop(1, 'rgba(240, 166, 20, 0)');
    ctx.fillStyle = tailGrad;
    ctx.fillRect(0, 0, w * 0.16, h);

    // Deep midnight-navy gill & pectoral band with luminous electric-blue border
    ctx.fillStyle = '#0a122e';
    ctx.beginPath();
    ctx.moveTo(w * 0.66, h * 0.2);
    ctx.quadraticCurveTo(w * 0.61, h * 0.56, w * 0.7, h);
    ctx.lineTo(w * 0.83, h);
    ctx.quadraticCurveTo(w * 0.74, h * 0.55, w * 0.76, h * 0.22);
    ctx.closePath();
    ctx.fill();

    // Electric sky-blue operculum trim
    ctx.strokeStyle = '#4ad2ff';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(w * 0.665, h * 0.2);
    ctx.quadraticCurveTo(w * 0.615, h * 0.56, w * 0.705, h * 0.98);
    ctx.stroke();

    // Olive-gold brow & ivory snout
    const faceGrad = ctx.createLinearGradient(w * 0.74, 0, w, 0);
    faceGrad.addColorStop(0, '#c8d67a');
    faceGrad.addColorStop(0.55, '#ecefe4');
    faceGrad.addColorStop(1, '#ffffff');
    ctx.fillStyle = faceGrad;
    ctx.fillRect(w * 0.74, 0, w * 0.26, h);

    // Iconic black emperor eye-mask edged in neon blue
    ctx.fillStyle = '#090d1a';
    ctx.beginPath();
    ctx.moveTo(w * 0.76, h * 0.08);
    ctx.quadraticCurveTo(w * 0.84, h * 0.34, w * 0.89, h * 0.6);
    ctx.lineTo(w * 0.8, h * 0.66);
    ctx.quadraticCurveTo(w * 0.76, h * 0.38, w * 0.71, h * 0.14);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#5cd8ff';
    ctx.lineWidth = 6;
    ctx.stroke();

    paintAnatomicalDetails(ctx, w, h, 'rgba(180, 230, 255, 0.22)', 'rgba(6, 12, 32, 0.52)');
  } else if (species === 'copperband') {
    // Chelmon rostratus — Copperband Butterflyfish: pearlescent satin white body,
    // 4 crisp copper-amber vertical bars with fine dark margins, and black/white false eyespot!
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#eae6dc');
    bg.addColorStop(0.4, '#fdfcf8');
    bg.addColorStop(0.85, '#f6f3ec');
    bg.addColorStop(1, '#ded9ce');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle delicate pearlescent horizontal scale pinstripes
    ctx.strokeStyle = 'rgba(190, 175, 148, 0.28)';
    ctx.lineWidth = 1.5;
    for (let y = 18; y < h; y += 16) {
      ctx.beginPath();
      ctx.moveTo(w * 0.1, y);
      ctx.lineTo(w * 0.82, y);
      ctx.stroke();
    }

    const drawCopperBar = (xCenter: number, bw: number, tilt = 0) => {
      const gradBar = ctx.createLinearGradient(xCenter - bw, 0, xCenter + bw, 0);
      gradBar.addColorStop(0, '#b55c14');
      gradBar.addColorStop(0.25, '#ea8e2d');
      gradBar.addColorStop(0.55, '#f6b148');
      gradBar.addColorStop(0.8, '#e38022');
      gradBar.addColorStop(1, '#a95110');

      // Thin dark chocolate margin
      ctx.fillStyle = '#3b2410';
      ctx.beginPath();
      ctx.moveTo(xCenter - bw * 0.5 - 4 + tilt, 0);
      ctx.lineTo(xCenter + bw * 0.5 + 4 + tilt, 0);
      ctx.lineTo(xCenter + bw * 0.5 + 4 - tilt, h);
      ctx.lineTo(xCenter - bw * 0.5 - 4 - tilt, h);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = gradBar;
      ctx.beginPath();
      ctx.moveTo(xCenter - bw * 0.5 + tilt, 0);
      ctx.lineTo(xCenter + bw * 0.5 + tilt, 0);
      ctx.lineTo(xCenter + bw * 0.5 - tilt, h);
      ctx.lineTo(xCenter - bw * 0.5 - tilt, h);
      ctx.closePath();
      ctx.fill();
    };

    // Tail peduncle narrow copper bar
    drawCopperBar(w * 0.14, 34, 4);
    // Posterior broad copper band (hosts the ocellus eyespot)
    drawCopperBar(w * 0.34, 92, 12);
    // Mid-body broad copper band
    drawCopperBar(w * 0.59, 86, 10);
    // Ocular copper eye-stripe
    drawCopperBar(w * 0.78, 42, -6);

    // Subtle golden dorsal tint along elongated snout
    ctx.fillStyle = '#e58d2d';
    ctx.fillRect(w * 0.84, h * 0.32, w * 0.16, h * 0.16);

    // Iconic jet-black false eyespot (ocellus) with luminous pearl-white halo on upper posterior band
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(w * 0.33, h * 0.25, 40, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0e0f14';
    ctx.beginPath();
    ctx.arc(w * 0.33, h * 0.25, 29, 0, Math.PI * 2);
    ctx.fill();

    paintAnatomicalDetails(ctx, w, h, 'rgba(255, 240, 210, 0.24)', 'rgba(80, 52, 22, 0.38)');
  } else if (species === 'anthias') {
    // Pseudanthias squamipinnis — Lyretail Anthias: electric coral-orange to magenta-rose reef jewel
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#c72258');
    grad.addColorStop(0.28, '#f04b6e');
    grad.addColorStop(0.58, '#ff7d47');
    grad.addColorStop(0.84, '#ffab5e');
    grad.addColorStop(1, '#ffe0b5');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Pearlescent lilac-magenta iridescence along upper flank
    const irid = ctx.createRadialGradient(w * 0.45, h * 0.34, 20, w * 0.45, h * 0.34, w * 0.38);
    irid.addColorStop(0, 'rgba(255, 130, 215, 0.38)');
    irid.addColorStop(1, 'rgba(255, 100, 120, 0)');
    ctx.fillStyle = irid;
    ctx.fillRect(0, 0, w, h);

    // Signature crimson-magenta diagonal cheek stripe from eye to pectoral base
    ctx.strokeStyle = '#b81458';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(w * 0.82, h * 0.4);
    ctx.lineTo(w * 0.67, h * 0.66);
    ctx.stroke();

    ctx.strokeStyle = '#ff96d2';
    ctx.lineWidth = 4;
    ctx.stroke();

    paintAnatomicalDetails(ctx, w, h, 'rgba(255, 232, 205, 0.28)', 'rgba(130, 20, 54, 0.4)');
  } else {
    // Reef Manta Ray (Mobula alfredi / birostris): rich slate-indigo velvet dorsal + pale pearl ventral
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#0e1b2a');
    grad.addColorStop(0.32, '#1a2e44');
    grad.addColorStop(0.52, '#2d4b68');
    grad.addColorStop(0.62, '#a8c2d6');
    grad.addColorStop(1, '#dce8f0');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Distinctive pale icy-blue V-shaped shoulder markings on dorsal back
    ctx.fillStyle = 'rgba(176, 214, 236, 0.38)';
    ctx.beginPath();
    ctx.ellipse(w * 0.64, h * 0.24, w * 0.16, h * 0.08, -0.22, 0, Math.PI * 2);
    ctx.fill();

    // Subtle organic skin mottling across wings & back
    let seed = 4421;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 160; i++) {
      const x = rnd() * w;
      const y = rnd() * h * 0.55;
      const r = 8 + rnd() * 28;
      ctx.fillStyle =
        rnd() > 0.5 ? 'rgba(110, 160, 196, 0.08)' : 'rgba(8, 16, 26, 0.12)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return finalizeTexture(c, true, anisotropy);
}

/**
 * 512x512 RGBA Translucent Bony Fin-Ray Textures for every species.
 * UV convention for our custom curved fin geometries:
 *   u = 0 (fin root attached to body) -> u = 1 (outer delicate fin tip/margin)
 *   v = 0..1 across the span of the fin
 */
function createFishFinTexture(
  species: FishSpeciesId,
  anisotropy: number
): THREE.CanvasTexture {
  const size = 512;
  const [c, ctx] = makeCanvas(size, size);
  ctx.clearRect(0, 0, size, size);

  const palettes: Record<
    FishSpeciesId,
    {
      base: string;
      mid: string;
      tip: string;
      rayColor: string;
      borderColor?: string;
      borderWidth?: number;
      outerAlpha: number;
    }
  > = {
    clownfish: {
      base: 'rgba(245, 108, 28, 0.96)',
      mid: 'rgba(255, 128, 36, 0.88)',
      tip: 'rgba(255, 138, 48, 0.78)',
      rayColor: 'rgba(255, 224, 175, 0.32)',
      borderColor: 'rgba(16, 14, 14, 0.95)',
      borderWidth: 38,
      outerAlpha: 0.9,
    },
    'blue-tang': {
      base: 'rgba(20, 82, 212, 0.94)',
      mid: 'rgba(32, 114, 245, 0.82)',
      tip: 'rgba(72, 162, 255, 0.65)',
      rayColor: 'rgba(175, 228, 255, 0.34)',
      borderColor: 'rgba(12, 16, 28, 0.82)',
      borderWidth: 22,
      outerAlpha: 0.78,
    },
    'yellow-tang': {
      base: 'rgba(248, 206, 28, 0.92)',
      mid: 'rgba(255, 232, 72, 0.78)',
      tip: 'rgba(255, 248, 152, 0.56)',
      rayColor: 'rgba(255, 255, 225, 0.42)',
      outerAlpha: 0.65,
    },
    'moorish-idol': {
      base: 'rgba(246, 242, 232, 0.94)',
      mid: 'rgba(252, 248, 238, 0.88)',
      tip: 'rgba(255, 253, 246, 0.72)',
      rayColor: 'rgba(180, 172, 156, 0.3)',
      outerAlpha: 0.82,
    },
    'emperor-angel': {
      base: 'rgba(22, 68, 196, 0.95)',
      mid: 'rgba(34, 108, 232, 0.88)',
      tip: 'rgba(248, 205, 58, 0.82)',
      rayColor: 'rgba(145, 225, 255, 0.38)',
      borderColor: 'rgba(92, 220, 255, 0.92)',
      borderWidth: 26,
      outerAlpha: 0.88,
    },
    copperband: {
      base: 'rgba(246, 234, 212, 0.86)',
      mid: 'rgba(242, 164, 62, 0.74)',
      tip: 'rgba(255, 246, 226, 0.48)',
      rayColor: 'rgba(255, 240, 205, 0.44)',
      borderColor: 'rgba(220, 128, 36, 0.72)',
      borderWidth: 16,
      outerAlpha: 0.62,
    },
    anthias: {
      base: 'rgba(245, 86, 114, 0.9)',
      mid: 'rgba(255, 124, 148, 0.74)',
      tip: 'rgba(255, 168, 212, 0.5)',
      rayColor: 'rgba(255, 232, 220, 0.4)',
      borderColor: 'rgba(232, 58, 138, 0.78)',
      borderWidth: 18,
      outerAlpha: 0.68,
    },
    manta: {
      base: 'rgba(28, 48, 70, 0.98)',
      mid: 'rgba(34, 58, 84, 0.96)',
      tip: 'rgba(54, 86, 116, 0.92)',
      rayColor: 'rgba(150, 195, 220, 0.14)',
      outerAlpha: 0.95,
    },
  };

  const p = palettes[species];
  const g = ctx.createLinearGradient(0, 0, size, 0);
  g.addColorStop(0, p.base);
  g.addColorStop(0.55, p.mid);
  g.addColorStop(1, p.tip);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // Fine biological bony fin rays radiating along u (0 -> 1)
  const rayCount = 34;
  for (let i = 0; i < rayCount; i++) {
    const y = ((i + 0.5) / rayCount) * size;
    const rg = ctx.createLinearGradient(0, y, size, y);
    rg.addColorStop(0, p.rayColor);
    rg.addColorStop(0.75, p.rayColor);
    rg.addColorStop(1, 'rgba(255,255,255,0)');

    ctx.strokeStyle = rg;
    ctx.lineWidth = i % 2 === 0 ? 3.2 : 1.8;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.quadraticCurveTo(size * 0.5, y + Math.sin(i * 0.4) * 5, size, y);
    ctx.stroke();

    // Dark inter-ray delicate shadow crease
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.12)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, y + 4);
    ctx.lineTo(size * 0.92, y + 4);
    ctx.stroke();
  }

  // Species-specific margin trim along outer fin edge (u ~ 1)
  if (p.borderColor && p.borderWidth) {
    const bg = ctx.createLinearGradient(size - p.borderWidth - 12, 0, size, 0);
    bg.addColorStop(0, 'rgba(0,0,0,0)');
    bg.addColorStop(0.35, p.borderColor);
    bg.addColorStop(1, p.borderColor);
    ctx.fillStyle = bg;
    ctx.fillRect(size - p.borderWidth - 12, 0, p.borderWidth + 12, size);

    // Clownfish also has a hairline translucent white outer edge outside the black margin
    if (species === 'clownfish') {
      ctx.fillStyle = 'rgba(255, 250, 242, 0.72)';
      ctx.fillRect(size - 9, 0, 9, size);
    }
  }

  return finalizeTexture(c, true, anisotropy);
}

export function createAquariumTextures(anisotropy: number): AquariumTextures {
  const { sandMap, sandBump } = createSandTextures(anisotropy);
  const { rockMap, rockBump } = createLiveRockTextures(anisotropy);
  const { brainMap, brainBump } = createBrainCoralTextures(anisotropy);
  const softParticle = createSoftParticleTexture(anisotropy);
  const fishScaleBump = createFishScaleBumpMap(anisotropy);
  const fishEyeIrisGold = createFishEyeIrisTexture('#f2c041', '#fff2b0', anisotropy);
  const fishEyeIrisSilver = createFishEyeIrisTexture('#a8bcc8', '#f0f7fa', anisotropy);
  const fishEyeIrisBlue = createFishEyeIrisTexture('#3698e6', '#a8e4ff', anisotropy);

  const allSpecies: FishSpeciesId[] = [
    'clownfish',
    'blue-tang',
    'yellow-tang',
    'moorish-idol',
    'emperor-angel',
    'copperband',
    'anthias',
    'manta',
  ];

  const fishMaps = {} as Record<FishSpeciesId, THREE.CanvasTexture>;
  const fishFinMaps = {} as Record<FishSpeciesId, THREE.CanvasTexture>;

  for (const sp of allSpecies) {
    fishMaps[sp] = createFishSkinTexture(sp, anisotropy);
    fishFinMaps[sp] = createFishFinTexture(sp, anisotropy);
  }

  return {
    sandMap,
    sandBump,
    rockMap,
    rockBump,
    brainMap,
    brainBump,
    softParticle,
    fishMaps,
    fishFinMaps,
    fishScaleBump,
    fishEyeIrisGold,
    fishEyeIrisSilver,
    fishEyeIrisBlue,
    dispose: () => {
      sandMap.dispose();
      sandBump.dispose();
      rockMap.dispose();
      rockBump.dispose();
      brainMap.dispose();
      brainBump.dispose();
      softParticle.dispose();
      fishScaleBump.dispose();
      fishEyeIrisGold.dispose();
      fishEyeIrisSilver.dispose();
      fishEyeIrisBlue.dispose();
      Object.values(fishMaps).forEach((t) => t.dispose());
      Object.values(fishFinMaps).forEach((t) => t.dispose());
    },
  };
}
