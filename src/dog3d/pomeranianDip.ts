import * as THREE from 'three';

export const POMERANIAN_CURIOUS_URL =
  '/src/assets/images/pomeranian_curious_1795684867186.jpg';
export const POMERANIAN_CHOMP_URL =
  '/src/assets/images/pomeranian_chomp_1795684868620.jpg';
export const POMERANIAN_SWIM_SIDE_URL =
  '/src/assets/images/pomeranian_swim_side_1795688704481.jpg';
export const POMERANIAN_SWIM_CHOMP_URL =
  '/src/assets/images/pomeranian_swim_chomp_1795688705971.jpg';
export const POMERANIAN_SWIM_TOP_URL =
  '/src/assets/images/pomeranian_swim_top_1795688705735.jpg';

export interface PomeranianSwimRig {
  root: THREE.Group;
  bodyMesh: THREE.Mesh;
  shadowMesh: THREE.Mesh;
  uniforms: {
    uSwimMap: { value: THREE.Texture | null };
    uChompMap: { value: THREE.Texture | null };
    uHasTextures: { value: number };
    uMouthOpen: { value: number };
    uSubmerge: { value: number };
    uSwimPhase: { value: number };
    uFlipX: { value: number };
    uTime: { value: number };
    uWaterTint: { value: THREE.Color };
    uOpacity: { value: number };
  };
  dispose: () => void;
}

/**
 * Full-body 3D underwater swimming Pomeranian rig with live vertex-shader doggy-paddle
 * paw kicks, fluffy tail wag, studio chroma-green fur despill, smooth open-mouth chomp/bark
 * crossfade, and animated underwater caustic light refraction.
 */
