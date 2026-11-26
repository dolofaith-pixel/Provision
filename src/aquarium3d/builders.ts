import * as THREE from 'three';
import { CoralTypeId, FishSpeciesId } from '../types';
import { AquariumTextures } from './textures';
import {
  applyCausticsToMaterial,
  applyFishSwimAndCaustics,
  FishSwimUniforms,
  SharedCausticUniforms,
} from './shaders';

/**
 * Deterministic sandbed height function so rocks, corals, and aquatic plants
 * sit flush on the aragonite floor with zero floating.
 */
export function getSandFloorHeight(x: number, z: number): number {
  const base = -2.45;
  const ridge =
    Math.sin(x * 0.42 + 0.5) * 0.24 +
    Math.cos(z * 0.55 - 0.4) * 0.16 +
    Math.sin((x + z) * 0.7) * 0.08;
  // Slightly higher reef shelf toward the back of the tank
  const backSlope = Math.max(0, -z - 0.5) * 0.16;
  return base + ridge + backSlope;
}

export interface FishRig {
  root: THREE.Group;
  tailPivot: THREE.Group;
  pecLeft: THREE.Group;
  pecRight: THREE.Group;
  swimUniforms: FishSwimUniforms;
  species: FishSpeciesId;
  hitRadius: number;
}

interface SpeciesProfile {
  len: number;
  h: number;
  w: number;
  iridescence: number;
  roughness: number;
  eyePos: [number, number, number]; // normalized fractions [uFromCenter, yFracOfH, zFracOfW]
  eyeRadiusFrac: number;
  irisStyle: 'gold' | 'silver' | 'blue';
  /** Returns [dorsalTopFrac, ventralBotFrac, halfWidthFrac] at u in [0=tailBase .. 1=snoutTip] */
  silhouette: (u: number) => [number, number, number];
}

const SPECIES_PROFILES: Record<Exclude<FishSpeciesId, 'manta'>, SpeciesProfile> = {
  clownfish: {
    len: 0.78,
    h: 0.4,
    w: 0.22,
    iridescence: 0.16,
    roughness: 0.24,
    eyePos: [0.31, 0.12, 0.76],
    eyeRadiusFrac: 0.135,
    irisStyle: 'gold',
    silhouette: (u) => {
      const arch = Math.sin(Math.pow(u, 0.74) * Math.PI);
      const peduncle = (1 - u) * 0.17 * Math.pow(u, 0.35);
      const top = Math.max(0.015, (arch * 0.52 + peduncle) * (1 + 0.06 * Math.sin(u * Math.PI)));
      const bot = Math.max(0.015, arch * 0.48 + peduncle * 0.9);
      const wid = Math.max(0.012, Math.pow(arch, 0.78) * 0.52 + peduncle * 0.25);
      return [top, bot, wid];
    },
  },
  'blue-tang': {
    len: 0.98,
    h: 0.54,
    w: 0.2,
    iridescence: 0.48,
    roughness: 0.2,
    eyePos: [0.32, 0.15, 0.74],
    eyeRadiusFrac: 0.108,
    irisStyle: 'gold',
    silhouette: (u) => {
      const env = Math.sin(Math.pow(u, 0.68) * Math.PI);
      const brow = Math.exp(-Math.pow((u - 0.76) * 5.2, 2)) * 0.12;
      const peduncle = (1 - u) * 0.12 * Math.sin(u * Math.PI);
      const top = Math.max(0.012, env * 0.55 + brow + peduncle);
      const bot = Math.max(0.012, env * 0.48 + peduncle * 0.85);
      const wid = Math.max(0.01, Math.pow(env, 0.86) * 0.5);
      return [top, bot, wid];
    },
  },
  'yellow-tang': {
    len: 0.9,
    h: 0.64,
    w: 0.16,
    iridescence: 0.28,
    roughness: 0.22,
    eyePos: [0.27, 0.14, 0.76],
    eyeRadiusFrac: 0.095,
    irisStyle: 'silver',
    silhouette: (u) => {
      // High discoid reef body + unmistakable protruding snout beak at u > 0.78
      const bodyU = Math.min(1, u / 0.84);
      const disc = u < 0.84 ? Math.sin(Math.pow(bodyU, 0.66) * Math.PI) : 0;
      const snout = u > 0.72 ? Math.sin(((u - 0.72) / 0.28) * Math.PI) * 0.16 * (1 - (u - 0.72) * 1.4) : 0;
      const beakBridge = Math.exp(-Math.pow((u - 0.82) * 8, 2)) * 0.16;
      const peduncle = (1 - u) * 0.1 * Math.sin(u * Math.PI);
      const top = Math.max(0.012, disc * 0.56 + beakBridge * 0.85 + Math.max(0, snout) + peduncle);
      const bot = Math.max(0.012, disc * 0.52 + beakBridge * 0.85 + Math.max(0, snout) + peduncle);
      const wid = Math.max(0.01, Math.pow(Math.max(disc, beakBridge * 1.6), 0.9) * 0.5);
      return [top, bot, wid];
    },
  },
  'moorish-idol': {
    len: 0.92,
    h: 0.74,
    w: 0.16,
    iridescence: 0.24,
    roughness: 0.23,
    eyePos: [0.23, 0.15, 0.74],
    eyeRadiusFrac: 0.09,
    irisStyle: 'silver',
    silhouette: (u) => {
      // Steep tall diamond body + dramatic elongated tubular Moorish Idol beak at u > 0.76
      const bodyU = Math.min(1, u / 0.8);
      const disc = u < 0.8 ? Math.sin(Math.pow(bodyU, 0.6) * Math.PI) : 0;
      const forehead = Math.exp(-Math.pow((u - 0.62) * 5.0, 2)) * 0.15;
      const snoutEnv = u > 0.7 ? Math.pow(Math.max(0, 1 - (u - 0.7) / 0.3), 0.65) * 0.145 : 0;
      const peduncle = (1 - u) * 0.09 * Math.sin(u * Math.PI);
      const top = Math.max(0.012, Math.max(disc * 0.58 + forehead, snoutEnv) + peduncle);
      const bot = Math.max(0.012, Math.max(disc * 0.54, snoutEnv * 0.85) + peduncle);
      const wid = Math.max(0.01, Math.max(Math.pow(disc, 0.9) * 0.5, snoutEnv * 0.95));
      return [top, bot, wid];
    },
  },
  'emperor-angel': {
    len: 1.06,
    h: 0.68,
    w: 0.22,
    iridescence: 0.52,
    roughness: 0.19,
    eyePos: [0.33, 0.12, 0.75],
    eyeRadiusFrac: 0.092,
    irisStyle: 'blue',
    silhouette: (u) => {
      // Regal broad high-backed oval-rhomboid angelfish body
      const env = Math.sin(Math.pow(u, 0.64) * Math.PI);
      const crown = Math.exp(-Math.pow((u - 0.58) * 3.8, 2)) * 0.09;
      const peduncle = (1 - u) * 0.15 * Math.pow(u, 0.32);
      const top = Math.max(0.015, env * 0.54 + crown + peduncle);
      const bot = Math.max(0.015, env * 0.51 + peduncle);
      const wid = Math.max(0.012, Math.pow(env, 0.84) * 0.52 + peduncle * 0.22);
      return [top, bot, wid];
    },
  },
  copperband: {
    len: 0.96,
    h: 0.68,
    w: 0.145,
    iridescence: 0.36,
    roughness: 0.21,
    eyePos: [0.22, 0.11, 0.76],
    eyeRadiusFrac: 0.092,
    irisStyle: 'gold',
    silhouette: (u) => {
      // Tall butterflyfish disc + signature long slender forceps beak (u = 0.75..1.0)
      const bodyU = Math.min(1, u / 0.76);
      const disc = u < 0.76 ? Math.sin(Math.pow(bodyU, 0.64) * Math.PI) : 0;
      const beak =
        u > 0.66
          ? Math.pow(Math.max(0, 1 - (u - 0.66) / 0.34), 0.72) * 0.105
          : 0;
      const peduncle = (1 - u) * 0.085 * Math.sin(u * Math.PI);
      const top = Math.max(0.01, Math.max(disc * 0.58, beak) + peduncle);
      const bot = Math.max(0.01, Math.max(disc * 0.54, beak * 0.92) + peduncle);
      const wid = Math.max(0.008, Math.max(Math.pow(disc, 0.92) * 0.5, beak * 0.85));
      return [top, bot, wid];
    },
  },
  anthias: {
    len: 0.58,
    h: 0.26,
    w: 0.145,
    iridescence: 0.56,
    roughness: 0.18,
    eyePos: [0.33, 0.13, 0.78],
    eyeRadiusFrac: 0.155,
    irisStyle: 'gold',
    silhouette: (u) => {
      // Sleek fusiform hydrodynamic reef swimmer
      const env = Math.sin(Math.pow(u, 0.76) * Math.PI);
      const peduncle = (1 - u) * 0.14 * Math.sin(u * Math.PI);
      const top = Math.max(0.012, env * 0.5 + peduncle);
      const bot = Math.max(0.012, env * 0.47 + peduncle);
      const wid = Math.max(0.01, Math.pow(env, 0.8) * 0.52);
      return [top, bot, wid];
    },
  },
};

