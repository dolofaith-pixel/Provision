import * as THREE from 'three';
import { KoiFlowerStyle, KoiVarietyId } from '../types';
import { KoiPondTextures } from './textures';

export interface KoiSwimUniforms {
  uSwimPhase: { value: number };
  uSwimAmp: { value: number };
  uBodyLen: { value: number };
}

export interface KoiRig {
  root: THREE.Group;
  tailPivot: THREE.Group;
  pecLeft: THREE.Group;
  pecRight: THREE.Group;
  shadowMesh: THREE.Mesh;
  swimUniforms: KoiSwimUniforms;
  variety: KoiVarietyId;
  hitRadius: number;
}

/**
 * Injects fluid horizontal top-down S-curve sinusoidal spine undulation along the Koi's
 * body and fins so every Koi glides with signature Nishikigoi serpentine elegance.
 */
function applyKoiSwimShader(
  material: THREE.MeshPhysicalMaterial,
  swimUniforms: KoiSwimUniforms
): void {
  material.customProgramCacheKey = () => 'koi-serpentine-swim-v2';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSwimPhase = swimUniforms.uSwimPhase;
    shader.uniforms.uSwimAmp = swimUniforms.uSwimAmp;
    shader.uniforms.uBodyLen = swimUniforms.uBodyLen;

    shader.vertexShader =
      `uniform float uSwimPhase;
      uniform float uSwimAmp;
      uniform float uBodyLen;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float invL = 1.0 / max(0.2, uBodyLen);
        float s = clamp(0.5 - transformed.x * invL, 0.0, 1.55);
        float flex = smoothstep(0.16, 1.48, s);
        float flexEnv = flex * flex * 0.23 * uBodyLen;
        float wave = sin(uSwimPhase - s * 4.8);
        transformed.z += wave * flexEnv * uSwimAmp;`
      );
  };
}

/**
 * High-resolution sculpted 3D Nishikigoi body (42x24) aligned along +X (nose +len/2, tail -len/2),
 * UV-mapped cleanly from above (y = +halfH dorsal ridge maps to v = 0.5 with zero dorsal seam).
 */
