import * as THREE from 'three';

export interface SharedCausticUniforms {
  uTime: { value: number };
  uCurrent: { value: number };
  uCausticColor: { value: THREE.Color };
  uCausticStrength: { value: number };
}

export interface FishSwimUniforms {
  uSwimPhase: { value: number };
  uSwimAmp: { value: number };
  uBodyLen: { value: number };
  uIsManta: { value: number };
}

/**
 * Fast, crisp dual-layer underwater refracted caustic network with subtle RGB dispersion.
 */
const CAUSTICS_FN_GLSL = `
float causticLayer(vec2 p, float t) {
  vec2 q = p;
  q += 0.36 * vec2(sin(p.y * 1.7 + t * 1.05), cos(p.x * 1.5 - t * 0.92));
  q += 0.18 * vec2(cos(q.y * 2.9 - t * 1.35), sin(q.x * 2.7 + t * 1.15));
  float a = abs(sin(q.x * 2.4 + t * 0.65) + cos(q.y * 2.2 - t * 0.58));
  float b = abs(sin((q.x + q.y) * 1.85 - t * 0.8) + cos((q.x - q.y) * 1.95 + t * 0.72));
  float filament = 1.0 - min(a, b) * 0.62;
  return pow(clamp(filament, 0.0, 1.0), 4.2);
}

vec3 computeChromaticCaustics(vec3 worldPos, float t, float drift) {
  vec2 uv = worldPos.xz * 0.86 + vec2(drift * 0.42, t * 0.12);
  // Subtle perspective projection tilt from overhead reef lamp
  uv += (worldPos.y - 2.6) * vec2(0.09, -0.05);

  float cR = causticLayer(uv + vec2(0.022, 0.012), t) + 0.55 * causticLayer(uv * 1.55 - vec2(0.015, 0.02), -t * 0.85);
  float cG = causticLayer(uv, t) + 0.55 * causticLayer(uv * 1.55, -t * 0.85);
  float cB = causticLayer(uv - vec2(0.022, 0.014), t) + 0.55 * causticLayer(uv * 1.55 + vec2(0.016, 0.018), -t * 0.85);

  return vec3(cR, cG, cB) * 0.72;
}
`;

/**
 * Injects world-space chromatic underwater caustics onto any MeshStandardMaterial / MeshPhysicalMaterial
 * (sandbed, live reef rocks, brain corals) while preserving full PBR lighting and shadows.
 */
export function applyCausticsToMaterial(
  material: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
  shared: SharedCausticUniforms,
  strengthMultiplier = 1.0
): void {
  const multStr = strengthMultiplier.toFixed(3);
  material.customProgramCacheKey = () => `aquarium-caustics-pbr-${multStr}`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uCausticTime = shared.uTime;
    shader.uniforms.uCausticCurrent = shared.uCurrent;
    shader.uniforms.uCausticColor = shared.uCausticColor;
    shader.uniforms.uCausticStrength = shared.uCausticStrength;

    shader.vertexShader =
      `varying vec3 vCausticWorldPos;\nvarying vec3 vCausticWorldNormal;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vCausticWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vCausticWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`
      );

    shader.fragmentShader =
      `uniform float uCausticTime;
      uniform float uCausticCurrent;
      uniform vec3 uCausticColor;
      uniform float uCausticStrength;
      varying vec3 vCausticWorldPos;
      varying vec3 vCausticWorldNormal;
      ${CAUSTICS_FN_GLSL}\n` +
      shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `
        if (uCausticStrength > 0.001) {
          float upFacing = smoothstep(-0.18, 0.68, normalize(vCausticWorldNormal).y);
          float depthFade = smoothstep(-3.6, 1.8, vCausticWorldPos.y) * 0.45 + 0.55;
          vec3 caust = computeChromaticCaustics(vCausticWorldPos, uCausticTime, uCausticCurrent);
          gl_FragColor.rgb += uCausticColor * caust * uCausticStrength * ${multStr} * upFacing * depthFade;
        }
        #include <dithering_fragment>
        `
      );
  };
}

/**
 * Injects BOTH:
 * 1) Organic traveling S-curve sinusoidal spine undulation (or manta wing hydrofoil wave) in vertex space.
 * 2) Live underwater caustic ribbons dancing across wet iridescent fish scales in fragment space.
 *
 * Uses a single shared shader cache key across all fish so WebGL compiles the program only once.
 */
