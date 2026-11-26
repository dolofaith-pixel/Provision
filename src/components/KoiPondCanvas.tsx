import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { DogConfig, DogTrigger, KoiPondConfig, KoiPondThemeId, KoiVarietyId } from '../types';
import { createKoiPondTextures } from '../koi3d/textures';
import {
  createKoiModel,
  createPondBotanicals,
  createPondPebbles,
  KoiRig,
  PondBotanicals,
} from '../koi3d/builders';
import { createTapRippleMaterial } from '../aquarium3d/shaders';
import { createPomeranianSwimRig, playDogWaterSfx } from '../dog3d/pomeranianDip';
import { computeSegmentSeparation, SegmentSeparationResult } from '../utils/fishAvoidance';

interface KoiPondCanvasProps {
  config: KoiPondConfig;
  dog: DogConfig;
  dogTrigger: DogTrigger | null;
  brightnessClass: string;
  feedCounter: number;
  interactionEnabled?: boolean;
  onDogCatch?: () => void;
}

interface PondTheme3D {
  bgHex: number;
  bedTint: number;
  waterGlazeColor: THREE.Color;
  waterGlazeAlpha: number;
  causticColor: THREE.Color;
  keyColor: number;
  keyIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  rippleColor: number;
}

const POND_THEMES: Record<KoiPondThemeId, PondTheme3D> = {
  'zen-slate': {
    bgHex: 0x262d2f,
    bedTint: 0x4b5558,
    waterGlazeColor: new THREE.Color(0x6b858e),
    waterGlazeAlpha: 0.24,
    causticColor: new THREE.Color(0xbce8f0),
    keyColor: 0xfffdf7,
    keyIntensity: 2.75,
    hemiSky: 0xdcf4ff,
    hemiGround: 0x3b4447,
    hemiIntensity: 1.55,
    rippleColor: 0xdaf6ff,
  },
  'emerald-garden': {
    bgHex: 0x132b24,
    bedTint: 0x2f5948,
    waterGlazeColor: new THREE.Color(0x4ea382),
    waterGlazeAlpha: 0.24,
    causticColor: new THREE.Color(0xa6f7d6),
    keyColor: 0xfffcf0,
    keyIntensity: 2.7,
    hemiSky: 0xc2fae2,
    hemiGround: 0x244235,
    hemiIntensity: 1.5,
    rippleColor: 0xc6ffea,
  },
  moonlight: {
    bgHex: 0x0b1524,
    bedTint: 0x1c2f4a,
    waterGlazeColor: new THREE.Color(0x4c7eb8),
    waterGlazeAlpha: 0.28,
    causticColor: new THREE.Color(0x8ecaff),
    keyColor: 0xcfe6ff,
    keyIntensity: 2.1,
    hemiSky: 0x7cb2f0,
    hemiGround: 0x132033,
    hemiIntensity: 1.2,
    rippleColor: 0xaad8ff,
  },
  'autumn-amber': {
    bgHex: 0x2b221a,
    bedTint: 0x5c4734,
    waterGlazeColor: new THREE.Color(0xa67e56),
    waterGlazeAlpha: 0.22,
    causticColor: new THREE.Color(0xffe0a8),
    keyColor: 0xffe4bd,
    keyIntensity: 2.65,
    hemiSky: 0xffdfba,
    hemiGround: 0x453527,
    hemiIntensity: 1.45,
    rippleColor: 0xffe8c2,
  },
};

interface KoiActor {
  rig: KoiRig;
  x: number;
  y: number;
  z: number;
  baseDepth: number;
  vx: number;
  vz: number;
  yaw: number;
  targetX: number;
  targetZ: number;
  speedBase: number;
  phase: number;
  scale: number;
  turnTimer: number;
  startleTimer: number;
  rippleCooldown: number;
}

interface FloatingPellet {
  mesh: THREE.Mesh;
  x: number;
  z: number;
  phase: number;
  age: number;
  eaten: boolean;
}

interface WaterRipple {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  age: number;
  duration: number;
  maxScale: number;
}