function createKoiBodyGeometry(len: number, width: number, height: number): THREE.BufferGeometry {
  const segU = 42;
  const segV = 24;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iu = 0; iu <= segU; iu++) {
    const u = iu / segU; // 0 tail base -> 1 snout tip
    const x = (u - 0.5) * len;

    // Classic plump Japanese Nishikigoi top-down silhouette: broad rounded shoulders at u~0.68,
    // smoothly tapering torpedo body to slender muscular caudal peduncle at u=0.05
    const env = Math.sin(Math.pow(u, 0.72) * Math.PI);
    const shoulder = Math.exp(-Math.pow((u - 0.68) * 3.2, 2)) * 0.14;
    const peduncle = (1 - u) * 0.12 * Math.pow(u, 0.35);

    const halfW = Math.max(0.014, (env * 0.5 + shoulder + peduncle * 0.6) * width);
    const halfH = Math.max(0.014, (env * 0.5 + shoulder * 0.65 + peduncle * 0.75) * height);

    for (let iv = 0; iv <= segV; iv++) {
      // phi = -PI (belly) -> -PI/2 (right flank) -> 0 (exact dorsal spine) -> +PI/2 (left flank) -> +PI (belly)
      const phi = (iv / segV) * Math.PI * 2 - Math.PI;
      const cosP = Math.cos(phi);
      const sinP = Math.sin(phi);

      const y = cosP * halfH;
      const z = sinP * halfW;

      positions.push(x, y, z);
      // Seamless top-down UV: dorsal spine at v = 0.5, flanks at v = 0.25 & 0.75
      const v = 0.5 + 0.48 * (phi / Math.PI);
      uvs.push(u, v);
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

function createLoftedFin(
  rootPts: [number, number, number][],
  tipPts: [number, number, number][],
  spanSegs = 16,
  raySegs = 6
): THREE.BufferGeometry {
  const rootC = new THREE.CatmullRomCurve3(rootPts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const tipC = new THREE.CatmullRomCurve3(tipPts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= spanSegs; iv++) {
    const v = iv / spanSegs;
    const pr = rootC.getPoint(v);
    const pt = tipC.getPoint(v);
    for (let iu = 0; iu <= raySegs; iu++) {
      const u = iu / raySegs;
      positions.push(
        THREE.MathUtils.lerp(pr.x, pt.x, u),
        THREE.MathUtils.lerp(pr.y, pt.y, u),
        THREE.MathUtils.lerp(pr.z, pt.z, u)
      );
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
 * Builds a high-resolution composite 3D Nishikigoi (plump dorsal body, sweeping translucent
 * fan-shaped pectoral fins, dorsal ridge fin, forked flowing caudal veil tail, delicate cheek
 * barbels, glossy 3D eyes, and soft projected floor shadow).
 */
export function createKoiModel(
  variety: KoiVarietyId,
  textures: KoiPondTextures
): KoiRig {
  const root = new THREE.Group();
  const tailPivot = new THREE.Group();
  const pecLeft = new THREE.Group();
  const pecRight = new THREE.Group();

  const len = 1.42;
  const wid = 0.44;
  const hgt = 0.36;

  const swimUniforms: KoiSwimUniforms = {
    uSwimPhase: { value: 0 },
    uSwimAmp: { value: 1.0 },
    uBodyLen: { value: len },
  };

  const skinMat = new THREE.MeshPhysicalMaterial({
    map: textures.koiMaps[variety],
    bumpMap: textures.koiBump,
    bumpScale: 0.016,
    roughness: variety === 'yamabuki' || variety === 'platinum' ? 0.16 : 0.22,
    metalness: variety === 'yamabuki' || variety === 'platinum' ? 0.22 : 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
    iridescence: variety === 'yamabuki' || variety === 'platinum' ? 0.38 : 0.16,
    iridescenceIOR: 1.35,
  });
  applyKoiSwimShader(skinMat, swimUniforms);

  const finTex =
    variety === 'yamabuki' || variety === 'benigoi'
      ? textures.finGold
      : variety === 'sanke'
        ? textures.finCalico
        : textures.finWhite;

  const finMat = new THREE.MeshPhysicalMaterial({
    map: finTex,
    roughness: 0.42,
    clearcoat: 0.4,
    transparent: true,
    opacity: 0.9,
    alphaTest: 0.04,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  applyKoiSwimShader(finMat, swimUniforms);

  // 1. High-Res Sculpted 3D Nishikigoi Body
  const bodyGeo = createKoiBodyGeometry(len, wid, hgt);
  const bodyMesh = new THREE.Mesh(bodyGeo, skinMat);
  root.add(bodyMesh);

  // 2. Sweeping Translucent Fan-Shaped Pectoral Fins (signature top-down Koi silhouette!)
  const pecGeo = createLoftedFin(
    [
      [0.08, 0, 0],
      [-0.02, 0, 0],
      [-0.14, 0, 0],
    ],
    [
      [0.02, -0.02, 0.32],
      [-0.18, -0.03, 0.34],
      [-0.3, -0.02, 0.14],
    ],
    14,
    6
  );

  const pecLMesh = new THREE.Mesh(pecGeo, finMat);
  pecLeft.position.set(len * 0.17, -0.03, wid * 0.42);
  pecLeft.add(pecLMesh);

  const pecRMesh = new THREE.Mesh(pecGeo, finMat);
  pecRMesh.scale.z = -1;
  pecRight.position.set(len * 0.17, -0.03, -wid * 0.42);
  pecRight.add(pecRMesh);
  root.add(pecLeft, pecRight);

  // 3. Smaller Translucent Ventral / Pelvic Fins built in root space (seamless spine lock)
  [-1, 1].forEach((side) => {
    const pelvGeo = createLoftedFin(
      [
        [-len * 0.02, -0.06, side * wid * 0.28],
        [-len * 0.14, -0.06, side * wid * 0.24],
      ],
      [
        [-len * 0.12, -0.08, side * (wid * 0.28 + 0.17)],
        [-len * 0.24, -0.08, side * (wid * 0.24 + 0.11)],
      ],
      8,
      5
    );
    root.add(new THREE.Mesh(pelvGeo, finMat));
  });

  // 4. Translucent Dorsal Ridge Fin running along upper spine
  const dorsalGeo = createLoftedFin(
    [
      [len * 0.08, hgt * 0.42, 0],
      [-len * 0.1, hgt * 0.38, 0],
      [-len * 0.28, hgt * 0.24, 0],
    ],
    [
      [-len * 0.02, hgt * 0.62, 0.02],
      [-len * 0.18, hgt * 0.56, -0.02],
      [-len * 0.35, hgt * 0.36, 0],
    ],
    14,
    6
  );
  root.add(new THREE.Mesh(dorsalGeo, finMat));

  // 5. Flowing Forked Translucent Caudal Veil Tail built in exact root space (NEVER detaches!)
  const tailBaseX = -len * 0.43;
  const tailGeo = createLoftedFin(
    [
      [tailBaseX + 0.04, hgt * 0.16, 0],
      [tailBaseX, 0, 0],
      [tailBaseX + 0.04, -hgt * 0.16, 0],
    ],
    [
      [tailBaseX - len * 0.38, hgt * 0.34, 0.05],
      [tailBaseX - len * 0.23, 0, 0],
      [tailBaseX - len * 0.38, -hgt * 0.34, -0.05],
    ],
    20,
    14
  );
  const tailMesh = new THREE.Mesh(tailGeo, finMat);
  root.add(tailMesh);
  root.add(tailPivot);

  // 6. Delicate Koi Cheek Barbels (Whiskers) & Glossy 3D Eyes
  const barbelMat = new THREE.MeshStandardMaterial({
    color: variety === 'yamabuki' ? 0xf2b824 : 0xf4ece4,
    roughness: 0.4,
  });
  [-1, 1].forEach((side) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(len * 0.44, -0.03, side * wid * 0.14),
      new THREE.Vector3(len * 0.48, -0.04, side * wid * 0.24),
      new THREE.Vector3(len * 0.46, -0.05, side * wid * 0.32),
    ]);
    const barbel = new THREE.Mesh(new THREE.TubeGeometry(curve, 6, 0.008, 5, false), barbelMat);
    root.add(barbel);
  });

  const eyeGeo = new THREE.SphereGeometry(0.032, 10, 8);
  const eyeMat = new THREE.MeshPhysicalMaterial({
    color: 0x090b0f,
    roughness: 0.05,
    clearcoat: 1.0,
  });
  [-1, 1].forEach((side) => {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(len * 0.34, hgt * 0.18, side * wid * 0.31);
    root.add(eye);
  });

  // 7. Soft Submerged Floor Shadow Mesh (updated to follow Koi on pond bed for crisp 3D depth)
  const shadowGeo = new THREE.PlaneGeometry(len * 1.45, wid * 1.9);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.softShadow,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);

  return {
    root,
    tailPivot,
    pecLeft,
    pecRight,
    shadowMesh,
    swimUniforms,
    variety,
    hitRadius: len * 0.56,
  };
}

/**
 * Creates a sculpted 3D wavy-edged emerald Lotus Leaf / Water-Lily Pad with glistening dewdrops.
 */
function createLotusPadMesh(
  radius: number,
  seed: number,
  textures: KoiPondTextures,
  withNotch = false
): THREE.Group {
  const group = new THREE.Group();
  const segR = 36;
  const segRings = 6;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const arcSpan = withNotch ? Math.PI * 1.88 : Math.PI * 2;
  const startAngle = withNotch ? 0.18 : 0;

  for (let ir = 0; ir <= segRings; ir++) {
    const rFrac = ir / segRings;
    for (let ia = 0; ia <= segR; ia++) {
      const aFrac = ia / segR;
      const theta = startAngle + aFrac * arcSpan;
      // Organic ruffled scalloped lotus leaf perimeter
      const scallop =
        1 +
        0.055 * Math.sin(theta * 9 + seed) +
        0.032 * Math.cos(theta * 15 - seed * 1.3);
      const r = radius * rFrac * (0.85 + 0.15 * scallop);
      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r;
      // Gentle cupped upward lotus-leaf rim with natural wave undulation
      const cupY =
        Math.pow(rFrac, 1.8) * 0.08 +
        Math.pow(rFrac, 2.2) * Math.sin(theta * 7 + seed) * 0.035;

      positions.push(x, cupY, z);
      uvs.push(0.5 + (x / (radius * 2.15)), 0.5 + (z / (radius * 2.15)));
    }
  }

  for (let ir = 0; ir < segRings; ir++) {
    for (let ia = 0; ia < segR; ia++) {
      const a = ir * (segR + 1) + ia;
      const b = (ir + 1) * (segR + 1) + ia;
      const c = (ir + 1) * (segR + 1) + (ia + 1);
      const d = ir * (segR + 1) + (ia + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const padMat = new THREE.MeshPhysicalMaterial({
    map: textures.lotusPadMap,
    bumpMap: textures.lotusPadBump,
    bumpScale: 0.025,
    roughness: 0.52,
    clearcoat: 0.25,
    clearcoatRoughness: 0.4,
    side: THREE.DoubleSide,
  });

  const padMesh = new THREE.Mesh(geo, padMat);
  group.add(padMesh);

  // Subtle glistening water dewdrops on the hydrophobic lotus leaf
  const dewMat = new THREE.MeshPhysicalMaterial({
    color: 0xeaffff,
    roughness: 0.04,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.65,
  });
  for (let i = 0; i < 3; i++) {
    const a = seed * 2.3 + i * 2.1;
    const dist = radius * (0.22 + i * 0.18);
    const dew = new THREE.Mesh(new THREE.SphereGeometry(0.025 + i * 0.006, 8, 6), dewMat);
    dew.scale.set(1, 0.55, 1);
    dew.position.set(Math.cos(a) * dist, 0.035, Math.sin(a) * dist);
    group.add(dew);
  }

  return group;
}

/**
 * Builds a realistic multi-tiered 3D cupped Lotus / Water-Lily Flower (matching the crisp
 * white-petal golden-stamen water lilies and soft pink lotus blossoms in the reference image!).
 */
function createLotusFlowerMesh(
  variant: 'white' | 'pink' | 'gold' | 'sakura',
  scale = 1.0
): THREE.Group {
  const flower = new THREE.Group();

  if (variant === 'sakura') {
    // Delicate 5-petal floating Japanese Cherry Blossom
    const petalShape = new THREE.Shape();
    petalShape.moveTo(0, 0);
    petalShape.bezierCurveTo(0.09, 0.08, 0.12, 0.24, 0.03, 0.32);
    petalShape.lineTo(0, 0.26); // Iconic sakura tip notch
    petalShape.lineTo(-0.03, 0.32);
    petalShape.bezierCurveTo(-0.12, 0.24, -0.09, 0.08, 0, 0);
    const petalGeo = new THREE.ShapeGeometry(petalShape, 8);
    petalGeo.rotateX(-Math.PI / 2);

    const petalMat = new THREE.MeshPhysicalMaterial({
      color: 0xffc6d9,
      emissive: 0xff9ec0,
      emissiveIntensity: 0.14,
      roughness: 0.42,
      side: THREE.DoubleSide,
    });

    for (let i = 0; i < 5; i++) {
      const p = new THREE.Mesh(petalGeo, petalMat);
      p.rotation.y = (i / 5) * Math.PI * 2;
      p.rotation.x = -0.18;
      flower.add(p);
    }

    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0xf05c88, roughness: 0.5 })
    );
    core.position.y = 0.02;
    flower.add(core);
    flower.scale.setScalar(scale * 0.85);
    return flower;
  }

  // Sculpted cupped pointed 3D lotus petal geometry
  const createPetalGeo = (w: number, len: number, cup: number) => {
    const geo = new THREE.PlaneGeometry(w, len, 6, 8);
    geo.translate(0, len * 0.5, 0);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const t = py / len; // 0 base -> 1 pointed tip
      // Taper cleanly into realistic pointed lotus petal silhouette
      const widthEnv = Math.sin(Math.pow(t, 0.72) * Math.PI);
      const nx = px * Math.max(0.04, widthEnv);
      // Graceful inward cup curvature along length and width
      const edgeNorm = w > 0 ? Math.abs(px) / (w * 0.5) : 0;
      const pz = Math.sin(t * Math.PI) * cup + edgeNorm * edgeNorm * 0.045;
      pos.setXYZ(i, nx, py, pz);
    }
    geo.computeVertexNormals();
    return geo;
  };

  const palette =
    variant === 'white'
      ? {
          outer: 0xf0ecf6,
          mid: 0xffffff,
          inner: 0xfffcf2,
          emissive: 0xd8d2e8,
          stamen: 0xffca1c,
        }
      : variant === 'pink'
        ? {
            outer: 0xf59ec0,
            mid: 0xffbad4,
            inner: 0xffe0ec,
            emissive: 0xd66490,
            stamen: 0xffcf26,
          }
        : {
            outer: 0xf7e29c,
            mid: 0xfff0b8,
            inner: 0xfff8dc,
            emissive: 0xd6b450,
            stamen: 0xf59e18,
          };

  const outerMat = new THREE.MeshPhysicalMaterial({
    color: palette.outer,
    emissive: palette.emissive,
    emissiveIntensity: 0.1,
    roughness: 0.42,
    clearcoat: 0.22,
    side: THREE.DoubleSide,
  });
  const midMat = new THREE.MeshPhysicalMaterial({
    color: palette.mid,
    emissive: palette.emissive,
    emissiveIntensity: 0.14,
    roughness: 0.36,
    clearcoat: 0.28,
    side: THREE.DoubleSide,
  });
  const innerMat = new THREE.MeshPhysicalMaterial({
    color: palette.inner,
    emissive: palette.emissive,
    emissiveIntensity: 0.16,
    roughness: 0.34,
    clearcoat: 0.32,
    side: THREE.DoubleSide,
  });

  const outerGeo = createPetalGeo(0.24, 0.56, 0.12);
  const midGeo = createPetalGeo(0.21, 0.48, 0.11);
  const innerGeo = createPetalGeo(0.16, 0.36, 0.08);

  // Outer tier (9 open horizontal-cupped petals)
  for (let i = 0; i < 9; i++) {
    const pivot = new THREE.Group();
    pivot.rotation.y = (i / 9) * Math.PI * 2;
    const petal = new THREE.Mesh(outerGeo, outerMat);
    petal.rotation.x = 1.18;
    pivot.add(petal);
    flower.add(pivot);
  }

  // Middle tier (8 fuller gracefully cupped petals)
  for (let i = 0; i < 8; i++) {
    const pivot = new THREE.Group();
    pivot.rotation.y = ((i + 0.5) / 8) * Math.PI * 2;
    const petal = new THREE.Mesh(midGeo, midMat);
    petal.rotation.x = 0.82;
    petal.position.y = 0.025;
    pivot.add(petal);
    flower.add(pivot);
  }

  // Inner crown tier (7 upright luminous petals cradling the golden stamen)
  for (let i = 0; i < 7; i++) {
    const pivot = new THREE.Group();
    pivot.rotation.y = (i / 7) * Math.PI * 2 + 0.25;
    const petal = new THREE.Mesh(innerGeo, innerMat);
    petal.rotation.x = 0.45;
    petal.position.y = 0.04;
    pivot.add(petal);
    flower.add(pivot);
  }

  // Bright golden-yellow stamen heart with delicate pollen tips
  const stamenCoreMat = new THREE.MeshStandardMaterial({
    color: palette.stamen,
    emissive: palette.stamen,
    emissiveIntensity: 0.28,
    roughness: 0.55,
  });
  const coreDome = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), stamenCoreMat);
  coreDome.scale.set(1, 0.72, 1);
  coreDome.position.y = 0.07;
  flower.add(coreDome);

  const filamentGeo = new THREE.CylinderGeometry(0.008, 0.006, 0.13, 5);
  filamentGeo.translate(0, 0.065, 0);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const r = i % 2 === 0 ? 0.08 : 0.05;
    const fil = new THREE.Mesh(filamentGeo, stamenCoreMat);
    fil.position.set(Math.cos(a) * r, 0.06, Math.sin(a) * r);
    fil.rotation.z = -Math.cos(a) * 0.34;
    fil.rotation.x = Math.sin(a) * 0.34;
    flower.add(fil);
  }

  flower.scale.setScalar(scale);
  return flower;
}