/**
 * Builds a high-resolution sculpted 3D anatomical fish body (44x26 grid) aligned along +X
 * (tail peduncle at -len/2, snout tip at +len/2) with anatomical keel shaping and clean UVs:
 * u=0 tail -> u=1 snout, v=0 belly -> v=1 dorsal back.
 */
function createSculptedFishBodyGeometry(profile: SpeciesProfile): THREE.BufferGeometry {
  const segU = 44;
  const segV = 26;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iu = 0; iu <= segU; iu++) {
    const u = iu / segU;
    const x = (u - 0.5) * profile.len;
    const [topF, botF, widF] = profile.silhouette(u);
    const topY = topF * profile.h;
    const botY = botF * profile.h;
    const halfW = widF * profile.w;

    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      const theta = v * Math.PI * 2;
      const cosT = Math.cos(theta); // +1 top dorsal, -1 bottom ventral
      const sinT = Math.sin(theta); // +1 left flank, -1 right flank

      // Anatomical fish cross-section: fuller upper-mid flank, subtly pinched dorsal & ventral keels
      const y = cosT >= 0 ? cosT * topY : cosT * botY;
      const keelPinch = 0.74 + 0.26 * Math.abs(sinT);
      const upperFullness = 1 + 0.12 * Math.max(0, cosT) * (1 - Math.abs(cosT));
      const z = sinT * halfW * keelPinch * upperFullness;

      positions.push(x, y, z);
      // vMapped: 0 = belly (-1 cosT), 1 = dorsal (+1 cosT)
      // Note: CanvasTexture flipY=true maps canvas top (y=0) to v=1 (dorsal) and canvas bottom to v=0 (belly)
      const vMapped = 0.5 + 0.5 * cosT;
      uvs.push(u, vMapped);
    }
  }

  for (let iu = 0; iu < segU; iu++) {
    for (let iv = 0; iv < segV; iv++) {
      const a = iu * (segV + 1) + iv;
      const b = (iu + 1) * (segV + 1) + iv;
      const c = (iu + 1) * (segV + 1) + (iv + 1);
      const d = iu * (segV + 1) + (iv + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a smooth curved subdivided 3D fin lofted between a body-root curve and an outer-margin curve.
 * Maps u = 0 (fin root) -> u = 1 (outer delicate tip) and v = 0..1 along span so the 512x512 bony
 * fin-ray textures and outer color borders follow the exact biological fin rays!
 */
function createRayedFinGeometry(
  rootPoints: [number, number, number][],
  tipPoints: [number, number, number][],
  spanSegs = 22,
  raySegs = 8,
  archZ = 0
): THREE.BufferGeometry {
  const rootCurve = new THREE.CatmullRomCurve3(
    rootPoints.map(([x, y, z]) => new THREE.Vector3(x, y, z))
  );
  const tipCurve = new THREE.CatmullRomCurve3(
    tipPoints.map(([x, y, z]) => new THREE.Vector3(x, y, z))
  );

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= spanSegs; iv++) {
    const v = iv / spanSegs;
    const pRoot = rootCurve.getPoint(v);
    const pTip = tipCurve.getPoint(v);

    for (let iu = 0; iu <= raySegs; iu++) {
      const u = iu / raySegs;
      const x = THREE.MathUtils.lerp(pRoot.x, pTip.x, u);
      const y = THREE.MathUtils.lerp(pRoot.y, pTip.y, u);
      const z =
        THREE.MathUtils.lerp(pRoot.z, pTip.z, u) +
        Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * archZ;

      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  for (let iv = 0; iv < spanSegs; iv++) {
    for (let iu = 0; iu < raySegs; iu++) {
      const a = iv * (raySegs + 1) + iu;
      const b = (iv + 1) * (raySegs + 1) + iu;
      const c = (iv + 1) * (raySegs + 1) + (iu + 1);
      const d = iv * (raySegs + 1) + (iu + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a high-resolution parametric 3D Reef Manta Ray hydrofoil mesh (40x32 vertices)
 * with graceful swept diamond wings, real airfoil thickness, curled cephalic feeding lobes,
 * dorsal crest, recessed side eyes, and long tapering whip tail.
 */
function createMantaRayModel(
  textures: AquariumTextures,
  sharedCaustics: SharedCausticUniforms
): FishRig {
  const root = new THREE.Group();
  const tailPivot = new THREE.Group();
  const pecLeft = new THREE.Group();
  const pecRight = new THREE.Group();

  const swimUniforms: FishSwimUniforms = {
    uSwimPhase: { value: 0 },
    uSwimAmp: { value: 1.0 },
    uBodyLen: { value: 1.8 },
    uIsManta: { value: 1.0 },
  };

  const skinMat = new THREE.MeshPhysicalMaterial({
    map: textures.fishMaps.manta,
    roughness: 0.34,
    metalness: 0.04,
    clearcoat: 0.65,
    clearcoatRoughness: 0.22,
    iridescence: 0.14,
    iridescenceIOR: 1.33,
  });
  applyFishSwimAndCaustics(skinMat, sharedCaustics, swimUniforms);

  // Build unified smooth sculpted 3D diamond-wing hydrofoil body (top & bottom surfaces)
  const segSpan = 42; // z: -1..+1 wingtip to wingtip
  const segChord = 20; // x: trailing edge to leading edge
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const wingSpanHalf = 1.48;

  for (let side = 0; side < 2; side++) {
    const isTop = side === 0;
    const baseVertexOffset = positions.length / 3;

    for (let is = 0; is <= segSpan; is++) {
      const s = (is / segSpan) * 2 - 1; // -1..+1
      const absS = Math.abs(s);
      const z = s * wingSpanHalf;

      // Graceful swept oceanic manta planform: wide leading edge curving smoothly to pointed tips
      const leadX = 0.72 * (1 - Math.pow(absS, 1.35)) - absS * 0.24;
      const trailX = -0.68 * Math.pow(1 - absS, 0.85) - absS * 0.36;
      const chordLen = Math.max(0.025, leadX - trailX);

      // Central fuselage thickness smoothly tapering into thin hydrodynamic wing blades
      const bodyBulge = Math.exp(-Math.pow(absS * 3.1, 2)) * 0.165;
      const wingThick = (1 - Math.pow(absS, 0.85)) * 0.055;
      const maxThick = bodyBulge + wingThick;

      // Subtle natural arched dihedral across wing
      const archY = Math.sin(absS * Math.PI) * 0.045;

      for (let ic = 0; ic <= segChord; ic++) {
        const c = ic / segChord; // 0 = trailing edge, 1 = leading edge
        const x = THREE.MathUtils.lerp(trailX, leadX, c);
        // NACA-style airfoil profile: fuller forward (~c=0.68), razor-smooth trailing edge
        const foil = Math.sin(Math.pow(c, 0.65) * Math.PI);
        const y = archY + (isTop ? 1 : -1) * foil * maxThick * (isTop ? 1.05 : 0.72);

        positions.push(x, y, z);
        // UV: u along chord (0 tail -> 1 nose), v = 0.55..1.0 dorsal top, 0.0..0.45 pale ventral belly
        const uTex = THREE.MathUtils.clamp((x + 0.9) / 1.7, 0, 1);
        const vTex = isTop
          ? 0.54 + (1 - absS) * 0.44
          : 0.44 - (1 - absS) * 0.42;
        uvs.push(uTex, vTex);
      }
    }

    for (let is = 0; is < segSpan; is++) {
      for (let ic = 0; ic < segChord; ic++) {
        const a = baseVertexOffset + is * (segChord + 1) + ic;
        const b = baseVertexOffset + (is + 1) * (segChord + 1) + ic;
        const c = baseVertexOffset + (is + 1) * (segChord + 1) + (ic + 1);
        const d = baseVertexOffset + is * (segChord + 1) + (ic + 1);
        if (isTop) {
          indices.push(a, d, b);
          indices.push(b, d, c);
        } else {
          indices.push(a, b, d);
          indices.push(b, c, d);
        }
      }
    }
  }

  const hydrofoilGeo = new THREE.BufferGeometry();
  hydrofoilGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  hydrofoilGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  hydrofoilGeo.setIndex(indices);
  hydrofoilGeo.computeVertexNormals();

  const bodyMesh = new THREE.Mesh(hydrofoilGeo, skinMat);
  bodyMesh.castShadow = true;
  root.add(bodyMesh);

  // Curled cephalic feeding horn lobes flanking front mouth
  [-1, 1].forEach((s) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.58, -0.01, s * 0.24),
      new THREE.Vector3(0.84, -0.02, s * 0.21),
      new THREE.Vector3(0.98, -0.04, s * 0.14),
    ]);
    const hornGeo = new THREE.TubeGeometry(curve, 12, 0.042, 8, false);
    const horn = new THREE.Mesh(hornGeo, skinMat);
    root.add(horn);
  });

  // Small triangular dorsal ridge near tail base
  const dorsalGeo = createRayedFinGeometry(
    [
      [-0.44, 0.06, 0],
      [-0.54, 0.04, 0],
      [-0.64, 0.02, 0],
    ],
    [
      [-0.5, 0.14, 0],
      [-0.6, 0.16, 0],
      [-0.66, 0.08, 0],
    ],
    8,
    4
  );
  root.add(new THREE.Mesh(dorsalGeo, skinMat));

  // Long graceful tapering whip tail built directly in root space (seamless shader continuity)
  const tailGeo = new THREE.ConeGeometry(0.032, 1.48, 8, 12);
  tailGeo.rotateZ(Math.PI / 2);
  tailGeo.translate(-1.32, 0.01, 0);
  const tailMesh = new THREE.Mesh(tailGeo, skinMat);
  root.add(tailMesh);
  root.add(tailPivot);

  return {
    root,
    tailPivot,
    pecLeft,
    pecRight,
    swimUniforms,
    species: 'manta',
    hitRadius: 1.15,
  };
}

/**
 * Builds a photorealistic high-resolution 9-to-11-part composite 3D saltwater fish
 * with species-specific sculpted anatomy, cycloid scale bump relief, glossy iris eyes,
 * curved bony-ray translucent fins, organic S-curve spine swimming shader, and live caustics.
 */
export function createFishModel(
  species: FishSpeciesId,
  textures: AquariumTextures,
  sharedCaustics: SharedCausticUniforms
): FishRig {
  if (species === 'manta') {
    return createMantaRayModel(textures, sharedCaustics);
  }

  const profile = SPECIES_PROFILES[species];
  const root = new THREE.Group();
  const tailPivot = new THREE.Group();
  const pecLeft = new THREE.Group();
  const pecRight = new THREE.Group();

  const swimUniforms: FishSwimUniforms = {
    uSwimPhase: { value: 0 },
    uSwimAmp: { value: 1.0 },
    uBodyLen: { value: profile.len },
    uIsManta: { value: 0.0 },
  };

  // Glossy wet iridescent scales material with cycloid scale bump relief & live caustics
  const skinMat = new THREE.MeshPhysicalMaterial({
    map: textures.fishMaps[species],
    bumpMap: textures.fishScaleBump,
    bumpScale: 0.012,
    roughness: profile.roughness,
    metalness: 0.08,
    clearcoat: 0.95,
    clearcoatRoughness: 0.12,
    iridescence: profile.iridescence,
    iridescenceIOR: 1.36,
    iridescenceThicknessRange: [140, 420],
  });
  applyFishSwimAndCaustics(skinMat, sharedCaustics, swimUniforms);

  // Translucent bony-ray membrane fin material (distinct silky roughness delta >= 0.26)
  const finMat = new THREE.MeshPhysicalMaterial({
    map: textures.fishFinMaps[species],
    roughness: 0.52,
    metalness: 0.02,
    clearcoat: 0.35,
    clearcoatRoughness: 0.28,
    transparent: true,
    opacity: 0.96,
    alphaTest: 0.04,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  applyFishSwimAndCaustics(finMat, sharedCaustics, swimUniforms);

  // Special caudal tail material for species with distinct tail color (Blue Tang bright yellow tail,
  // Emperor Angelfish golden-orange tail, Moorish Idol jet-black crescent tail)
  let tailMat = finMat;
  if (species === 'blue-tang') {
    tailMat = new THREE.MeshPhysicalMaterial({
      map: textures.fishFinMaps['yellow-tang'],
      color: 0xffdf30,
      roughness: 0.46,
      clearcoat: 0.4,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    applyFishSwimAndCaustics(tailMat, sharedCaustics, swimUniforms);
  } else if (species === 'emperor-angel') {
    tailMat = new THREE.MeshPhysicalMaterial({
      map: textures.fishFinMaps['yellow-tang'],
      color: 0xffb824,
      roughness: 0.46,
      clearcoat: 0.4,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    applyFishSwimAndCaustics(tailMat, sharedCaustics, swimUniforms);
  } else if (species === 'moorish-idol') {
    tailMat = new THREE.MeshPhysicalMaterial({
      color: 0x12141b,
      roughness: 0.52,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    applyFishSwimAndCaustics(tailMat, sharedCaustics, swimUniforms);
  }

  // 1. High-Res Sculpted 3D Anatomical Body
  const bodyGeo = createSculptedFishBodyGeometry(profile);
  const bodyMesh = new THREE.Mesh(bodyGeo, skinMat);
  bodyMesh.castShadow = true;
  root.add(bodyMesh);

  const L = profile.len;
  const H = profile.h;
  const W = profile.w;

  // 2. Species-Accurate Sculpted Caudal (Tail) Fin built directly in fish root space
  // Root is embedded cleanly inside the caudal peduncle (-L * 0.43) and shares exact vertex-shader X
  // with the body mesh so the tail flows as one continuous living spine and NEVER detaches!
  const tailBaseX = -L * 0.43;
  let caudalGeo: THREE.BufferGeometry;
  if (species === 'clownfish' || species === 'emperor-angel') {
    // Rounded lush fan tail
    caudalGeo = createRayedFinGeometry(
      [
        [tailBaseX + L * 0.02, H * 0.145, 0],
        [tailBaseX, 0, 0],
        [tailBaseX + L * 0.02, -H * 0.145, 0],
      ],
      [
        [tailBaseX - L * 0.28, H * 0.35, 0],
        [tailBaseX - L * 0.37, 0, 0],
        [tailBaseX - L * 0.28, -H * 0.35, 0],
      ],
      20,
      14
    );
  } else if (species === 'anthias') {
    // Sweeping deeply forked lyretail
    caudalGeo = createRayedFinGeometry(
      [
        [tailBaseX + L * 0.02, H * 0.125, 0],
        [tailBaseX, 0, 0],
        [tailBaseX + L * 0.02, -H * 0.125, 0],
      ],
      [
        [tailBaseX - L * 0.48, H * 0.43, 0],
        [tailBaseX - L * 0.2, 0, 0],
        [tailBaseX - L * 0.48, -H * 0.43, 0],
      ],
      22,
      14
    );
  } else {
    // Classic lunate / crescent reef surgeonfish & butterflyfish tail
    caudalGeo = createRayedFinGeometry(
      [
        [tailBaseX + L * 0.02, H * 0.135, 0],
        [tailBaseX, 0, 0],
        [tailBaseX + L * 0.02, -H * 0.135, 0],
      ],
      [
        [tailBaseX - L * 0.35, H * 0.37, 0],
        [tailBaseX - L * 0.25, 0, 0],
        [tailBaseX - L * 0.35, -H * 0.37, 0],
      ],
      20,
      14
    );
  }
  const tailMesh = new THREE.Mesh(caudalGeo, tailMat);
  root.add(tailMesh);
  root.add(tailPivot);

  // 3. Species-Accurate Sweeping Dorsal Fin
  let dorsalGeo: THREE.BufferGeometry;
  if (species === 'moorish-idol') {
    // Iconic dramatic trailing white pennant streamer filament!
    dorsalGeo = createRayedFinGeometry(
      [
        [L * 0.15, H * 0.38, 0],
        [-L * 0.06, H * 0.42, 0],
        [-L * 0.28, H * 0.3, 0],
        [-L * 0.42, H * 0.12, 0],
      ],
      [
        [-L * 0.92, H * 1.18, 0],
        [-L * 0.62, H * 0.88, 0],
        [-L * 0.46, H * 0.54, 0],
        [-L * 0.5, H * 0.22, 0],
      ],
      26,
      8
    );
  } else if (species === 'yellow-tang' || species === 'copperband') {
    // Tall graceful sail-like dorsal fin
    dorsalGeo = createRayedFinGeometry(
      [
        [L * 0.16, H * 0.36, 0],
        [-L * 0.05, H * 0.46, 0],
        [-L * 0.28, H * 0.34, 0],
        [-L * 0.42, H * 0.12, 0],
      ],
      [
        [L * 0.04, H * 0.72, 0],
        [-L * 0.18, H * 0.78, 0],
        [-L * 0.42, H * 0.62, 0],
        [-L * 0.46, H * 0.22, 0],
      ],
      22,
      7
    );
  } else if (species === 'clownfish') {
    // Authentic dual-lobed rounded clownfish dorsal fin!
    dorsalGeo = createRayedFinGeometry(
      [
        [L * 0.22, H * 0.36, 0],
        [L * 0.04, H * 0.44, 0],
        [-L * 0.14, H * 0.4, 0],
        [-L * 0.36, H * 0.18, 0],
      ],
      [
        [L * 0.14, H * 0.68, 0],
        [-L * 0.02, H * 0.56, 0],
        [-L * 0.2, H * 0.68, 0],
        [-L * 0.42, H * 0.32, 0],
      ],
      22,
      7
    );
  } else {
    // Sweeping continuous reef dorsal fin (Blue Tang, Emperor Angelfish, Anthias)
    dorsalGeo = createRayedFinGeometry(
      [
        [L * 0.22, H * 0.36, 0],
        [0, H * 0.45, 0],
        [-L * 0.24, H * 0.34, 0],
        [-L * 0.42, H * 0.14, 0],
      ],
      [
        [L * 0.12, H * 0.65, 0],
        [-L * 0.14, H * 0.74, 0],
        [-L * 0.42, H * 0.62, 0],
        [-L * 0.5, H * 0.26, 0],
      ],
      22,
      7
    );
  }
  root.add(new THREE.Mesh(dorsalGeo, finMat));

  // 4. Sweeping Anal / Lower Fin
  const analGeo = createRayedFinGeometry(
    [
      [L * 0.06, -H * 0.4, 0],
      [-L * 0.14, -H * 0.38, 0],
      [-L * 0.32, -H * 0.24, 0],
      [-L * 0.42, -H * 0.12, 0],
    ],
    [
      [-L * 0.04, -H * 0.68, 0],
      [-L * 0.22, -H * 0.7, 0],
      [-L * 0.42, -H * 0.52, 0],
      [-L * 0.47, -H * 0.22, 0],
    ],
    20,
    7
  );
  root.add(new THREE.Mesh(analGeo, species === 'moorish-idol' ? tailMat : finMat));

  // 5. Pair of Delicate Pelvic (Ventral) Fins under Chest
  const pelvicGeo = createRayedFinGeometry(
    [
      [L * 0.18, -H * 0.34, 0],
      [L * 0.1, -H * 0.38, 0],
    ],
    [
      [L * 0.04, -H * 0.58, 0],
      [-L * 0.08, -H * 0.54, 0],
    ],
    8,
    5
  );
  [-1, 1].forEach((side) => {
    const pelv = new THREE.Mesh(pelvicGeo, finMat);
    pelv.position.z = side * W * 0.14;
    pelv.rotation.x = side * 0.26;
    root.add(pelv);
  });

  // 6 & 7. Articulated Left & Right Curved Pectoral Fins (translucent delicate rowing fins)
  const pecMat = new THREE.MeshPhysicalMaterial({
    map: textures.fishFinMaps[species],
    roughness: 0.48,
    transparent: true,
    opacity: 0.78,
    alphaTest: 0.04,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const pecGeo = createRayedFinGeometry(
    [
      [0, H * 0.07, 0],
      [0, 0, 0],
      [0, -H * 0.07, 0],
    ],
    [
      [-L * 0.22, H * 0.15, 0],
      [-L * 0.26, -H * 0.02, 0],
      [-L * 0.14, -H * 0.14, 0],
    ],
    12,
    6,
    0.018
  );

  const pecLMesh = new THREE.Mesh(pecGeo, pecMat);
  pecLeft.position.set(L * 0.14, -H * 0.1, W * 0.43);
  pecLeft.rotation.y = 0.42;
  pecLeft.add(pecLMesh);

  const pecRMesh = new THREE.Mesh(pecGeo, pecMat);
  pecRMesh.scale.z = -1;
  pecRight.position.set(L * 0.14, -H * 0.1, -W * 0.43);
  pecRight.rotation.y = -0.42;
  pecRight.add(pecRMesh);
  root.add(pecLeft, pecRight);

  // 8 & 9. Photorealistic Multi-Layer 3D Glossy Eyes (Textured Fibrous Iris + Clearcoat Cornea Dome)
  const irisTex =
    profile.irisStyle === 'blue'
      ? textures.fishEyeIrisBlue
      : profile.irisStyle === 'silver'
        ? textures.fishEyeIrisSilver
        : textures.fishEyeIrisGold;

  const eyeRadius = H * profile.eyeRadiusFrac;
  const eyeBallGeo = new THREE.SphereGeometry(eyeRadius, 16, 12);
  const irisDiscGeo = new THREE.CircleGeometry(eyeRadius * 0.96, 18);
  const corneaGeo = new THREE.SphereGeometry(eyeRadius * 1.06, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);

  const eyeSocketMat = new THREE.MeshStandardMaterial({
    color: 0x0b0e14,
    roughness: 0.4,
  });
  const irisMat = new THREE.MeshStandardMaterial({
    map: irisTex,
    roughness: 0.18,
    metalness: 0.15,
  });
  const corneaMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.03,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });

  const [exF, eyF, ezF] = profile.eyePos;
  const eyeX = L * exF;
  const eyeY = H * eyF;
  const eyeZ = W * 0.5 * ezF;

  [-1, 1].forEach((side) => {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(eyeX, eyeY, side * eyeZ);

    const socket = new THREE.Mesh(eyeBallGeo, eyeSocketMat);
    socket.scale.set(1, 1, 0.68);
    eyeGroup.add(socket);

    const iris = new THREE.Mesh(irisDiscGeo, irisMat);
    iris.position.set(eyeRadius * 0.08, 0, side * eyeRadius * 0.72);
    iris.rotation.y = side > 0 ? 0.12 : Math.PI - 0.12;
    eyeGroup.add(iris);

    const cornea = new THREE.Mesh(corneaGeo, corneaMat);
    cornea.rotation.x = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    cornea.position.set(eyeRadius * 0.04, 0, side * eyeRadius * 0.24);
    eyeGroup.add(cornea);

    root.add(eyeGroup);
  });

  return {
    root,
    tailPivot,
    pecLeft,
    pecRight,
    swimUniforms,
    species,
    hitRadius: Math.max(L, H) * 0.65,
  };
}

/**
 * Builds sculpted porous 3D Live Reef Rock formations seated firmly into the sandbed,
 * enhanced with real-time chromatic underwater caustics.
 */
export function createLiveReefRocks(
  textures: AquariumTextures,
  sharedCaustics: SharedCausticUniforms
): THREE.Group {
  const group = new THREE.Group();
  const rockMat = new THREE.MeshStandardMaterial({
    map: textures.rockMap,
    bumpMap: textures.rockBump,
    bumpScale: 0.18,
    roughness: 0.86,
    metalness: 0.04,
  });
  applyCausticsToMaterial(rockMat, sharedCaustics, 0.82);

  const clusters: { x: number; z: number; sx: number; sy: number; sz: number; seed: number }[] = [
    // Left reef canyon mound
    { x: -4.2, z: -2.2, sx: 1.95, sy: 1.4, sz: 1.45, seed: 11 },
    { x: -3.0, z: -2.7, sx: 1.55, sy: 1.75, sz: 1.25, seed: 17 },
    { x: -5.1, z: -1.1, sx: 1.3, sy: 0.9, sz: 1.1, seed: 23 },
    // Center-left low reef shelf
    { x: -1.3, z: -2.8, sx: 1.7, sy: 1.0, sz: 1.25, seed: 31 },
    // Center-right dramatic reef outcrop
    { x: 1.5, z: -2.5, sx: 1.6, sy: 1.3, sz: 1.35, seed: 41 },
    { x: 3.3, z: -2.1, sx: 2.15, sy: 1.7, sz: 1.5, seed: 53 },
    { x: 4.9, z: -1.5, sx: 1.5, sy: 1.15, sz: 1.2, seed: 67 },
    // Foreground accent live stones
    { x: -2.2, z: -0.4, sx: 0.74, sy: 0.4, sz: 0.6, seed: 73 },
    { x: 2.3, z: -0.2, sx: 0.85, sy: 0.46, sz: 0.64, seed: 83 },
  ];

  clusters.forEach((c) => {
    const geo = new THREE.IcosahedronGeometry(1, 3);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const n =
        1 +
        0.19 * Math.sin(vx * 3.1 + c.seed) * Math.cos(vy * 2.7 - c.seed) +
        0.12 * Math.cos(vz * 4.4 + vx * 2.1);
      const yFactor = vy < 0 ? 0.56 : 1.0;
      pos.setXYZ(i, vx * c.sx * n, vy * c.sy * n * yFactor, vz * c.sz * n);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, rockMat);
    const floorY = getSandFloorHeight(c.x, c.z);
    mesh.position.set(c.x, floorY + c.sy * 0.25, c.z);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    group.add(mesh);
  });

  return group;
}

export interface CoralSceneSets {
  staghorn: THREE.Group;
  brain: THREE.Group;
  seafan: THREE.Group;
  anemone: THREE.Group;
  swayableFans: THREE.Group[];
  anemoneTentacles: { mesh: THREE.Mesh; baseRotZ: number; baseRotX: number; phase: number }[];
}

export function createCoralReefs(
  textures: AquariumTextures,
  sharedCaustics: SharedCausticUniforms
): CoralSceneSets {
  const staghorn = new THREE.Group();
  const brain = new THREE.Group();
  const seafan = new THREE.Group();
  const anemone = new THREE.Group();
  const swayableFans: THREE.Group[] = [];
  const anemoneTentacles: CoralSceneSets['anemoneTentacles'] = [];

  // 1. 3D Branching Staghorn Coral Gardens (framing left & right foreground reef flanks)
  const stagSpots = [
    { x: -4.5, z: -1.4, yOff: 0.45, color: 0xf0ece2, tip: 0xffffff, scale: 1.05 },
    { x: -3.0, z: -1.8, yOff: 0.35, color: 0xe86c48, tip: 0xffd8be, scale: 0.92 },
    { x: 3.2, z: -1.6, yOff: 0.48, color: 0xf0ece2, tip: 0xffffff, scale: 1.06 },
    { x: 4.8, z: -1.1, yOff: 0.38, color: 0xe6843c, tip: 0xffe4b8, scale: 0.94 },
  ];

  stagSpots.forEach((spot, sIdx) => {
    const cluster = new THREE.Group();
    const stemMat = new THREE.MeshStandardMaterial({
      color: spot.color,
      roughness: 0.7,
      metalness: 0.04,
    });
    applyCausticsToMaterial(stemMat, sharedCaustics, 0.55);

    const tipMat = new THREE.MeshStandardMaterial({
      color: spot.tip,
      emissive: spot.tip,
      emissiveIntensity: 0.18,
      roughness: 0.52,
    });

    const addLimb = (
      parent: THREE.Group,
      len: number,
      radBottom: number,
      radTop: number,
      depth: number,
      seed: number
    ) => {
      const geo = new THREE.CylinderGeometry(radTop, radBottom, len, 7);
      geo.translate(0, len * 0.5, 0);
      const mesh = new THREE.Mesh(geo, depth === 0 ? tipMat : stemMat);
      mesh.castShadow = true;
      parent.add(mesh);

      if (depth === 0) {
        const cap = new THREE.Mesh(new THREE.SphereGeometry(radTop * 1.15, 7, 6), tipMat);
        cap.position.y = len;
        parent.add(cap);
        return;
      }

      const childCount = depth === 2 ? 3 : 2;
      for (let i = 0; i < childCount; i++) {
        const pivot = new THREE.Group();
        pivot.position.y = len * (0.68 + i * 0.14);
        pivot.rotation.y = (i * Math.PI * 2) / childCount + seed * 0.7;
        pivot.rotation.z = 0.42 + ((seed + i) % 3) * 0.12;
        parent.add(pivot);
        addLimb(pivot, len * 0.7, radTop * 0.95, radTop * 0.62, depth - 1, seed + i * 5 + 3);
      }
    };

    for (let b = 0; b < 3; b++) {
      const rootBranch = new THREE.Group();
      rootBranch.rotation.y = b * 2.1 + sIdx;
      rootBranch.rotation.z = (b - 1) * 0.28;
      cluster.add(rootBranch);
      addLimb(rootBranch, 0.52 * spot.scale, 0.075, 0.052, 2, sIdx * 10 + b);
    }

    cluster.position.set(spot.x, getSandFloorHeight(spot.x, spot.z) + spot.yOff, spot.z);
    staghorn.add(cluster);
  });

  // 2. Sculpted 3D Brain Coral Domes with caustics
  const brainMatWarm = new THREE.MeshStandardMaterial({
    map: textures.brainMap,
    bumpMap: textures.brainBump,
    bumpScale: 0.1,
    color: 0xe0ba76,
    roughness: 0.7,
  });
  applyCausticsToMaterial(brainMatWarm, sharedCaustics, 0.75);

  const brainMatJade = new THREE.MeshStandardMaterial({
    map: textures.brainMap,
    bumpMap: textures.brainBump,
    bumpScale: 0.1,
    color: 0x7ac492,
    roughness: 0.7,
  });
  applyCausticsToMaterial(brainMatJade, sharedCaustics, 0.75);

  const brainSpots = [
    { x: -4.7, z: -0.7, r: 0.46, mat: brainMatWarm },
    { x: -3.2, z: -0.9, r: 0.52, mat: brainMatJade },
    { x: 3.1, z: -0.8, r: 0.5, mat: brainMatWarm },
    { x: 4.6, z: -0.6, r: 0.45, mat: brainMatJade },
  ];

  brainSpots.forEach((b) => {
    const geo = new THREE.SphereGeometry(b.r, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.62);
    const mesh = new THREE.Mesh(geo, b.mat);
    mesh.scale.set(1.15, 0.78, 1.05);
    mesh.position.set(b.x, getSandFloorHeight(b.x, b.z) - 0.04, b.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    brain.add(mesh);
  });

  // 3. 3D Swaying Gorgonian Sea Fans
  const fanSpots = [
    { x: -4.2, z: -1.7, yOff: 0.55, color: 0xe65a3c, scale: 1.0, rotY: 0.3 },
    { x: 3.7, z: -1.6, yOff: 0.5, color: 0xf09c38, scale: 1.05, rotY: -0.35 },
    { x: 4.9, z: -1.4, yOff: 0.55, color: 0xd94862, scale: 0.92, rotY: -0.2 },
  ];

  fanSpots.forEach((f) => {
    const fanGroup = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: f.color,
      roughness: 0.62,
      metalness: 0.05,
    });

    const ribs = 7;
    for (let i = 0; i < ribs; i++) {
      const frac = i / (ribs - 1) - 0.5;
      const height = (1.15 - Math.abs(frac) * 0.42) * f.scale;
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(frac * 0.65 * f.scale, height * 0.55, 0.06),
        new THREE.Vector3(frac * 1.15 * f.scale, height, 0)
      );
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 10, 0.024 * f.scale, 6, false),
        mat
      );
      fanGroup.add(tube);

      for (let t = 0.35; t <= 0.85; t += 0.25) {
        const pt = curve.getPoint(t);
        const twig = new THREE.Mesh(
          new THREE.CylinderGeometry(0.008 * f.scale, 0.014 * f.scale, 0.24 * f.scale, 5),
          mat
        );
        twig.position.copy(pt);
        twig.rotation.z = frac * -0.9 + (t > 0.6 ? 0.45 : -0.45);
        fanGroup.add(twig);
      }
    }

    fanGroup.position.set(f.x, getSandFloorHeight(f.x, f.z) + f.yOff, f.z);
    fanGroup.rotation.y = f.rotY;
    seafan.add(fanGroup);
    swayableFans.push(fanGroup);
  });

  // 4. 3D Glowing Swaying Sea Anemones
  const anemoneSpots = [
    { x: -3.9, z: -0.5, yOff: 0.04, body: 0xb054bd, tip: 0xffd1fb, scale: 0.95 },
    { x: -2.2, z: -0.4, yOff: 0.04, body: 0x26ad96, tip: 0xb8fff3, scale: 0.9 },
    { x: 3.6, z: -0.4, yOff: 0.04, body: 0xe06b48, tip: 0xffe4a8, scale: 0.94 },
  ];

  anemoneSpots.forEach((a, aIdx) => {
    const group = new THREE.Group();
    const baseMat = new THREE.MeshStandardMaterial({ color: a.body, roughness: 0.72 });
    const tentacleMat = new THREE.MeshPhysicalMaterial({
      color: a.body,
      emissive: a.tip,
      emissiveIntensity: 0.3,
      roughness: 0.36,
      clearcoat: 0.55,
    });
    const tipMat = new THREE.MeshStandardMaterial({
      color: a.tip,
      emissive: a.tip,
      emissiveIntensity: 0.7,
      roughness: 0.28,
    });

    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28 * a.scale, 0.34 * a.scale, 0.14 * a.scale, 12),
      baseMat
    );
    disc.position.y = 0.06;
    group.add(disc);

    const tentacleGeo = new THREE.CylinderGeometry(
      0.018 * a.scale,
      0.036 * a.scale,
      0.52 * a.scale,
      6
    );
    tentacleGeo.translate(0, 0.26 * a.scale, 0);
    const bulbGeo = new THREE.SphereGeometry(0.034 * a.scale, 7, 6);

    const count = 24;
    for (let i = 0; i < count; i++) {
      const ring = i < 9 ? 0.1 : 0.22;
      const ang = (i / (i < 9 ? 9 : count - 9)) * Math.PI * 2 + aIdx;
      const tMesh = new THREE.Mesh(tentacleGeo, tentacleMat);
      tMesh.position.set(
        Math.cos(ang) * ring * a.scale,
        0.1,
        Math.sin(ang) * ring * a.scale
      );
      const baseRotZ = -Math.cos(ang) * (ring > 0.15 ? 0.44 : 0.16);
      const baseRotX = Math.sin(ang) * (ring > 0.15 ? 0.44 : 0.16);
      tMesh.rotation.set(baseRotX, 0, baseRotZ);

      const bulb = new THREE.Mesh(bulbGeo, tipMat);
      bulb.position.y = 0.52 * a.scale;
      tMesh.add(bulb);
      group.add(tMesh);

      anemoneTentacles.push({
        mesh: tMesh,
        baseRotZ,
        baseRotX,
        phase: i * 0.45 + aIdx * 2.1,
      });
    }

    group.position.set(a.x, getSandFloorHeight(a.x, a.z) + a.yOff, a.z);
    anemone.add(group);
  });

  return { staghorn, brain, seafan, anemone, swayableFans, anemoneTentacles };
}

export interface PlantSceneSets {
  kelpGroup: THREE.Group;
  seagrassGroup: THREE.Group;
  kelpStalks: { group: THREE.Group; phase: number; height: number }[];
  seagrassBlades: { mesh: THREE.Mesh; baseRotZ: number; phase: number }[];
}

export function createAquaticPlants(): PlantSceneSets {
  const kelpGroup = new THREE.Group();
  const seagrassGroup = new THREE.Group();
  const kelpStalks: PlantSceneSets['kelpStalks'] = [];
  const seagrassBlades: PlantSceneSets['seagrassBlades'] = [];

  const kelpStalkMat = new THREE.MeshStandardMaterial({
    color: 0x227a46,
    roughness: 0.54,
  });
  const kelpLeafMat = new THREE.MeshPhysicalMaterial({
    color: 0x3eb354,
    roughness: 0.4,
    clearcoat: 0.3,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
  });

  const leafGeo = createRayedFinGeometry(
    [
      [0, 0.03, 0],
      [0, 0, 0],
      [0, -0.03, 0],
    ],
    [
      [0.34, 0.12, 0.03],
      [0.58, 0.02, 0],
      [0.3, -0.09, -0.02],
    ],
    8,
    6
  );

  const kelpPositions = [
    { x: -5.6, z: -1.4, h: 3.5 },
    { x: -4.9, z: -2.0, h: 3.9 },
    { x: -3.8, z: -2.3, h: 2.9 },
    { x: 3.9, z: -2.2, h: 3.1 },
    { x: 4.9, z: -1.8, h: 3.8 },
    { x: 5.6, z: -1.2, h: 3.3 },
  ];

  kelpPositions.forEach((kp, idx) => {
    const stalkGroup = new THREE.Group();
    const stalkGeo = new THREE.CylinderGeometry(0.022, 0.042, kp.h, 6, 8);
    stalkGeo.translate(0, kp.h * 0.5, 0);
    const stalk = new THREE.Mesh(stalkGeo, kelpStalkMat);
    stalkGroup.add(stalk);

    const leafCount = 9;
    for (let i = 1; i <= leafCount; i++) {
      const t = i / (leafCount + 0.5);
      const leaf = new THREE.Mesh(leafGeo, kelpLeafMat);
      leaf.position.y = kp.h * t;
      leaf.rotation.y = i * 1.45 + idx;
      leaf.rotation.z = 0.25;
      const sc = 0.72 + (1 - t) * 0.45;
      leaf.scale.set(sc, sc, sc);
      stalkGroup.add(leaf);
    }

    stalkGroup.position.set(kp.x, getSandFloorHeight(kp.x, kp.z) - 0.08, kp.z);
    kelpGroup.add(stalkGroup);
    kelpStalks.push({ group: stalkGroup, phase: idx * 1.15, height: kp.h });
  });

  // Ribbon Seagrass Meadows across foreground & midground sand
  const grassGeo = new THREE.PlaneGeometry(0.11, 1.0, 1, 5);
  grassGeo.translate(0, 0.5, 0);
  const gPos = grassGeo.attributes.position;
  for (let i = 0; i < gPos.count; i++) {
    const y = gPos.getY(i);
    const x = gPos.getX(i);
    gPos.setX(i, x * (1 - y * 0.82));
  }
  grassGeo.computeVertexNormals();

  const grassMat = new THREE.MeshStandardMaterial({
    color: 0x3b9662,
    roughness: 0.55,
    side: THREE.DoubleSide,
  });

  let seed = 9091;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 68; i++) {
    const x = -5.6 + (i / 67) * 11.2 + (rnd() - 0.5) * 0.35;
    const z = -2.2 + rnd() * 2.5;
    const h = 0.55 + rnd() * 0.85;
    const blade = new THREE.Mesh(grassGeo, grassMat);
    blade.scale.set(0.85 + rnd() * 0.4, h, 1);
    blade.position.set(x, getSandFloorHeight(x, z) - 0.05, z);
    blade.rotation.y = rnd() * Math.PI;
    const baseRotZ = (rnd() - 0.5) * 0.25;
    blade.rotation.z = baseRotZ;
    seagrassGroup.add(blade);
    seagrassBlades.push({ mesh: blade, baseRotZ, phase: rnd() * Math.PI * 2 });
  }

  return { kelpGroup, seagrassGroup, kelpStalks, seagrassBlades };
}

export interface EmeraldMossMound {
  group: THREE.Group;
  tufts: { mesh: THREE.Mesh; baseRotZ: number; baseRotX: number; phase: number }[];
}

/**
 * Builds a lush 3D pale limestone stone crowned with vibrant glowing emerald-green feathery
 * aquatic hairgrass & moss tufts in the tank midground so 3D fish swim both behind and in front
 * of the greenery for natural 3D depth pop.
 */
export function createEmeraldMossMound(
  textures: AquariumTextures,
  sharedCaustics: SharedCausticUniforms
): EmeraldMossMound {
  const group = new THREE.Group();
  const tufts: EmeraldMossMound['tufts'] = [];

  // Pale sculpted limestone foundation boulders
  const rockMat = new THREE.MeshStandardMaterial({
    map: textures.rockMap,
    bumpMap: textures.rockBump,
    bumpScale: 0.05,
    color: 0xd9e0cf,
    roughness: 0.88,
    metalness: 0.02,
  });
  applyCausticsToMaterial(rockMat, sharedCaustics, 0.9);

  const rockSpecs = [
    { x: 0.0, z: -1.15, sx: 1.95, sy: 0.92, sz: 1.1 },
    { x: -1.25, z: -1.3, sx: 1.15, sy: 0.65, sz: 0.85 },
    { x: 1.35, z: -1.25, sx: 1.2, sy: 0.72, sz: 0.88 },
  ];
  const baseRockGeo = new THREE.IcosahedronGeometry(1, 2);
  rockSpecs.forEach((rs, idx) => {
    const geo = baseRockGeo.clone();
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i);
      const vy = p.getY(i);
      const vz = p.getZ(i);
      const n =
        1 +
        0.16 * Math.sin(vx * 3.2 + idx) * Math.cos(vz * 2.8) +
        0.09 * Math.sin(vy * 5.0 + vx * 2.5);
      p.setXYZ(i, vx * rs.sx * n, Math.max(-0.45, vy * rs.sy * n), vz * rs.sz * n);
    }
    geo.computeVertexNormals();
    const rock = new THREE.Mesh(geo, rockMat);
    rock.position.set(rs.x, getSandFloorHeight(rs.x, rs.z) + 0.14, rs.z);
    rock.receiveShadow = true;
    group.add(rock);
  });
  baseRockGeo.dispose();

  // Soft glowing moss cushion core so the emerald mound feels dense and lush in 3D
  const mossCoreGeo = new THREE.SphereGeometry(1.0, 22, 16);
  const mcPos = mossCoreGeo.attributes.position;
  for (let i = 0; i < mcPos.count; i++) {
    const vx = mcPos.getX(i);
    const vy = mcPos.getY(i);
    const vz = mcPos.getZ(i);
    const lump = 1 + 0.14 * Math.sin(vx * 4.5) * Math.cos(vz * 4.2);
    mcPos.setXYZ(i, vx * 1.65 * lump, Math.max(-0.2, vy * 1.15 * lump), vz * 0.92 * lump);
  }
  mossCoreGeo.computeVertexNormals();
  const mossCoreMat = new THREE.MeshStandardMaterial({
    color: 0x1ea826,
    emissive: 0x0a4d12,
    emissiveIntensity: 0.28,
    roughness: 0.86,
  });
  applyCausticsToMaterial(mossCoreMat, sharedCaustics, 0.72);
  const mossCore = new THREE.Mesh(mossCoreGeo, mossCoreMat);
  mossCore.position.set(0.05, getSandFloorHeight(0.05, -1.18) + 0.56, -1.18);
  group.add(mossCore);

  // Feathery glowing emerald hairgrass tufts radiating outward across the dome
  const tuftGeo = new THREE.ConeGeometry(0.11, 0.92, 4, 4);
  tuftGeo.translate(0, 0.46, 0);
  const tPos = tuftGeo.attributes.position;
  for (let i = 0; i < tPos.count; i++) {
    const y = tPos.getY(i);
    tPos.setX(i, tPos.getX(i) + Math.pow(y, 1.8) * 0.14);
  }
  tuftGeo.computeVertexNormals();

  const tuftMats = [
    new THREE.MeshStandardMaterial({
      color: 0x32d62a,
      emissive: 0x0e5e10,
      emissiveIntensity: 0.25,
      roughness: 0.62,
      side: THREE.DoubleSide,
    }),
    new THREE.MeshStandardMaterial({
      color: 0x1eb824,
      emissive: 0x09440c,
      emissiveIntensity: 0.22,
      roughness: 0.66,
      side: THREE.DoubleSide,
    }),
    new THREE.MeshStandardMaterial({
      color: 0x5ae638,
      emissive: 0x176e14,
      emissiveIntensity: 0.28,
      roughness: 0.58,
      side: THREE.DoubleSide,
    }),
  ];

  let seed = 4321;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const floorY = getSandFloorHeight(0.05, -1.18) + 0.48;
  for (let i = 0; i < 96; i++) {
    const theta = rnd() * Math.PI * 2;
    const phi = rnd() * Math.PI * 0.46;
    const rad = 0.72 + rnd() * 0.36;
    const lx = Math.sin(phi) * Math.cos(theta) * 1.72 * rad;
    const ly = Math.cos(phi) * 1.05 * rad;
    const lz = Math.sin(phi) * Math.sin(theta) * 0.88 * rad;

    const mesh = new THREE.Mesh(tuftGeo, tuftMats[i % tuftMats.length]);
    mesh.position.set(0.05 + lx, floorY + ly * 0.82, -1.18 + lz);
    const sc = 0.68 + rnd() * 0.72;
    mesh.scale.set(sc * 0.9, sc * (0.85 + rnd() * 0.45), sc * 0.9);
    const baseRotZ = -lx * 0.36 + (rnd() - 0.5) * 0.35;
    const baseRotX = lz * 0.34 + (rnd() - 0.5) * 0.28;
    mesh.rotation.set(baseRotX, rnd() * Math.PI * 2, baseRotZ);
    group.add(mesh);
    tufts.push({ mesh, baseRotZ, baseRotX, phase: rnd() * Math.PI * 2 });
  }

  return { group, tufts };
}

export function getCoralSetVisible(sets: CoralSceneSets, activeCorals: CoralTypeId[]): void {
  sets.staghorn.visible = activeCorals.includes('staghorn');
  sets.brain.visible = activeCorals.includes('brain');
  sets.seafan.visible = activeCorals.includes('seafan');
  sets.anemone.visible = activeCorals.includes('anemone');
}