export function applyFishSwimAndCaustics(
  material: THREE.MeshPhysicalMaterial,
  sharedCaustics: SharedCausticUniforms,
  swimUniforms: FishSwimUniforms
): void {
  material.customProgramCacheKey = () => 'aquarium-fish-swim-caustics-v2';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSwimPhase = swimUniforms.uSwimPhase;
    shader.uniforms.uSwimAmp = swimUniforms.uSwimAmp;
    shader.uniforms.uBodyLen = swimUniforms.uBodyLen;
    shader.uniforms.uIsManta = swimUniforms.uIsManta;

    shader.uniforms.uCausticTime = sharedCaustics.uTime;
    shader.uniforms.uCausticCurrent = sharedCaustics.uCurrent;
    shader.uniforms.uCausticColor = sharedCaustics.uCausticColor;
    shader.uniforms.uCausticStrength = sharedCaustics.uCausticStrength;

    shader.vertexShader =
      `uniform float uSwimPhase;
      uniform float uSwimAmp;
      uniform float uBodyLen;
      uniform float uIsManta;
      varying vec3 vFishWorldPos;
      varying vec3 vFishWorldNormal;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        if (uIsManta > 0.5) {
          float wingDist = abs(transformed.z);
          float wingFactor = pow(clamp(wingDist / 1.45, 0.0, 1.0), 1.32);
          float flapWave = sin(uSwimPhase * 0.46 - wingDist * 1.45 - transformed.x * 0.65);
          transformed.y += flapWave * wingFactor * 0.42 * uSwimAmp;
          // Continuous trailing whip tail wave (seamless from body into tail)
          float tailFactor = smoothstep(-0.35, -1.95, transformed.x);
          transformed.y += sin(uSwimPhase * 0.46 - transformed.x * 2.1) * tailFactor * 0.22 * uSwimAmp;
          transformed.z += cos(uSwimPhase * 0.35 - transformed.x * 1.7) * tailFactor * 0.09 * uSwimAmp;
        } else {
          float invLen = 1.0 / max(0.15, uBodyLen);
          // s = 0 at snout (+0.5*len), s = 1 at caudal peduncle (-0.5*len), s = 1.0..1.55 along flowing tail fin
          float s = clamp(0.5 - transformed.x * invLen, 0.0, 1.6);
          // Smooth biological subcarangiform envelope: head stays steady, tail whips fluidly with zero seam gap
          float flex = smoothstep(0.16, 1.48, s);
          float flexEnv = flex * flex * 0.24 * uBodyLen;
          float wave = sin(uSwimPhase - s * 4.5);
          transformed.z += wave * flexEnv * uSwimAmp;
        }
        vFishWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vFishWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`
      );

    shader.fragmentShader =
      `uniform float uCausticTime;
      uniform float uCausticCurrent;
      uniform vec3 uCausticColor;
      uniform float uCausticStrength;
      varying vec3 vFishWorldPos;
      varying vec3 vFishWorldNormal;
      ${CAUSTICS_FN_GLSL}\n` +
      shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `
        if (uCausticStrength > 0.001) {
          vec3 wn = normalize(vFishWorldNormal);
          float dorsalCatch = smoothstep(-0.08, 0.82, wn.y);
          vec3 caust = computeChromaticCaustics(vFishWorldPos, uCausticTime, uCausticCurrent);
          gl_FragColor.rgb += uCausticColor * caust * uCausticStrength * 0.58 * dorsalCatch;
        }
        #include <dithering_fragment>
        `
      );
  };
}

/**
 * Photorealistic underside of an aquarium water surface with multi-octave ripples,
 * analytical normals, Snell's Window overhead clarity, Fresnel Total Internal Reflection
 * (silvery-cyan liquid mirror), and overhead reef LED specular sparkle.
 */