export interface PondBotanicals {
  group: THREE.Group;
  floaters: {
    obj: THREE.Object3D;
    baseX: number;
    baseZ: number;
    baseRotY: number;
    phase: number;
    driftAmp: number;
  }[];
}

/**
 * Builds the floating 3D lotus pads & user-selected flowers positioned naturally around the
 * pond (inspired directly by the balanced lotus-and-blossom composition in the user's photo).
 */
export function createPondBotanicals(
  flowerStyle: KoiFlowerStyle,
  flowerDensity: 'minimal' | 'balanced' | 'lush',
  textures: KoiPondTextures
): PondBotanicals {
  const group = new THREE.Group();
  const floaters: PondBotanicals['floaters'] = [];

  const padLayouts = [
    // Core balanced arrangement matching reference photo
    { x: -3.6, z: -1.35, r: 0.82, flower: 'white' as const, fx: -0.78, fz: -0.15, fScale: 0.95 },
    { x: 2.35, z: -1.45, r: 0.76, flower: 'white' as const, fx: -0.58, fz: 0.1, fScale: 0.96 },
    { x: -0.15, z: 0.15, r: 0.78, flower: null, fx: 0, fz: 0, fScale: 0 },
    { x: 1.95, z: 0.72, r: 0.84, flower: 'white' as const, fx: -0.76, fz: 0.18, fScale: 0.94 },
    { x: -3.2, z: 1.35, r: 0.72, flower: 'pink' as const, fx: 0.56, fz: -0.18, fScale: 0.88 },
    { x: -4.65, z: 0.2, r: 0.68, flower: 'pink' as const, fx: -0.45, fz: 0.25, fScale: 0.82 },
    { x: 4.3, z: -1.1, r: 0.78, flower: null, fx: 0, fz: 0, fScale: 0 },
    { x: 4.45, z: 1.85, r: 0.86, flower: null, fx: 0, fz: 0, fScale: 0 },
    // Extra pads for balanced & lush densities
    { x: 0.85, z: -2.25, r: 0.7, flower: 'white' as const, fx: 0.12, fz: 0.1, fScale: 0.78 },
    { x: -4.45, z: 2.1, r: 0.72, flower: 'white' as const, fx: -0.1, fz: -0.22, fScale: 0.88 },
    { x: -1.65, z: -2.15, r: 0.62, flower: 'pink' as const, fx: 0.2, fz: 0.15, fScale: 0.8 },
    { x: 3.15, z: 2.2, r: 0.65, flower: 'pink' as const, fx: -0.25, fz: -0.1, fScale: 0.84 },
  ];

  const count =
    flowerDensity === 'minimal' ? 5 : flowerDensity === 'lush' ? padLayouts.length : 9;

  for (let i = 0; i < count; i++) {
    const item = padLayouts[i];
    const pad = createLotusPadMesh(item.r, i * 1.7 + 0.5, textures, i % 3 === 1);
    pad.position.set(item.x, 0.04, item.z);
    pad.rotation.y = i * 1.15;
    group.add(pad);
    floaters.push({
      obj: pad,
      baseX: item.x,
      baseZ: item.z,
      baseRotY: pad.rotation.y,
      phase: i * 0.9,
      driftAmp: 0.055,
    });

    if (flowerStyle !== 'pads-only' && item.flower) {
      let chosenVariant: 'white' | 'pink' | 'gold' | 'sakura';
      if (flowerStyle === 'white-lotus') chosenVariant = 'white';
      else if (flowerStyle === 'pink-lotus') chosenVariant = 'pink';
      else if (flowerStyle === 'gold-lotus') chosenVariant = 'gold';
      else if (flowerStyle === 'sakura') chosenVariant = 'sakura';
      else chosenVariant = item.flower; // 'mixed': authentic white lilies + blush pink lotus

      const flowerMesh = createLotusFlowerMesh(chosenVariant, item.fScale);
      const fx = item.x + item.fx;
      const fz = item.z + item.fz;
      flowerMesh.position.set(fx, 0.08, fz);
      flowerMesh.rotation.y = i * 1.85;
      group.add(flowerMesh);
      floaters.push({
        obj: flowerMesh,
        baseX: fx,
        baseZ: fz,
        baseRotY: flowerMesh.rotation.y,
        phase: i * 0.9 + 0.4,
        driftAmp: 0.065,
      });
    }
  }

  // Extra scattered floating sakura blossoms across the pond when 'sakura' mode is selected
  if (flowerStyle === 'sakura') {
    const extraCount = flowerDensity === 'minimal' ? 6 : flowerDensity === 'lush' ? 18 : 12;
    for (let i = 0; i < extraCount; i++) {
      const a = i * 2.399;
      const r = 1.1 + (i % 5) * 0.85;
      const sx = Math.cos(a) * r * 1.35;
      const sz = Math.sin(a) * r * 0.65;
      const blossom = createLotusFlowerMesh('sakura', 0.42 + (i % 3) * 0.14);
      blossom.position.set(sx, 0.06, sz);
      blossom.rotation.y = i * 1.4;
      group.add(blossom);
      floaters.push({
        obj: blossom,
        baseX: sx,
        baseZ: sz,
        baseRotY: blossom.rotation.y,
        phase: i * 0.7,
        driftAmp: 0.14,
      });
    }
  }

  return { group, floaters };
}