export function createPomeranianSwimRig(
  maxAniso: number,
  view: 'side' | 'top'
): PomeranianSwimRig {
  const root = new THREE.Group();
  root.visible = false;

  const uniforms = {
    uSwimMap: { value: null as THREE.Texture | null },
    uChompMap: { value: null as THREE.Texture | null },
    uHasTextures: { value: 0 },
    uMouthOpen: { value: 0 },
    uSubmerge: { value: 0 },
    uSwimPhase: { value: 0 },
    uFlipX: { value: 1 },
    uTime: { value: 0 },
    uWaterTint: { value: new THREE.Color(0x46c8e0) },
    uOpacity: { value: 1 },
  };

  const width = view === 'side' ? 3.05 : 2.65;
  const height = view === 'side' ? 2.28 : 1.98;
  const bodyGeo = new THREE.PlaneGeometry(width, height, 30, 22);

  // Sculpt subtle 3D convex pillow fullness so the fluffy dog has natural volume in water
  const pos = bodyGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const nx = x / (width * 0.5);
    const ny = y / (height * 0.5);
    const r2 = nx * nx * 0.85 + ny * ny;
    const bulge = Math.max(0, 1 - r2) * (view === 'side' ? 0.22 : 0.16);
    pos.setZ(i, bulge);
  }
  if (view === 'top') {
    bodyGeo.rotateX(-Math.PI / 2);
  }
  bodyGeo.computeVertexNormals();

  const vertexShader =
    view === 'side'
      ? `
      uniform float uTime;
      uniform float uSwimPhase;
      uniform float uFlipX;
      uniform float uSubmerge;
      uniform float uMouthOpen;
      varying vec2 vUv;

      void main() {
        vUv = uv;
        // Canonical UV where x=1 is nose/front and x=0 is tail/rear
        float fx = uFlipX < 0.0 ? (1.0 - uv.x) : uv.x;
        float fy = uv.y;
        vec3 p = position;

        // 1. Energetic circular doggy-paddle motion on front paws (fx > 0.56, fy < 0.42)
        float frontPawMask = smoothstep(0.52, 0.72, fx) * smoothstep(0.46, 0.24, fy);
        p.x += cos(uSwimPhase) * 0.11 * frontPawMask * uFlipX;
        p.y += sin(uSwimPhase) * 0.095 * frontPawMask;

        // 2. Counter-phase kicking motion on hind paws (fx < 0.34, fy < 0.45)
        float hindPawMask = smoothstep(0.38, 0.16, fx) * smoothstep(0.48, 0.24, fy);
        p.x += cos(uSwimPhase + 3.14159) * 0.105 * hindPawMask * uFlipX;
        p.y += sin(uSwimPhase + 3.14159) * 0.085 * hindPawMask;

        // 3. Buoyant wagging wave on the fluffy curled tail (fx < 0.44, fy > 0.50)
        float tailMask = smoothstep(0.46, 0.20, fx) * smoothstep(0.48, 0.70, fy);
        p.y += sin(uSwimPhase * 1.15 - fx * 5.0) * 0.075 * tailMask;
        p.z += cos(uSwimPhase * 1.15) * 0.065 * tailMask;

        // 4. Gentle full-body swimming undulation & playful lunge stretch when opening mouth
        p.y += sin(fx * 5.2 - uSwimPhase * 0.85) * 0.032;
        float headMask = smoothstep(0.58, 0.86, fx);
        p.x += uMouthOpen * 0.065 * headMask * uFlipX;

        // 5. Subtle underwater current shimmer on wet outer fur
        p.z += sin(fy * 11.0 + uTime * 5.5) * 0.015 * uSubmerge;

        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `
      : `
      uniform float uTime;
      uniform float uSwimPhase;
      uniform float uSubmerge;
      uniform float uMouthOpen;
      varying vec2 vUv;

      void main() {
        vUv = uv;
        float fx = uv.x; // nose at x=1, tail at x=0
        float fy = uv.y; // left/right flanks around 0.5
        vec3 p = position;

        // Left & right front paws alternating forward-back doggy-paddle strokes
        float frontMask = smoothstep(0.60, 0.78, fx);
        float topSide = smoothstep(0.56, 0.72, fy);
        float botSide = smoothstep(0.44, 0.28, fy);
        p.x += sin(uSwimPhase) * 0.11 * frontMask * topSide;
        p.x += sin(uSwimPhase + 3.14159) * 0.11 * frontMask * botSide;
        p.z += cos(uSwimPhase) * 0.055 * frontMask * topSide;
        p.z -= cos(uSwimPhase + 3.14159) * 0.055 * frontMask * botSide;

        // Left & right hind paws alternating kicks
        float hindMask = smoothstep(0.42, 0.22, fx);
        p.x += sin(uSwimPhase + 2.4) * 0.10 * hindMask * topSide;
        p.x += sin(uSwimPhase - 0.74) * 0.10 * hindMask * botSide;

        // Plumed tail wagging side-to-side like a fluffy rudder
        float tailMask = smoothstep(0.36, 0.12, fx) * (1.0 - smoothstep(0.18, 0.36, abs(fy - 0.5)));
        p.z += sin(uSwimPhase * 1.15 - fx * 6.0) * 0.14 * tailMask;

        // Slight body serpentine sway + playful forward chomp lunge
        p.z += sin(fx * 5.0 - uSwimPhase * 0.75) * 0.045 * (1.0 - smoothstep(0.75, 0.95, fx));
        p.x += uMouthOpen * 0.08 * smoothstep(0.58, 0.88, fx);

        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `;

  const fragmentShader = `
    uniform sampler2D uSwimMap;
    uniform sampler2D uChompMap;
    uniform float uHasTextures;
    uniform float uMouthOpen;
    uniform float uSubmerge;
    uniform float uFlipX;
    uniform float uTime;
    uniform vec3 uWaterTint;
    uniform float uOpacity;
    varying vec2 vUv;

    // Studio chroma-green matte tailored for wispy fluffy cinnamon-orange Pomeranian fur
    vec4 keyFurSample(sampler2D tex, vec2 uv) {
      vec3 c = texture2D(tex, uv).rgb;
      float maxRB = max(c.r, c.b);
      float greenExcess = c.g - maxRB;

      float alpha = 1.0 - smoothstep(0.05, 0.20, greenExcess);

      // Strong green-spill suppression on fine backlit fur edges
      float spill = max(0.0, c.g - (c.r * 0.70 + c.b * 0.30 + 0.025));
      c.g -= spill * 0.94;
      c.r += spill * 0.18;

      // Tiny outer border cleanup (only outer 1.5% edge so paws & tail stay 100% intact)
      float borderMask =
        smoothstep(0.005, 0.022, uv.x) *
        smoothstep(0.995, 0.978, uv.x) *
        smoothstep(0.005, 0.022, uv.y) *
        smoothstep(0.995, 0.978, uv.y);

      return vec4(c, alpha * borderMask);
    }

    void main() {
      if (uHasTextures < 0.5) discard;

      vec2 baseUv = vec2(uFlipX < 0.0 ? (1.0 - vUv.x) : vUv.x, vUv.y);

      // Smooth submersion progression:
      // uSubmerge 0.0 = above water, 0.05..0.95 = crossing waterline, 1.0 = fully swimming underwater!
      float fullUnder = smoothstep(0.92, 1.0, uSubmerge);
      float waterLineY = mix(-0.12, 1.12, clamp(uSubmerge, 0.0, 1.0));
      float underMask = max(
        fullUnder,
        smoothstep(waterLineY + 0.07, waterLineY - 0.07, vUv.y) * step(0.02, uSubmerge)
      );

      vec2 sampleUv = baseUv;
      if (underMask > 0.001) {
        sampleUv.x += sin(baseUv.y * 28.0 + uTime * 7.5) * 0.0045 * underMask;
        sampleUv.y += cos(baseUv.x * 24.0 - uTime * 6.5) * 0.0035 * underMask;
      }

      vec4 swimSample = keyFurSample(uSwimMap, sampleUv);
      vec4 chompSample = keyFurSample(uChompMap, sampleUv);

      float m = clamp(uMouthOpen, 0.0, 1.0);
      float alpha = mix(swimSample.a, chompSample.a, m);
      if (alpha < 0.025) discard;

      vec3 rgb = mix(swimSample.rgb * swimSample.a, chompSample.rgb * chompSample.a, m) / max(0.001, alpha);

      // Photorealistic underwater wet-fur lighting, cyan depth tint & dancing sunlight caustics
      if (underMask > 0.001) {
        float c1 = sin(sampleUv.x * 24.0 + uTime * 4.8 + sin(sampleUv.y * 20.0 - uTime * 3.8));
        float c2 = cos(sampleUv.y * 26.0 - uTime * 4.4 + cos(sampleUv.x * 18.0 + uTime * 3.5));
        float caustic = pow(max(0.0, 1.0 - abs(c1 + c2) * 0.66), 3.4);

        // Top back catches bright underwater sun caustics, belly gets soft aqua water scatter
        float topLight = smoothstep(0.2, 0.85, baseUv.y);
        vec3 wetFur = mix(rgb * 0.88, rgb * uWaterTint * 1.12, 0.28);
        wetFur += vec3(0.72, 0.96, 1.0) * caustic * (0.18 + topLight * 0.22);
        // Subtle aqua rim glow along outer fluffy silhouette so dog pops in 3D water
        float rim = smoothstep(0.95, 0.25, alpha);
        wetFur += uWaterTint * rim * 0.24;
        rgb = mix(rgb, wetFur, underMask * 0.92);
      }

      // Sparkling surface meniscus foam ONLY while actively plunging through the surface (fades out once fully underwater)
      float surfaceCrossing = smoothstep(0.04, 0.18, uSubmerge) * (1.0 - smoothstep(0.84, 0.98, uSubmerge));
      if (surfaceCrossing > 0.001) {
        float foamBand = exp(-pow((vUv.y - waterLineY) / 0.045, 2.0)) * surfaceCrossing;
        float foamNoise = 0.55 + 0.45 * sin(vUv.x * 36.0 + uTime * 11.0) * cos(vUv.x * 19.0 - uTime * 7.5);
        rgb += vec3(0.88, 0.98, 1.0) * foamBand * foamNoise * 0.5;
      }

      gl_FragColor = vec4(rgb, alpha * uOpacity);
    }
  `;

  const bodyMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.renderOrder = view === 'side' ? 4 : 1;
  root.add(bodyMesh);

  // Soft elliptical water shadow grounded beneath the swimming dog
  const shadowGeo = new THREE.PlaneGeometry(width * 0.86, height * 0.62);
  if (view === 'top') {
    shadowGeo.rotateX(-Math.PI / 2);
  }
  const shadowMat = new THREE.ShaderMaterial({
    uniforms: {
      uOpacity: { value: view === 'side' ? 0.24 : 0.36 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float d = length((vUv - vec2(0.5)) * vec2(2.05, 2.2));
        float a = smoothstep(1.0, 0.14, d) * uOpacity;
        if (a < 0.01) discard;
        gl_FragColor = vec4(0.02, 0.06, 0.09, a);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  if (view === 'side') {
    shadowMesh.position.set(0, -0.14, -0.24);
    shadowMesh.renderOrder = 3;
    root.add(shadowMesh);
  } else {
    // In top view, caller places shadowMesh onto the pond bed so it casts a true underwater shadow!
    shadowMesh.visible = false;
    shadowMesh.renderOrder = 0;
  }

  const loader = new THREE.TextureLoader();
  let disposed = false;
  let loadedCount = 0;
  const requiredCount = view === 'side' ? 2 : 1;
  const ownedTextures: THREE.Texture[] = [];

  const onTexLoaded = (tex: THREE.Texture, slot: 'swim' | 'chomp') => {
    if (disposed) {
      tex.dispose();
      return;
    }
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    ownedTextures.push(tex);
    if (slot === 'swim') {
      uniforms.uSwimMap.value = tex;
      if (view === 'top') {
        uniforms.uChompMap.value = tex;
      }
    } else {
      uniforms.uChompMap.value = tex;
    }
    loadedCount++;
    if (loadedCount >= requiredCount) {
      uniforms.uHasTextures.value = 1;
    }
  };

  if (view === 'side') {
    loader.load(POMERANIAN_SWIM_SIDE_URL, (t) => onTexLoaded(t, 'swim'));
    loader.load(POMERANIAN_SWIM_CHOMP_URL, (t) => onTexLoaded(t, 'chomp'));
  } else {
    loader.load(POMERANIAN_SWIM_TOP_URL, (t) => onTexLoaded(t, 'swim'));
  }

  return {
    root,
    bodyMesh,
    shadowMesh,
    uniforms,
    dispose: () => {
      disposed = true;
      bodyGeo.dispose();
      bodyMat.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      ownedTextures.forEach((t) => t.dispose());
    },
  };
}

// Lightweight synthesized playful SFX (water splash, cute underwater bark/yip, splashy chomp)
let sharedSfxCtx: AudioContext | null = null;

function getSfxContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedSfxCtx) {
    sharedSfxCtx = new AudioCtx();
  }
  if (sharedSfxCtx.state === 'suspended') {
    void sharedSfxCtx.resume().catch(() => {});
  }
  return sharedSfxCtx;
}

export function playDogWaterSfx(kind: 'splash' | 'bark' | 'chomp'): void {
  const ctx = getSfxContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  if (kind === 'splash') {
    const dur = 0.44;
    const bufferSize = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.pow(1 - i / bufferSize, 1.75);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1180, now);
    filter.frequency.exponentialRampToValueAtTime(320, now + dur);
    filter.Q.value = 1.5;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.19, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.02);
    return;
  }

  if (kind === 'bark') {
    // Cute small-Pomeranian underwater double "blub-yip! blub-yip!"
    [0, 0.22].forEach((offset, idx) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      const baseFreq = idx === 0 ? 500 : 590;
      osc.frequency.setValueAtTime(baseFreq * 0.82, t);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.38, t + 0.05);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.68, t + 0.14);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(980, t);
      filter.Q.value = 2.2;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.13, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);

      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.17);
    });
    return;
  }

  // 'chomp' — snappy playful underwater gulp + bubble pop
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(420, now);
  osc.frequency.exponentialRampToValueAtTime(140, now + 0.11);
  osc.frequency.exponentialRampToValueAtTime(640, now + 0.18);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.16, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);

  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.23);
  playDogWaterSfx('splash');
}