export function createWaterSurfaceMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSpeed: { value: 0.5 },
      uDir: { value: 0 },
      uDeepColor: { value: new THREE.Color(0x0b3c5d) },
      uBrightColor: { value: new THREE.Color(0x9beeff) },
      uSpecColor: { value: new THREE.Color(0xe6fcff) },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uSpeed;
      uniform float uDir;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWaveNormal;
      varying float vWaveHeight;

      float waveElevation(vec2 p, float t, float drift) {
        float w = 0.0;
        w += sin(p.x * 1.15 + t * 1.25 + drift * 1.8) * 0.075;
        w += cos(p.y * 1.55 - t * 0.95 + p.x * 0.35) * 0.055;
        w += sin((p.x * 0.82 + p.y * 0.68) * 2.4 + t * 1.65 + drift * 1.1) * 0.032;
        w += cos((p.x * 1.4 - p.y * 1.25) * 3.1 - t * 2.05) * 0.018;
        w += sin(p.x * 5.2 + p.y * 4.4 + t * 2.8) * 0.008;
        return w;
      }

      void main() {
        vUv = uv;
        vec3 pos = position;
        float t = uTime * (1.05 + uSpeed * 1.35);
        float h = waveElevation(pos.xz, t, uDir);
        float eps = 0.08;
        float hx = waveElevation(pos.xz + vec2(eps, 0.0), t, uDir);
        float hz = waveElevation(pos.xz + vec2(0.0, eps), t, uDir);

        pos.y += h;
        vWaveHeight = h;

        // Downward-facing analytical surface normal for underwater viewer
        vec3 localN = normalize(vec3(h - hx, -eps, h - hz));
        vWaveNormal = normalize(mat3(modelMatrix) * localN);
        vWorldPos = (modelMatrix * vec4(pos, 1.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uBrightColor;
      uniform vec3 uSpecColor;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWaveNormal;
      varying float vWaveHeight;

      void main() {
        vec3 N = normalize(vWaveNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);

        // Underwater viewing angle: grazing angles exhibit liquid-silver Total Internal Reflection
        float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float tir = pow(1.0 - ndotv, 2.2);

        // Overhead reef LED lights creating shimmering Snell's Window pools
        vec3 L1 = normalize(vec3(-2.4, 5.5, 0.8) - vWorldPos);
        vec3 L2 = normalize(vec3(2.4, 5.5, 0.4) - vWorldPos);
        vec3 H1 = normalize(L1 + V);
        vec3 H2 = normalize(L2 + V);

        // Flip N slightly to catch underside reflection of overhead LEDs
        float spec1 = pow(max(0.0, abs(dot(N, H1))), 36.0);
        float spec2 = pow(max(0.0, abs(dot(N, H2))), 32.0);
        float sparkle = (spec1 + spec2) * 1.25;

        // Fine capillary ripple shimmer
        float crest = smoothstep(-0.08, 0.11, vWaveHeight);
        float micro = pow(max(0.0, sin(vWorldPos.x * 6.5 + uTime * 2.4) * cos(vWorldPos.z * 6.0 - uTime * 1.9)), 3.0);

        // Blend deep underwater turquoise, luminous Snell window, and silvery TIR underside mirror
        vec3 baseCol = mix(uDeepColor * 0.9, uBrightColor, crest * 0.55 + tir * 0.52);
        vec3 tirSilver = mix(uBrightColor, uSpecColor, 0.65);
        vec3 col = mix(baseCol, tirSilver, tir * 0.55);
        col += uSpecColor * (sparkle + micro * 0.28);

        // Soft front/back fade into water column
        float depthMask = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.78, vUv.y);
        float alpha = clamp(0.48 + tir * 0.38 + sparkle * 0.4, 0.25, 0.94) * (0.28 + 0.72 * depthMask);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
}

/**
 * Deep oceanic optical-absorption backdrop with realistic depth gradient,
 * distant submerged reef silhouette haze, and overhead sunlit subsurface scatter.
 */
export function createOceanBackdropMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uTopColor: { value: new THREE.Color(0x136088) },
      uMidColor: { value: new THREE.Color(0x072b47) },
      uBottomColor: { value: new THREE.Color(0x031120) },
      uGlowColor: { value: new THREE.Color(0x52c8e8) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uBottomColor;
      uniform vec3 uGlowColor;
      varying vec2 vUv;

      void main() {
        float y = vUv.y;
        // Beer-Lambert-inspired vertical light absorption
        vec3 col = mix(uBottomColor, uMidColor, smoothstep(0.0, 0.58, y));
        col = mix(col, uTopColor, smoothstep(0.45, 1.0, y));

        // Sunlit center-top underwater scatter cone (two reef LED fixtures)
        float lamp1 = exp(-pow((vUv.x - 0.34) * 3.1, 2.0)) * smoothstep(0.32, 1.0, y);
        float lamp2 = exp(-pow((vUv.x - 0.66) * 3.1, 2.0)) * smoothstep(0.32, 1.0, y);
        float shimmer = 0.88 + 0.12 * sin(vUv.x * 16.0 + uTime * 1.1) * cos(y * 8.0 - uTime * 0.7);
        col += uGlowColor * (lamp1 + lamp2) * 0.32 * shimmer;

        // Subtle distant submerged coral ridge haze near lower third for deep tank perspective
        float ridge = 0.23
          + 0.055 * sin(vUv.x * 9.5 + 0.8)
          + 0.032 * cos(vUv.x * 21.0 - 1.4)
          + 0.018 * sin(vUv.x * 37.0);
        float farReef = smoothstep(ridge + 0.04, ridge - 0.03, y);
        col = mix(col, uBottomColor * 0.82, farReef * 0.42);

        // Soft tank corner vignette so the glass sides feel genuinely deep
        float edgeVignette = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
        col *= 0.78 + 0.22 * edgeVignette;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
    depthWrite: false,
  });
}

/**
 * Layered volumetric underwater light shafts (god rays) with animated caustic striations.
 */
export function createGodRayMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0x8be9ff) },
      uOpacity: { value: 0.12 },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;

      void main() {
        float horiz = pow(sin(vUv.x * 3.14159265), 1.6);
        float vert = smoothstep(0.0, 0.72, vUv.y) * smoothstep(1.0, 0.86, vUv.y);
        // Animated fine light striations inside each volumetric shaft
        float streak1 = 0.5 + 0.5 * sin(vUv.x * 18.0 + uTime * 1.15 - vUv.y * 2.5);
        float streak2 = 0.5 + 0.5 * cos(vUv.x * 29.0 - uTime * 0.85 + vUv.y * 1.8);
        float intensity = 0.55 + 0.45 * streak1 * streak2;
        gl_FragColor = vec4(uColor, horiz * vert * uOpacity * intensity);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

/**
 * Photorealistic Fresnel-rimmed glassy underwater oxygen bubble shader (supports InstancedMesh).
 */
export function createBubbleMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTint: { value: new THREE.Color(0xc8f6ff) },
    },
    vertexShader: `
      varying vec3 vNormalView;
      varying vec3 vViewDir;

      void main() {
        #ifdef USE_INSTANCING
          mat4 instModel = modelMatrix * instanceMatrix;
          vec4 mvPos = viewMatrix * instModel * vec4(position, 1.0);
          vNormalView = normalize(mat3(viewMatrix * instModel) * normal);
        #else
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormalView = normalize(normalMatrix * normal);
        #endif
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uTint;
      varying vec3 vNormalView;
      varying vec3 vViewDir;

      void main() {
        vec3 N = normalize(vNormalView);
        vec3 V = normalize(vViewDir);
        float ndotv = clamp(dot(N, V), 0.0, 1.0);

        // Crisp glass-air Fresnel rim
        float rim = pow(1.0 - ndotv, 2.4);

        // Overhead specular catchlight & soft bottom caustic reflection inside the bubble
        vec3 LTop = normalize(vec3(0.28, 0.88, 0.42));
        vec3 HTop = normalize(LTop + V);
        float specTop = pow(max(0.0, dot(N, HTop)), 44.0);

        vec3 LBot = normalize(vec3(-0.25, -0.78, 0.45));
        float bounce = pow(max(0.0, dot(N, LBot)), 6.0) * 0.35;

        vec3 col = uTint * (0.55 + rim * 0.95 + bounce) + vec3(1.0) * specTop * 1.65;
        float alpha = clamp(0.08 + rim * 0.68 + specTop * 0.85 + bounce * 0.25, 0.0, 0.92);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
}

/**
 * Photorealistic 3D reef aquarium panorama backdrop shader with:
 * - Automatic cover aspect-ratio UV mapping
 * - Real-time gentle underwater wave refraction shimmer on the water surface & upper water column
 * - Live animated chromatic caustic ribbons dancing across the lower corals and white sandbed
 * - Seamless theme color grading (sunlit lagoon, deep reef, twilight, bioluminescent night)
 */
export function createPhotorealReefBackdropMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: null as THREE.Texture | null },
      uHasMap: { value: 0 },
      uTime: { value: 0 },
      uCurrent: { value: 0 },
      uUvScale: { value: new THREE.Vector2(1, 1) },
      uUvOffset: { value: new THREE.Vector2(0, 0) },
      uTint: { value: new THREE.Color(0xffffff) },
      uBrightness: { value: 1.0 },
      uNightMix: { value: 0.0 },
      uCausticColor: { value: new THREE.Color(0xbef8ff) },
      uCausticStrength: { value: 0.32 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uHasMap;
      uniform float uTime;
      uniform float uCurrent;
      uniform vec2 uUvScale;
      uniform vec2 uUvOffset;
      uniform vec3 uTint;
      uniform float uBrightness;
      uniform float uNightMix;
      uniform vec3 uCausticColor;
      uniform float uCausticStrength;
      varying vec2 vUv;

      ${CAUSTICS_FN_GLSL}

      void main() {
        vec2 uv = vUv * uUvScale + uUvOffset;

        // Subtle real-time water refraction distortion strongest near the rippling surface
        float surfaceMask = smoothstep(0.45, 0.98, uv.y);
        float rippleX = sin(uv.y * 28.0 + uTime * 1.45 + uCurrent * 0.9) * 0.0028 * (0.25 + surfaceMask * 0.95);
        float rippleY = cos(uv.x * 22.0 - uTime * 1.15) * 0.0018 * (0.2 + surfaceMask * 0.9);
        vec2 distUv = clamp(uv + vec2(rippleX, rippleY), vec2(0.002), vec2(0.998));

        vec3 col;
        if (uHasMap > 0.5) {
          col = texture2D(uMap, distUv).rgb;
        } else {
          col = mix(vec3(0.04, 0.25, 0.38), vec3(0.18, 0.72, 0.88), vUv.y);
        }

        // Theme color grading (sunlit crystal lagoon -> twilight -> deep night bioluminescence)
        col *= uTint * uBrightness;
        if (uNightMix > 0.001) {
          float lum = dot(col, vec3(0.299, 0.587, 0.114));
          vec3 nightCol = mix(vec3(0.015, 0.075, 0.14), vec3(0.08, 0.42, 0.48), pow(lum, 1.35));
          col = mix(col, nightCol, uNightMix);
        }

        // Live underwater caustic shimmer across lower reef rocks, corals & white coral sand
        if (uCausticStrength > 0.001) {
          float reefMask = smoothstep(0.68, 0.12, uv.y);
          vec3 fakeWorld = vec3((uv.x - 0.5) * 11.0, (uv.y - 0.5) * 5.5, -2.5);
          vec3 caust = computeChromaticCaustics(fakeWorld, uTime, uCurrent);
          col += uCausticColor * caust * uCausticStrength * 0.55 * reefMask;
        }

        // Gentle animated sunbeam breathing near top center
        float sunPool = exp(-pow((uv.x - 0.5) * 2.6, 2.0)) * smoothstep(0.45, 1.0, uv.y);
        float sunBreath = 0.06 * (0.5 + 0.5 * sin(uTime * 0.9 + uv.x * 5.0));
        col += uCausticColor * sunPool * sunBreath * (1.0 - uNightMix * 0.7);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
    depthWrite: false,
    toneMapped: false,
  });
}

/**
 * Interactive 3D expanding water-glass ripple ring when the user taps to poke fish or drop food.
 */
export function createTapRippleMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uProgress: { value: 0 },
      uColor: { value: new THREE.Color(0xc2f8ff) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uProgress;
      uniform vec3 uColor;
      varying vec2 vUv;

      void main() {
        float dist = length(vUv - vec2(0.5)) * 2.0;
        float r1 = mix(0.08, 0.96, uProgress);
        float r2 = mix(0.02, 0.68, uProgress);

        float ring1 = exp(-pow((dist - r1) * 16.0, 2.0));
        float ring2 = exp(-pow((dist - r2) * 18.0, 2.0)) * 0.55;
        float fade = (1.0 - uProgress) * (1.0 - uProgress);
        float alpha = (ring1 + ring2) * fade * 0.85;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