/**
 * Builds smooth rounded granite & sandstone 3D river cobbles framing the Zen pond edges
 * and resting beneath the shallow water (matching the natural smooth stones in the uploaded photo).
 */
export function createPondPebbles(textures: KoiPondTextures): THREE.Group {
  const group = new THREE.Group();

  const stones: {
    x: number;
    y: number;
    z: number;
    sx: number;
    sy: number;
    sz: number;
    rotY: number;
    tint: number;
  }[] = [
    // Upper-left smooth river boulder cluster
    { x: -3.55, y: -0.2, z: -2.35, sx: 0.85, sy: 0.46, sz: 0.62, rotY: 0.45, tint: 0xd6cab4 },
    { x: -4.75, y: -0.25, z: -1.9, sx: 0.75, sy: 0.44, sz: 0.68, rotY: -0.3, tint: 0xa8a092 },
    // Left edge boulder under lotus blossom
    { x: -5.15, y: -0.18, z: 0.55, sx: 0.82, sy: 0.45, sz: 0.62, rotY: 0.8, tint: 0xc8bc9e },
    // Right edge Zen river boulders (signature cluster like reference image!)
    { x: 3.7, y: -0.18, z: -1.25, sx: 0.96, sy: 0.52, sz: 1.12, rotY: 0.15, tint: 0xa49b8c },
    { x: 4.5, y: -0.16, z: -2.4, sx: 0.92, sy: 0.48, sz: 0.68, rotY: -0.25, tint: 0xbcb2a0 },
    { x: 5.0, y: -0.2, z: -1.1, sx: 0.88, sy: 0.46, sz: 0.72, rotY: 0.5, tint: 0xd8c49e },
    { x: 4.45, y: -0.14, z: 0.32, sx: 0.54, sy: 0.4, sz: 0.95, rotY: 0.08, tint: 0xe3ca9a },
    // Deeper submerged river stones on pond floor
    { x: -1.9, y: -1.15, z: -1.8, sx: 0.72, sy: 0.32, sz: 0.56, rotY: 0.6, tint: 0x62696b },
    { x: 1.2, y: -1.18, z: -1.6, sx: 0.85, sy: 0.34, sz: 0.62, rotY: -0.4, tint: 0x5c6466 },
    { x: -0.5, y: -1.2, z: 1.75, sx: 0.78, sy: 0.32, sz: 0.58, rotY: 0.25, tint: 0x666a68 },
    { x: 2.6, y: -1.16, z: 1.65, sx: 0.68, sy: 0.3, sz: 0.52, rotY: 0.9, tint: 0x68655e },
    { x: -2.8, y: -1.18, z: 0.5, sx: 0.64, sy: 0.28, sz: 0.5, rotY: -0.7, tint: 0x5d6466 },
  ];

  const baseGeo = new THREE.IcosahedronGeometry(1, 3);

  stones.forEach((s) => {
    const mat = new THREE.MeshStandardMaterial({
      map: textures.pebbleMap,
      bumpMap: textures.pebbleBump,
      bumpScale: 0.04,
      color: s.tint,
      roughness: s.y < -0.5 ? 0.82 : 0.68,
      metalness: 0.04,
    });
    const mesh = new THREE.Mesh(baseGeo, mat);
    mesh.position.set(s.x, s.y, s.z);
    mesh.scale.set(s.sx, s.sy, s.sz);
    mesh.rotation.y = s.rotY;
    group.add(mesh);
  });

  return group;
}