const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();
const _pondPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.2);
const _hitPt = new THREE.Vector3();
const _koiSegRes: SegmentSeparationResult = { dx: 0, dy: 0, dz: 0, distScaled: 0, s: 0, t: 0 };

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function shortestAngleDiff(from: number, to: number): number {
  let diff = (to - from + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}

export const KoiPondCanvas: React.FC<KoiPondCanvasProps> = ({
  config,
  dog,
  dogTrigger,
  brightnessClass,
  feedCounter,
  interactionEnabled = true,
  onDogCatch,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const configRef = useRef<KoiPondConfig>(config);
  const dogConfigRef = useRef<DogConfig>(dog);
  const interactionEnabledRef = useRef(interactionEnabled);
  const onDogCatchRef = useRef(onDogCatch);

  const rebuildKoiRef = useRef<(() => void) | null>(null);
  const rebuildBotanicalsRef = useRef<(() => void) | null>(null);
  const applyThemeRef = useRef<(() => void) | null>(null);
  const spawnFoodRef = useRef<((x?: number, z?: number, count?: number) => void) | null>(null);
  const triggerDogRef = useRef<((mode: 'scare' | 'eat', targetX?: number) => void) | null>(null);
  const handleTapRef = useRef<((clientX: number, clientY: number) => void) | null>(null);
  const lastDogTriggerIdRef = useRef<number>(0);
  const [webglError, setWebglError] = useState(false);

  configRef.current = config;
  dogConfigRef.current = dog;
  interactionEnabledRef.current = interactionEnabled;
  onDogCatchRef.current = onDogCatch;

  useEffect(() => {
    rebuildKoiRef.current?.();
  }, [config.varieties, config.fishDensity]);

  useEffect(() => {
    rebuildBotanicalsRef.current?.();
  }, [config.flowerStyle, config.flowerDensity]);

  useEffect(() => {
    applyThemeRef.current?.();
  }, [config.pondTheme, config.ripples, config.pebbles]);

  useEffect(() => {
    if (feedCounter > 0) {
      spawnFoodRef.current?.();
    }
  }, [feedCounter]);

  useEffect(() => {
    if (dogTrigger && dogTrigger.id !== lastDogTriggerIdRef.current) {
      lastDogTriggerIdRef.current = dogTrigger.id;
      const tx = dogTrigger.xNorm !== undefined ? dogTrigger.xNorm * 3.6 : undefined;
      triggerDogRef.current?.(dogTrigger.mode, tx);
    }
  }, [dogTrigger]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));

    const initW = Math.max(320, container.clientWidth);
    const initH = Math.max(240, container.clientHeight);
    renderer.setSize(initW, initH);
    renderer.domElement.className = 'block w-full h-full touch-manipulation cursor-pointer';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => e.preventDefault();
    const onContextRestored = () => setWebglError(false);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    // Top-down architectural Zen pond camera with gentle depth perspective
    const camera = new THREE.PerspectiveCamera(38, initW / initH, 0.1, 40);
    camera.position.set(0, 9.2, 1.05);
    camera.lookAt(0, -0.35, 0);

    // Bright overhead garden sunlight + crisp sky reflection fill
    const keyLight = new THREE.DirectionalLight(0xfffdf7, 2.75);
    keyLight.position.set(-2.2, 9.5, -2.5);
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight(0xdcf4ff, 0x3b4447, 1.55);
    scene.add(hemiLight);

    const fillLight = new THREE.DirectionalLight(0xd4f0ff, 0.65);
    fillLight.position.set(3.5, 6.0, 3.2);
    scene.add(fillLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const textures = createKoiPondTextures(maxAniso);

    // 1. Submerged Mineral Pond Bed with Subtle Caustic Light Shimmer
    const bedGeo = new THREE.PlaneGeometry(18, 12);
    bedGeo.rotateX(-Math.PI / 2);
    const bedUniforms = {
      uTime: { value: 0 },
      uCausticColor: { value: new THREE.Color(0xbce8f0) },
      uRipplesOn: { value: 1 },
    };
    const bedMat = new THREE.MeshStandardMaterial({
      map: textures.pondBedMap,
      color: 0x4b5558,
      roughness: 0.92,
      metalness: 0.04,
    });
    bedMat.customProgramCacheKey = () => 'koi-pond-bed-caustics-v1';
    bedMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = bedUniforms.uTime;
      shader.uniforms.uCausticColor = bedUniforms.uCausticColor;
      shader.uniforms.uRipplesOn = bedUniforms.uRipplesOn;
      shader.vertexShader =
        `varying vec3 vBedWorld;\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>\n vBedWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`
        );
      shader.fragmentShader =
        `uniform float uTime;\nuniform vec3 uCausticColor;\nuniform float uRipplesOn;\nvarying vec3 vBedWorld;\n` +
        shader.fragmentShader.replace(
          '#include <dithering_fragment>',
          `
          if (uRipplesOn > 0.5) {
            vec2 p = vBedWorld.xz * 0.72;
            float c1 = sin(p.x * 2.4 + uTime * 0.8 + sin(p.y * 2.0 - uTime * 0.6));
            float c2 = cos(p.y * 2.6 - uTime * 0.7 + cos(p.x * 2.1 + uTime * 0.55));
            float caust = pow(max(0.0, 1.0 - abs(c1 + c2) * 0.68), 3.6);
            gl_FragColor.rgb += uCausticColor * caust * 0.14;
          }
          #include <dithering_fragment>
          `
        );
    };
    const bedMesh = new THREE.Mesh(bedGeo, bedMat);
    bedMesh.position.y = -1.28;
    scene.add(bedMesh);

    // 2. Smooth 3D River Pebbles & Boulders
    const pebblesGroup = createPondPebbles(textures);
    scene.add(pebblesGroup);

    // 3. Reflective Crystal-Clear Pond Water Surface Glaze (sits at y = 0.0, above Koi and under Lotus Pads)
    const waterGlazeMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(0x6b858e) },
        uAlpha: { value: 0.24 },
        uRipplesOn: { value: 1 },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vWorld;
        void main() {
          vUv = uv;
          vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColor;
        uniform float uAlpha;
        uniform float uRipplesOn;
        varying vec2 vUv;
        varying vec3 vWorld;
        void main() {
          vec2 p = vWorld.xz * 0.65;
          float sheen = 0.0;
          if (uRipplesOn > 0.5) {
            float w1 = sin(p.x * 2.1 + uTime * 0.9 + cos(p.y * 1.9 - uTime * 0.7));
            float w2 = cos((p.x - p.y) * 2.6 + uTime * 0.75);
            sheen = pow(max(0.0, 0.5 + 0.5 * w1 * w2), 4.0) * 0.24;
          }
          // Soft sky reflection gradient across the dark mirror pond
          float skyRef = smoothstep(0.1, 0.95, 1.0 - vUv.y) * 0.28;
          vec3 col = uColor * (0.7 + skyRef) + vec3(0.88, 0.97, 1.0) * sheen;
          gl_FragColor = vec4(col, clamp(uAlpha + sheen * 0.55, 0.08, 0.42));
        }
      `,
      transparent: true,
      depthWrite: false,
    });
    const waterGlazeGeo = new THREE.PlaneGeometry(18, 12);
    waterGlazeGeo.rotateX(-Math.PI / 2);
    const waterGlazeMesh = new THREE.Mesh(waterGlazeGeo, waterGlazeMat);
    waterGlazeMesh.position.y = 0.0;
    waterGlazeMesh.renderOrder = 2;
    scene.add(waterGlazeMesh);

    // 4. Expanding 3D Water Surface Ripples
    const rippleGroup = new THREE.Group();
    scene.add(rippleGroup);
    const rippleGeo = new THREE.PlaneGeometry(1, 1);
    rippleGeo.rotateX(-Math.PI / 2);
    const waterRipples: WaterRipple[] = [];

    const spawnRipple = (x: number, z: number, colorHex: number, maxScale = 1.6, duration = 1.2) => {
      const mat = createTapRippleMaterial();
      mat.uniforms.uColor.value.setHex(colorHex);
      const mesh = new THREE.Mesh(rippleGeo, mat);
      mesh.position.set(x, 0.015, z);
      mesh.renderOrder = 3;
      rippleGroup.add(mesh);
      waterRipples.push({ mesh, mat, age: 0, duration, maxScale });
    };

    // 5. Floating 3D Lotus Pads & Selectable Flowers (rebuilt cleanly when user picks flower style/density)
    const botanicalsHost = new THREE.Group();
    scene.add(botanicalsHost);
    let activeBotanicals: PondBotanicals | null = null;

    const disposeTree = (obj: THREE.Object3D) => {
      obj.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const m = child as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
          else m.material?.dispose();
        }
      });
    };

    const rebuildBotanicals = () => {
      if (activeBotanicals) {
        botanicalsHost.remove(activeBotanicals.group);
        disposeTree(activeBotanicals.group);
        activeBotanicals = null;
      }
      const cfg = configRef.current;
      activeBotanicals = createPondBotanicals(cfg.flowerStyle, cfg.flowerDensity, textures);
      botanicalsHost.add(activeBotanicals.group);
    };

    // 6. Swimming High-Res 3D Nishikigoi School + Floor Shadows
    const koiGroup = new THREE.Group();
    const shadowGroup = new THREE.Group();
    scene.add(shadowGroup, koiGroup);
    let koiActors: KoiActor[] = [];

    const rebuildKoi = () => {
      koiActors.forEach((k) => {
        koiGroup.remove(k.rig.root);
        shadowGroup.remove(k.rig.shadowMesh);
        disposeTree(k.rig.root);
        k.rig.shadowMesh.geometry.dispose();
        (k.rig.shadowMesh.material as THREE.Material).dispose();
      });
      koiActors = [];

      const cfg = configRef.current;
      if (cfg.varieties.length === 0) return;

      const count = cfg.fishDensity === 'calm' ? 8 : cfg.fishDensity === 'lively' ? 18 : 13;

      for (let i = 0; i < count; i++) {
        const variety = cfg.varieties[i % cfg.varieties.length] as KoiVarietyId;
        const rig = createKoiModel(variety, textures);
        const sc = 0.78 + Math.random() * 0.42;
        rig.root.scale.setScalar(sc);
        rig.shadowMesh.scale.setScalar(sc);

        let x = 0;
        let z = 0;
        let baseDepth = -0.34 - Math.random() * 0.52;
        for (let attempt = 0; attempt < 22; attempt++) {
          x = (Math.random() - 0.5) * 8.4;
          z = (Math.random() - 0.5) * 4.8;
          baseDepth = -0.28 - Math.random() * 0.58;
          let clear = true;
          for (const existing of koiActors) {
            const minXZ = (sc + existing.scale) * 0.62;
            const dXZ = Math.hypot(x - existing.x, z - existing.z);
            const dY = Math.abs(baseDepth - existing.baseDepth);
            if (dXZ < minXZ && dY < 0.28) {
              clear = false;
              break;
            }
          }
          if (clear) break;
        }
        const yaw = Math.random() * Math.PI * 2;
        const speedBase = 0.65 + Math.random() * 0.36;

        rig.root.position.set(x, baseDepth, z);
        rig.root.rotation.y = yaw;
        rig.shadowMesh.position.set(x + 0.16, -1.22, z + 0.2);
        rig.shadowMesh.rotation.y = yaw;

        koiGroup.add(rig.root);
        shadowGroup.add(rig.shadowMesh);

        koiActors.push({
          rig,
          x,
          y: baseDepth,
          z,
          baseDepth,
          vx: Math.cos(yaw) * speedBase,
          vz: -Math.sin(yaw) * speedBase,
          yaw,
          targetX: (Math.random() - 0.5) * 8.2,
          targetZ: (Math.random() - 0.5) * 4.6,
          speedBase,
          phase: Math.random() * Math.PI * 2,
          scale: sc,
          turnTimer: 2.5 + Math.random() * 4.5,
          startleTimer: 0,
          rippleCooldown: 1 + Math.random() * 3,
        });
      }
    };

    // 7. Floating Golden Koi Food Pellets
    const foodGroup = new THREE.Group();
    scene.add(foodGroup);
    const foodGeo = new THREE.SphereGeometry(0.068, 10, 8);
    const foodMat = new THREE.MeshStandardMaterial({
      color: 0xe6a244,
      emissive: 0x6b3f0e,
      emissiveIntensity: 0.25,
      roughness: 0.55,
    });
    const pellets: FloatingPellet[] = [];

    const spawnFood = (cx?: number, cz?: number, count = 9) => {
      const originX = cx !== undefined ? cx : (Math.random() - 0.5) * 3.8;
      const originZ = cz !== undefined ? cz : (Math.random() - 0.5) * 2.2;
      const spread = cx !== undefined ? 0.85 : 2.1;

      for (let i = 0; i < count; i++) {
        if (pellets.length > 36) {
          const old = pellets.shift();
          if (old) foodGroup.remove(old.mesh);
        }
        const px = THREE.MathUtils.clamp(originX + (Math.random() - 0.5) * spread, -4.4, 4.4);
        const pz = THREE.MathUtils.clamp(originZ + (Math.random() - 0.5) * spread, -2.5, 2.5);
        const mesh = new THREE.Mesh(foodGeo, foodMat);
        mesh.position.set(px, 0.02, pz);
        foodGroup.add(mesh);
        pellets.push({
          mesh,
          x: px,
          z: pz,
          phase: Math.random() * Math.PI * 2,
          age: 0,
          eaten: false,
        });
      }

      const theme = POND_THEMES[configRef.current.pondTheme] || POND_THEMES['zen-slate'];
      spawnRipple(originX, originZ, theme.rippleColor, 1.45, 1.15);
    };

    // 7b. Interactive Fluffy Pomeranian Dog Diving & Swimming Underwater Through the Koi Pond!
    const dogRig = createPomeranianSwimRig(maxAniso, 'top');
    dogRig.root.scale.setScalar(0.96);
    scene.add(dogRig.root);
    shadowGroup.add(dogRig.shadowMesh);

    const pendingRespawns: { timer: number; variety: KoiVarietyId }[] = [];

    const spawnSingleKoi = (variety: KoiVarietyId, fromEdge = true) => {
      const rig = createKoiModel(variety, textures);
      const sc = 0.8 + Math.random() * 0.38;
      rig.root.scale.setScalar(sc);
      rig.shadowMesh.scale.setScalar(sc);

      const fromLeft = Math.random() > 0.5;
      const x = fromEdge ? (fromLeft ? -5.2 : 5.2) : (Math.random() - 0.5) * 8.4;
      const z = fromEdge ? 0.4 + Math.random() * 1.9 : (Math.random() - 0.5) * 4.8;
      const baseDepth = -0.34 - Math.random() * 0.46;
      const yaw = fromEdge ? (fromLeft ? 0 : Math.PI) : Math.random() * Math.PI * 2;
      const speedBase = 0.65 + Math.random() * 0.36;

      rig.root.position.set(x, baseDepth, z);
      rig.root.rotation.y = yaw;
      rig.shadowMesh.position.set(x + 0.16, -1.22, z + 0.2);
      rig.shadowMesh.rotation.y = yaw;

      koiGroup.add(rig.root);
      shadowGroup.add(rig.shadowMesh);

      koiActors.push({
        rig,
        x,
        y: baseDepth,
        z,
        baseDepth,
        vx: Math.cos(yaw) * speedBase,
        vz: -Math.sin(yaw) * speedBase,
        yaw,
        targetX: (Math.random() - 0.5) * 6.4,
        targetZ: (Math.random() - 0.5) * 3.8,
        speedBase,
        phase: Math.random() * Math.PI * 2,
        scale: sc,
        turnTimer: 2.5 + Math.random() * 4.2,
        startleTimer: 0,
        rippleCooldown: 1 + Math.random() * 3,
      });
    };

    const dogState = {
      active: false,
      mode: 'scare' as 'scare' | 'eat',
      timer: 0,
      duration: 6.4,
      x: -5.8,
      y: -0.22,
      z: -1.2,
      vx: 2.2,
      vz: 0.4,
      yaw: 0,
      targetX: 2.6,
      targetZ: 0.5,
      exitX: 6.4,
      exitZ: -0.5,
      swimPhase: 0,
      splashedIn: false,
      barkCount: 0,
      nextBarkTime: 1.5,
      wakeCooldown: 0,
      caughtKoi: false,
      autoTimer: 5.5,
      mixedToggle: 0,
      targetKoi: null as KoiActor | null,
    };

    const triggerDogDip = (mode: 'scare' | 'eat', explicitX?: number, explicitZ?: number) => {
      dogState.active = true;
      dogState.mode = mode;
      dogState.timer = 0;
      dogState.duration = mode === 'scare' ? 6.5 : 6.1;
      dogState.splashedIn = false;
      dogState.barkCount = 0;
      dogState.nextBarkTime = 1.45;
      dogState.wakeCooldown = 0;
      dogState.caughtKoi = false;
      dogState.targetKoi = null;

      // Enter cleanly from left or right pond bank and dive straight underwater!
      const enterLeft = explicitX !== undefined ? explicitX >= 0 : Math.random() > 0.5;
      const startX = enterLeft ? -6.1 : 6.1;
      const startZ =
        explicitZ !== undefined
          ? THREE.MathUtils.clamp(explicitZ, -2.1, 2.1)
          : (Math.random() - 0.5) * 3.0;

      let chosenX = explicitX !== undefined ? THREE.MathUtils.clamp(explicitX, -3.8, 3.8) : enterLeft ? 2.4 : -2.4;
      let chosenZ = explicitZ !== undefined ? THREE.MathUtils.clamp(explicitZ, -2.0, 2.0) : (Math.random() - 0.5) * 2.4;

      if (koiActors.length > 0) {
        let bestKoi: KoiActor | null = null;
        let bestScore = Infinity;
        for (const k of koiActors) {
          const score =
            explicitX !== undefined
              ? Math.hypot(k.x - chosenX, k.z - chosenZ)
              : Math.hypot(k.x - startX * 0.4, k.z - startZ);
          if (score < bestScore) {
            bestScore = score;
            bestKoi = k;
          }
        }
        if (bestKoi) {
          dogState.targetKoi = bestKoi;
          chosenX = THREE.MathUtils.clamp(bestKoi.x, -4.0, 4.0);
          chosenZ = THREE.MathUtils.clamp(bestKoi.z, -2.1, 2.1);
        }
      }

      const initYaw = Math.atan2(-(chosenZ - startZ), chosenX - startX);
      dogState.x = startX;
      dogState.y = 0.25;
      dogState.z = startZ;
      dogState.targetX = chosenX;
      dogState.targetZ = chosenZ;
      dogState.exitX = enterLeft ? 6.5 : -6.5;
      dogState.exitZ = (Math.random() - 0.5) * 2.4;
      dogState.yaw = initYaw;
      dogState.vx = Math.cos(initYaw) * 2.4;
      dogState.vz = -Math.sin(initYaw) * 2.4;

      dogRig.root.visible = true;
      dogRig.shadowMesh.visible = true;
      dogRig.root.position.set(dogState.x, dogState.y, dogState.z);
      dogRig.root.rotation.set(0, initYaw, 0);
      dogRig.root.scale.setScalar(0.96);
      dogRig.uniforms.uMouthOpen.value = 0;
      dogRig.uniforms.uSubmerge.value = 0;
      dogRig.uniforms.uOpacity.value = 1;
    };

    const scareKoiAround = (sx: number, sz: number, radius: number, powerMul: number) => {
      for (const k of koiActors) {
        const dx = k.x - sx;
        const dz = k.z - sz;
        const d = Math.hypot(dx, dz);
        if (d < radius) {
          const nx = d > 0.05 ? dx / d : Math.random() > 0.5 ? 1 : -1;
          const nz = d > 0.05 ? dz / d : 1;
          const boost = (1 - d / radius) * powerMul + 1.4;
          k.vx = nx * k.speedBase * boost;
          k.vz = nz * k.speedBase * boost;
          k.targetX = THREE.MathUtils.clamp(k.x + nx * 4.4, -4.7, 4.7);
          k.targetZ = THREE.MathUtils.clamp(k.z + nz * 3.4, -2.5, 2.65);
          k.startleTimer = Math.max(k.startleTimer, 2.05);
          k.turnTimer = 2.2;
        }
      }
    };

    // 8. Interactive Tap Handler: Tap Koi to Poke / Tap Pond Water to Feed
    const handlePondTap = (clientX: number, clientY: number) => {
      if (!interactionEnabledRef.current) return;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      _pointerNdc.set(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      );
      _raycaster.setFromCamera(_pointerNdc, camera);
      if (!_raycaster.ray.intersectPlane(_pondPlane, _hitPt)) return;

      const tapX = THREE.MathUtils.clamp(_hitPt.x, -4.8, 4.8);
      const tapZ = THREE.MathUtils.clamp(_hitPt.z, -2.7, 2.7);
      const tapMode = configRef.current.tapMode ?? 'smart';
      const theme = POND_THEMES[configRef.current.pondTheme] || POND_THEMES['zen-slate'];

      if (tapMode === 'dog') {
        const dCfg = dogConfigRef.current;
        const mode: 'scare' | 'eat' =
          dCfg.actionMode === 'mixed'
            ? (dogState.mixedToggle++ % 2 === 0 ? 'scare' : 'eat')
            : dCfg.actionMode;
        triggerDogDip(mode, tapX, tapZ);
        return;
      }

      // Detect if user tapped directly on a swimming Koi
      let hitKoi: KoiActor | null = null;
      let bestDistSq = Infinity;
      if (tapMode !== 'feed') {
        for (const k of koiActors) {
          const dx = k.x - tapX;
          const dz = k.z - tapZ;
          const dSq = dx * dx + dz * dz;
          const rad = k.rig.hitRadius * k.scale * 1.35;
          if (dSq < rad * rad && dSq < bestDistSq) {
            bestDistSq = dSq;
            hitKoi = k;
          }
        }
      }

      if (tapMode === 'poke' || (tapMode === 'smart' && hitKoi)) {
        // POKE / RIPPLE STARTLE!
        spawnRipple(tapX, tapZ, theme.rippleColor, 2.2, 1.25);

        if (hitKoi) {
          const fleeAng = Math.atan2(-(hitKoi.z - tapZ), hitKoi.x - tapX) + (Math.random() - 0.5) * 0.7;
          hitKoi.vx = Math.cos(fleeAng) * hitKoi.speedBase * 3.4;
          hitKoi.vz = -Math.sin(fleeAng) * hitKoi.speedBase * 3.4;
          hitKoi.targetX = THREE.MathUtils.clamp(hitKoi.x + Math.cos(fleeAng) * 3.4, -4.5, 4.5);
          hitKoi.targetZ = THREE.MathUtils.clamp(hitKoi.z - Math.sin(fleeAng) * 2.5, -2.5, 2.5);
          hitKoi.startleTimer = 1.4;
          hitKoi.turnTimer = 1.6;
        }

        // Gently startle nearby Koi within radius 2.8
        for (const other of koiActors) {
          if (other === hitKoi) continue;
          const dx = other.x - tapX;
          const dz = other.z - tapZ;
          const d = Math.hypot(dx, dz);
          if (d < 2.9 && d > 0.01) {
            const boost = (1 - d / 2.9) * 2.4 + 0.8;
            other.vx += (dx / d) * other.speedBase * boost;
            other.vz += (dz / d) * other.speedBase * boost;
            other.targetX = THREE.MathUtils.clamp(other.x + (dx / d) * 3.0, -4.5, 4.5);
            other.targetZ = THREE.MathUtils.clamp(other.z + (dz / d) * 2.2, -2.5, 2.5);
            other.startleTimer = Math.max(other.startleTimer, 1.05);
          }
        }
      } else {
        // FEED KOI RIGHT AT THE TAPPED SPOT!
        spawnFood(tapX, tapZ, 6);
      }
    };

    const applyTheme = () => {
      const cfg = configRef.current;
      const t = POND_THEMES[cfg.pondTheme] || POND_THEMES['zen-slate'];
      scene.background = new THREE.Color(t.bgHex);
      bedMat.color.setHex(t.bedTint);
      bedUniforms.uCausticColor.value.copy(t.causticColor);
      bedUniforms.uRipplesOn.value = cfg.ripples ? 1 : 0;
      waterGlazeMat.uniforms.uColor.value.copy(t.waterGlazeColor);
      waterGlazeMat.uniforms.uAlpha.value = t.waterGlazeAlpha;
      waterGlazeMat.uniforms.uRipplesOn.value = cfg.ripples ? 1 : 0;
      keyLight.color.setHex(t.keyColor);
      keyLight.intensity = t.keyIntensity;
      hemiLight.color.setHex(t.hemiSky);
      hemiLight.groundColor.setHex(t.hemiGround);
      hemiLight.intensity = t.hemiIntensity;
      pebblesGroup.visible = cfg.pebbles;
      dogRig.uniforms.uWaterTint.value.copy(t.causticColor);
    };

    rebuildKoiRef.current = rebuildKoi;
    rebuildBotanicalsRef.current = rebuildBotanicals;
    applyThemeRef.current = applyTheme;
    spawnFoodRef.current = spawnFood;
    triggerDogRef.current = triggerDogDip;
    handleTapRef.current = handlePondTap;

    applyTheme();
    rebuildBotanicals();
    rebuildKoi();

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const pointerTarget = { x: 0, z: 0 };
    const onPointerMove = (e: PointerEvent) => {
      pointerTarget.x = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 0.35;
      pointerTarget.z = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 0.22;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const resizeObserver = new ResizeObserver(() => {
      const w = Math.max(320, container.clientWidth);
      const h = Math.max(240, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;

      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const motionMul = reducedMotion ? 0.25 : 1;
      elapsed += dt * motionMul;

      const cfg = configRef.current;
      const theme = POND_THEMES[cfg.pondTheme] || POND_THEMES['zen-slate'];

      bedUniforms.uTime.value = elapsed;
      waterGlazeMat.uniforms.uTime.value = elapsed;

      // Subtle tranquil breathing parallax
      camera.position.x = THREE.MathUtils.damp(
        camera.position.x,
        pointerTarget.x + Math.sin(elapsed * 0.14) * 0.08,
        2.0,
        dt
      );
      camera.position.z = THREE.MathUtils.damp(
        camera.position.z,
        1.05 + pointerTarget.z + Math.cos(elapsed * 0.12) * 0.06,
        2.0,
        dt
      );
      camera.lookAt(0, -0.35, 0);

      // Gentle floating drift & bobbing of lotus pads & flowers
      if (activeBotanicals) {
        for (const f of activeBotanicals.floaters) {
          f.obj.position.x = f.baseX + Math.sin(elapsed * 0.45 + f.phase) * f.driftAmp;
          f.obj.position.z = f.baseZ + Math.cos(elapsed * 0.38 + f.phase) * f.driftAmp;
          f.obj.rotation.y = f.baseRotY + Math.sin(elapsed * 0.25 + f.phase) * 0.045;
          f.obj.rotation.z = Math.sin(elapsed * 0.65 + f.phase) * 0.018;
        }
      }

      // Update floating Koi food pellets
      for (let i = pellets.length - 1; i >= 0; i--) {
        const p = pellets[i];
        p.age += dt;
        p.phase += dt * 2.8;
        p.mesh.position.y = 0.015 + Math.sin(p.phase) * 0.012;
        if (p.eaten || p.age > 28) {
          foodGroup.remove(p.mesh);
          pellets.splice(i, 1);
        }
      }

      // Update expanding water ripples
      for (let i = waterRipples.length - 1; i >= 0; i--) {
        const rp = waterRipples[i];
        rp.age += dt;
        const prog = Math.min(1, rp.age / rp.duration);
        rp.mat.uniforms.uProgress.value = prog;
        const sc = 0.22 + prog * rp.maxScale;
        rp.mesh.scale.set(sc, 1, sc);
        if (rp.age >= rp.duration) {
          rippleGroup.remove(rp.mesh);
          rp.mat.dispose();
          waterRipples.splice(i, 1);
        }
      }

      // Pass 1: Update Graceful Top-Down Nishikigoi Steering + Predictive Avoidance + Integration
      const koiCount = koiActors.length;
      for (let i = 0; i < koiCount; i++) {
        const koi = koiActors[i];
        koi.turnTimer -= dt;
        koi.rippleCooldown -= dt;
        if (koi.startleTimer > 0) {
          koi.startleTimer = Math.max(0, koi.startleTimer - dt);
        }
        const isStartled = koi.startleTimer > 0;

        // Seek nearest floating food pellet if not startled
        let targetPellet: FloatingPellet | null = null;
        if (!isStartled && pellets.length > 0) {
          let bestD = 6.2;
          for (const p of pellets) {
            if (p.eaten) continue;
            const d = Math.hypot(p.x - koi.x, p.z - koi.z);
            if (d < bestD) {
              bestD = d;
              targetPellet = p;
            }
          }
        }

        if (targetPellet) {
          koi.targetX = targetPellet.x;
          koi.targetZ = targetPellet.z;
          const distToFood = Math.hypot(targetPellet.x - koi.x, targetPellet.z - koi.z);
          if (distToFood < 0.42 * koi.scale) {
            targetPellet.eaten = true;
            if (cfg.ripples) {
              spawnRipple(targetPellet.x, targetPellet.z, theme.rippleColor, 1.15, 0.9);
            }
          }
        } else if (!isStartled && (koi.turnTimer <= 0 || Math.hypot(koi.targetX - koi.x, koi.targetZ - koi.z) < 0.8)) {
          koi.targetX = (Math.random() - 0.5) * 8.6;
          koi.targetZ = (Math.random() - 0.5) * 4.8;
          koi.turnTimer = 3.4 + Math.random() * 5.2;
        }

        const dx = koi.targetX - koi.x;
        const dz = koi.targetZ - koi.z;
        const dist = Math.max(0.001, Math.hypot(dx, dz));
        const desiredSpeed = isStartled
          ? koi.speedBase * (1.38 + koi.startleTimer * 1.45)
          : targetPellet
            ? koi.speedBase * 1.75
            : koi.speedBase;

        let dvx = (dx / dist) * desiredSpeed;
        let dvz = (dz / dist) * desiredSpeed;
        let depthNudge = 0;

        // Smooth Predictive Koi-to-Koi Avoidance (curve sideways & glide over/under gracefully!)
        for (let j = 0; j < koiCount; j++) {
          if (i === j) continue;
          const other = koiActors[j];
          const verticalGap = Math.abs(koi.y - other.y);
          if (verticalGap > 0.42) continue;

          const minSepXZ = (koi.scale + other.scale) * 0.48;
          const senseRange = minSepXZ * 2.55;

          const cx = koi.x - other.x;
          const cz = koi.z - other.z;
          const cDistSq = cx * cx + cz * cz;

          const fx = cx + (koi.vx - other.vx) * 0.52;
          const fz = cz + (koi.vz - other.vz) * 0.52;
          const fDistSq = fx * fx + fz * fz;

          if (cDistSq < senseRange * senseRange || fDistSq < senseRange * senseRange) {
            const useFuture = fDistSq < cDistSq;
            const ox = useFuture ? fx : cx;
            const oz = useFuture ? fz : cz;
            const d = Math.max(0.06, Math.sqrt(useFuture ? fDistSq : cDistSq));
            const w = Math.pow(Math.max(0, 1 - d / senseRange), 1.6);
            const push = (1.95 + koi.speedBase * 1.25) * w;
            dvx += (ox / d) * push;
            dvz += (oz / d) * push;
            // Subtle vertical tier shift so passing Koi glide cleanly over/under if needed
            depthNudge += (i < j ? 0.14 : -0.14) * w;
          }
        }

        // Continuous underwater swimming dog evasion!
        if (dogState.active && dogState.y < 0.08 && koi !== dogState.targetKoi) {
          const ddx = koi.x - dogState.x;
          const ddz = koi.z - dogState.z;
          const dDog = Math.hypot(ddx, ddz);
          const dogRad = dogState.mode === 'scare' ? 3.7 : 2.2;
          if (dDog < dogRad && dDog > 0.05) {
            const fw = Math.pow(1 - dDog / dogRad, 1.35);
            const fp = (dogState.mode === 'scare' ? 4.4 : 2.3) * fw;
            dvx += (ddx / dDog) * fp;
            dvz += (ddz / dDog) * fp;
            if (dogState.mode === 'scare' && dDog < 2.8) {
              koi.startleTimer = Math.max(koi.startleTimer, 0.85);
            }
          }
        }

        const steerLambda = isStartled ? 4.6 : targetPellet ? 2.8 : 1.65;
        koi.vx = THREE.MathUtils.damp(koi.vx, dvx, steerLambda, dt);
        koi.vz = THREE.MathUtils.damp(koi.vz, dvz, steerLambda, dt);

        koi.x += koi.vx * dt * motionMul;
        koi.z += koi.vz * dt * motionMul;

        // Rise gracefully toward water surface when coming up to eat floating pellets!
        const targetY = THREE.MathUtils.clamp(
          (targetPellet ? -0.18 : koi.baseDepth + Math.sin(elapsed * 0.5 + koi.phase * 0.2) * 0.06) +
            depthNudge,
          -0.96,
          -0.14
        );
        koi.y = THREE.MathUtils.damp(koi.y, targetY, 2.5, dt);
      }

      // Pass 2: 2-Iteration Exact 3D Anisotropic Spine-Segment Zero-Clipping Resolution for Koi
      for (let iter = 0; iter < 2; iter++) {
        for (let i = 0; i < koiCount; i++) {
          const a = koiActors[i];
          const fAx = Math.cos(a.yaw);
          const fAz = -Math.sin(a.yaw);
          const halfA = 0.72 * a.scale;
          const radA = 0.43 * a.scale;

          for (let j = i + 1; j < koiCount; j++) {
            const b = koiActors[j];
            const halfB = 0.72 * b.scale;
            const radB = 0.43 * b.scale;
            const quickR = halfA + halfB + radA + radB;
            const cdx = a.x - b.x;
            const cdz = a.z - b.z;
            if (cdx * cdx + cdz * cdz > quickR * quickR) continue;

            const fBx = Math.cos(b.yaw);
            const fBz = -Math.sin(b.yaw);

            // yScale = 1.85 reflects Koi's sleek vertical height vs wider pectoral span
            computeSegmentSeparation(
              a.x - fAx * halfA,
              a.y,
              a.z - fAz * halfA,
              a.x + fAx * halfA,
              a.y,
              a.z + fAz * halfA,
              b.x - fBx * halfB,
              b.y,
              b.z - fBz * halfB,
              b.x + fBx * halfB,
              b.y,
              b.z + fBz * halfB,
              1.85,
              _koiSegRes
            );

            const minSep = radA + radB;
            if (_koiSegRes.distScaled < minSep) {
              const horizLen = Math.hypot(_koiSegRes.dx, _koiSegRes.dz);
              let nx: number;
              let nz: number;
              if (horizLen > 0.001) {
                nx = _koiSegRes.dx / horizLen;
                nz = _koiSegRes.dz / horizLen;
              } else {
                nx = Math.cos(i * 1.7);
                nz = Math.sin(i * 1.7);
              }
              const ny = _koiSegRes.distScaled > 0.001 ? _koiSegRes.dy / _koiSegRes.distScaled : 0;

              const pen = Math.min(minSep - _koiSegRes.distScaled, 0.32);
              const pushXZ = pen * 0.54;
              a.x += nx * pushXZ;
              a.z += nz * pushXZ;
              b.x -= nx * pushXZ;
              b.z -= nz * pushXZ;

              // Gently separate depth too when overlapping closely
              const pushY = ny * pen * 0.2;
              a.y = THREE.MathUtils.clamp(a.y + pushY, -0.96, -0.14);
              b.y = THREE.MathUtils.clamp(b.y - pushY, -0.96, -0.14);

              const relVn = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
              if (relVn < 0) {
                const imp = -relVn * 0.68;
                a.vx += nx * imp * 0.5;
                a.vz += nz * imp * 0.5;
                b.vx -= nx * imp * 0.5;
                b.vz -= nz * imp * 0.5;
              }
            }
          }
        }
      }

      // Pass 3: Pond Boundary Containment, Orientation, Floor Shadows & Continuous Serpentine Shaders
      for (let i = 0; i < koiCount; i++) {
        const koi = koiActors[i];
        const isStartled = koi.startleTimer > 0;

        // Occasional delicate surface ripple when Koi swims near the surface
        if (cfg.ripples && koi.y > -0.36 && koi.rippleCooldown <= 0 && waterRipples.length < 10) {
          spawnRipple(koi.x, koi.z, theme.rippleColor, 1.05, 1.35);
          koi.rippleCooldown = 4.2 + Math.random() * 5.5;
        }

        // Gentle soft pond boundary turns
        if (koi.x < -5.1) {
          koi.x = -5.1;
          koi.vx = Math.abs(koi.vx);
          koi.targetX = Math.abs(koi.targetX);
        } else if (koi.x > 5.1) {
          koi.x = 5.1;
          koi.vx = -Math.abs(koi.vx);
          koi.targetX = -Math.abs(koi.targetX);
        }
        if (koi.z < -2.95) {
          koi.z = -2.95;
          koi.vz = Math.abs(koi.vz);
          koi.targetZ = Math.abs(koi.targetZ);
        } else if (koi.z > 2.95) {
          koi.z = 2.95;
          koi.vz = -Math.abs(koi.vz);
          koi.targetZ = -Math.abs(koi.targetZ);
        }

        const speedMag = Math.hypot(koi.vx, koi.vz);
        if (speedMag > 0.04) {
          const desiredYaw = Math.atan2(-koi.vz, koi.vx);
          const delta = shortestAngleDiff(koi.yaw, desiredYaw);
          koi.yaw += delta * (1 - Math.exp(-(isStartled ? 8.2 : 3.6) * dt));
        }

        koi.rig.root.position.set(koi.x, koi.y, koi.z);
        koi.rig.root.rotation.y = koi.yaw;

        // Soft floor shadow tracks Koi with depth-proportional offset
        const depthOffset = (koi.y + 1.25) * 0.28;
        koi.rig.shadowMesh.position.set(koi.x + depthOffset, -1.22, koi.z + depthOffset * 1.15);
        koi.rig.shadowMesh.rotation.y = koi.yaw;

        // Drive serpentine Nishikigoi S-curve body undulation & flowing fins
        const swimFreq = isStartled ? 11.5 + speedMag * 4.5 : 3.2 + speedMag * 3.8;
        koi.phase += dt * motionMul * swimFreq;
        koi.rig.swimUniforms.uSwimPhase.value = koi.phase;
        koi.rig.swimUniforms.uSwimAmp.value = isStartled
          ? 1.45
          : THREE.MathUtils.clamp(0.72 + speedMag * 0.3, 0.7, 1.28);

        koi.rig.pecLeft.rotation.y = Math.sin(koi.phase * 0.72) * 0.22;
        koi.rig.pecRight.rotation.y = -Math.sin(koi.phase * 0.72) * 0.22;
      }

      // Respawn any playfully eaten Koi gracefully from the far pond edge
      for (let i = pendingRespawns.length - 1; i >= 0; i--) {
        pendingRespawns[i].timer -= dt;
        if (pendingRespawns[i].timer <= 0) {
          const item = pendingRespawns.splice(i, 1)[0];
          spawnSingleKoi(item.variety, true);
        }
      }

      // Auto-visit timer & Full-Body Underwater Swimming Pomeranian Choreography!
      const dCfg = dogConfigRef.current;
      dogRig.uniforms.uTime.value = elapsed;

      if (!dogState.active && dCfg.enabled && dCfg.autoVisit) {
        dogState.autoTimer -= dt;
        if (dogState.autoTimer <= 0) {
          const mode: 'scare' | 'eat' =
            dCfg.actionMode === 'mixed'
              ? (dogState.mixedToggle++ % 2 === 0 ? 'scare' : 'eat')
              : dCfg.actionMode;
          triggerDogDip(mode);
          dogState.autoTimer = dCfg.visitIntervalSec * (0.85 + Math.random() * 0.35);
        }
      }

      if (dogState.active) {
        dogState.timer += dt;
        const t = dogState.timer;
        const exitStart = dogState.duration - 1.3;

        let desiredY = -0.24;
        let desiredMouth = 0;
        let desiredScale = 0.96;
        let desiredSubmerge = 1.0;
        let desiredOpacity = 1;

        if (t < 0.85) {
          // Phase 1: Dive into the Koi pond from the bank!
          const p = THREE.MathUtils.smoothstep(t, 0, 0.85);
          desiredY = THREE.MathUtils.lerp(0.28, -0.24, p);
          desiredSubmerge = p;
          desiredOpacity = THREE.MathUtils.smoothstep(t, 0, 0.22);
          dogState.swimPhase += dt * 11.5;

          const dx = dogState.targetX - dogState.x;
          const dz = dogState.targetZ - dogState.z;
          const dist = Math.max(0.01, Math.hypot(dx, dz));
          dogState.vx = THREE.MathUtils.damp(dogState.vx, (dx / dist) * 2.8, 3.6, dt);
          dogState.vz = THREE.MathUtils.damp(dogState.vz, (dz / dist) * 2.8, 3.6, dt);

          if (t >= 0.32 && !dogState.splashedIn) {
            dogState.splashedIn = true;
            spawnRipple(dogState.x, dogState.z, theme.rippleColor, 2.5, 1.35);
            spawnRipple(dogState.x + Math.cos(dogState.yaw) * 0.4, dogState.z - Math.sin(dogState.yaw) * 0.4, theme.rippleColor, 1.75, 1.1);
            if (dCfg.soundEffects) playDogWaterSfx('splash');
          }
        } else if (t < exitStart) {
          // Phase 2: Full-Body Underwater Doggy-Paddle Patrol (Scare or Eat Koi!)
          desiredY = -0.25 + Math.sin(t * 4.5) * 0.03;
          desiredSubmerge = 1.0;
          dogState.swimPhase += dt * (dogState.mode === 'eat' ? 14.5 : 13.2);

          // Expanding underwater swimming wake ripples
          dogState.wakeCooldown -= dt;
          if (cfg.ripples && dogState.wakeCooldown <= 0 && waterRipples.length < 14) {
            dogState.wakeCooldown = 0.34;
            spawnRipple(
              dogState.x - Math.cos(dogState.yaw) * 0.55,
              dogState.z + Math.sin(dogState.yaw) * 0.55,
              theme.rippleColor,
              1.35,
              1.1
            );
          }

          if (dogState.mode === 'scare') {
            if (koiActors.length > 0 && (!dogState.targetKoi || !koiActors.includes(dogState.targetKoi))) {
              dogState.targetKoi = koiActors[Math.floor(Math.random() * koiActors.length)];
            }
            if (dogState.targetKoi && koiActors.includes(dogState.targetKoi)) {
              dogState.targetX = THREE.MathUtils.clamp(dogState.targetKoi.x, -4.1, 4.1);
              dogState.targetZ = THREE.MathUtils.clamp(dogState.targetKoi.z, -2.1, 2.1);
            }

            const dx = dogState.targetX - dogState.x;
            const dz = dogState.targetZ - dogState.z;
            const dist = Math.max(0.01, Math.hypot(dx, dz));
            const speed = 2.75;
            dogState.vx = THREE.MathUtils.damp(dogState.vx, (dx / dist) * speed, 3.6, dt);
            dogState.vz = THREE.MathUtils.damp(dogState.vz, (dz / dist) * speed, 3.6, dt);

            const barkPulse = Math.abs(t - (dogState.nextBarkTime - 0.1)) < 0.38;
            desiredMouth = barkPulse ? 1.0 : 0.15;
            desiredScale = barkPulse ? 1.04 : 0.96;

            if (t >= dogState.nextBarkTime && dogState.barkCount < 2) {
              dogState.barkCount++;
              dogState.nextBarkTime = t + 1.55;
              const noseX = dogState.x + Math.cos(dogState.yaw) * 0.95;
              const noseZ = dogState.z - Math.sin(dogState.yaw) * 0.95;
              spawnRipple(noseX, noseZ, theme.rippleColor, 3.25, 1.45);
              spawnRipple(dogState.x, dogState.z, theme.rippleColor, 2.25, 1.15);
              scareKoiAround(noseX, noseZ, 5.4, 3.6);
              if (dCfg.soundEffects) playDogWaterSfx('bark');
              dogState.targetKoi = null;
              dogState.targetX = dogState.x > 0 ? -3.1 : 3.1;
              dogState.targetZ = (Math.random() - 0.5) * 2.8;
            }
          } else {
            // EAT MODE: Hunt & lunge underwater to catch a Koi!
            if (!dogState.caughtKoi) {
              if (!dogState.targetKoi || !koiActors.includes(dogState.targetKoi)) {
                if (koiActors.length > 0) {
                  let best = koiActors[0];
                  let bestD = Infinity;
                  for (const k of koiActors) {
                    const d = Math.hypot(k.x - dogState.x, k.z - dogState.z);
                    if (d < bestD) {
                      bestD = d;
                      best = k;
                    }
                  }
                  dogState.targetKoi = best;
                }
              }

              if (dogState.targetKoi) {
                dogState.targetX = THREE.MathUtils.clamp(dogState.targetKoi.x, -4.4, 4.4);
                dogState.targetZ = THREE.MathUtils.clamp(dogState.targetKoi.z, -2.3, 2.3);
              }

              const dx = dogState.targetX - dogState.x;
              const dz = dogState.targetZ - dogState.z;
              const dist = Math.max(0.01, Math.hypot(dx, dz));
              const chaseSpeed = 3.25;
              dogState.vx = THREE.MathUtils.damp(dogState.vx, (dx / dist) * chaseSpeed, 4.4, dt);
              dogState.vz = THREE.MathUtils.damp(dogState.vz, (dz / dist) * chaseSpeed, 4.4, dt);

              const noseX = dogState.x + Math.cos(dogState.yaw) * 0.92;
              const noseZ = dogState.z - Math.sin(dogState.yaw) * 0.92;
              const noseDist = dogState.targetKoi
                ? Math.hypot(dogState.targetKoi.x - noseX, dogState.targetKoi.z - noseZ)
                : dist;
              desiredMouth = noseDist < 1.9 ? 1.0 : 0.25;
              desiredScale = noseDist < 1.6 ? 1.05 : 0.97;

              if (t > 1.25) {
                let victimIdx = -1;
                let bestD = 1.15;
                for (let i = 0; i < koiActors.length; i++) {
                  const d = Math.hypot(koiActors[i].x - noseX, koiActors[i].z - noseZ);
                  if (d < bestD) {
                    bestD = d;
                    victimIdx = i;
                  }
                }
                if (victimIdx !== -1) {
                  dogState.caughtKoi = true;
                  dogState.targetKoi = null;
                  const victim = koiActors.splice(victimIdx, 1)[0];
                  const victimVariety = victim.rig.variety;
                  koiGroup.remove(victim.rig.root);
                  shadowGroup.remove(victim.rig.shadowMesh);
                  disposeTree(victim.rig.root);
                  victim.rig.shadowMesh.geometry.dispose();
                  (victim.rig.shadowMesh.material as THREE.Material).dispose();

                  spawnRipple(victim.x, victim.z, theme.rippleColor, 3.15, 1.4);
                  spawnRipple(noseX, noseZ, 0xffe4a8, 2.25, 1.15);
                  scareKoiAround(noseX, noseZ, 4.9, 3.2);
                  if (dCfg.soundEffects) playDogWaterSfx('chomp');
                  onDogCatchRef.current?.();
                  pendingRespawns.push({ timer: 3.6, variety: victimVariety });
                }
              }
            } else {
              // Happy victory paddle toward the far bank
              const dx = dogState.exitX - dogState.x;
              const dz = dogState.exitZ - dogState.z;
              const dist = Math.max(0.01, Math.hypot(dx, dz));
              dogState.vx = THREE.MathUtils.damp(dogState.vx, (dx / dist) * 2.2, 3.2, dt);
              dogState.vz = THREE.MathUtils.damp(dogState.vz, (dz / dist) * 2.2, 3.2, dt);
              desiredMouth = 0.1;
            }
          }
        } else if (t < dogState.duration) {
          // Phase 3: Paddle smoothly out past the far pond edge
          const p = THREE.MathUtils.smoothstep(t, exitStart, dogState.duration);
          const dx = dogState.exitX - dogState.x;
          const dz = dogState.exitZ - dogState.z;
          const dist = Math.max(0.01, Math.hypot(dx, dz));
          dogState.vx = THREE.MathUtils.damp(dogState.vx, (dx / dist) * 3.1, 3.8, dt);
          dogState.vz = THREE.MathUtils.damp(dogState.vz, (dz / dist) * 3.1, 3.8, dt);
          dogState.swimPhase += dt * 11.5;
          desiredY = THREE.MathUtils.lerp(-0.24, 0.2, p);
          desiredSubmerge = 1 - p * 0.85;
          desiredOpacity = 1 - THREE.MathUtils.smoothstep(p, 0.55, 1.0);
        } else {
          dogState.active = false;
          dogRig.root.visible = false;
          dogRig.shadowMesh.visible = false;
        }

        if (dogState.active) {
          dogState.x += dogState.vx * dt * motionMul;
          dogState.z += dogState.vz * dt * motionMul;
          dogState.y = THREE.MathUtils.damp(dogState.y, desiredY, 5.5, dt);

          const spd = Math.hypot(dogState.vx, dogState.vz);
          if (spd > 0.08) {
            const desiredYaw = Math.atan2(-dogState.vz, dogState.vx);
            const diff = shortestAngleDiff(dogState.yaw, desiredYaw);
            dogState.yaw += diff * (1 - Math.exp(-5.4 * dt));
          }

          dogRig.root.position.set(dogState.x, dogState.y, dogState.z);
          dogRig.root.rotation.set(0, dogState.yaw, Math.sin(dogState.swimPhase * 0.5) * 0.04);
          const scNow = THREE.MathUtils.damp(dogRig.root.scale.x, desiredScale, 6.0, dt);
          dogRig.root.scale.setScalar(scNow);

          // Grounded underwater shadow on the pond bed beneath the swimming dog!
          const dogDepthOffset = (dogState.y + 1.25) * 0.28;
          dogRig.shadowMesh.position.set(
            dogState.x + dogDepthOffset,
            -1.21,
            dogState.z + dogDepthOffset * 1.15
          );
          dogRig.shadowMesh.rotation.y = dogState.yaw;
          dogRig.shadowMesh.scale.setScalar(scNow);

          dogRig.uniforms.uSwimPhase.value = dogState.swimPhase;
          dogRig.uniforms.uMouthOpen.value = THREE.MathUtils.damp(
            dogRig.uniforms.uMouthOpen.value,
            desiredMouth,
            10.0,
            dt
          );
          dogRig.uniforms.uSubmerge.value = THREE.MathUtils.damp(
            dogRig.uniforms.uSubmerge.value,
            desiredSubmerge,
            7.5,
            dt
          );
          dogRig.uniforms.uOpacity.value = desiredOpacity;
        }
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('pointermove', onPointerMove);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      rebuildKoiRef.current = null;
      rebuildBotanicalsRef.current = null;
      applyThemeRef.current = null;
      spawnFoodRef.current = null;
      triggerDogRef.current = null;
      handleTapRef.current = null;

      dogRig.dispose();

      for (const rp of waterRipples) {
        rp.mat.dispose();
      }
      rippleGeo.dispose();

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
          else m.material?.dispose();
        }
      });

      foodGeo.dispose();
      foodMat.dispose();
      textures.dispose();
      envTarget.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglError) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-b from-[#1E2A2E] to-[#0E1416] p-8 text-center">
        <p className="font-serif text-2xl text-[#F4EFE6]">Hồ cá Koi 3D</p>
        <p className="mt-2 text-sm text-[#A39B8F] max-w-md">
          Thiết bị hiện tại chưa bật tăng tốc đồ họa WebGL để hiển thị hồ cá Koi 3D.
        </p>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      onPointerDown={(e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        handleTapRef.current?.(e.clientX, e.clientY);
      }}
      aria-label="Hồ cá Koi 3D chuyển động — chạm vào nước để thả thức ăn hoặc chạm vào cá để tương tác"
      className={`w-full h-full overflow-hidden ${brightnessClass}`}
    />
  );
};
