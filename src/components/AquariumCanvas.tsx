import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  AquariumConfig,
  DogConfig,
  DogTrigger,
  FishSpeciesId,
  WaterThemeId,
} from '../types';
import { createAquariumTextures } from '../aquarium3d/textures';
import {
  createAquaticPlants,
  createCoralReefs,
  createEmeraldMossMound,
  createFishModel,
  createLiveReefRocks,
  FishRig,
  getCoralSetVisible,
  getSandFloorHeight,
} from '../aquarium3d/builders';
import {
  applyCausticsToMaterial,
  createBubbleMaterial,
  createGodRayMaterial,
  createPhotorealReefBackdropMaterial,
  createTapRippleMaterial,
  createWaterSurfaceMaterial,
  SharedCausticUniforms,
} from '../aquarium3d/shaders';
import { createPomeranianSwimRig, playDogWaterSfx } from '../dog3d/pomeranianDip';
import { computeSegmentSeparation, SegmentSeparationResult } from '../utils/fishAvoidance';

interface AquariumCanvasProps {
  config: AquariumConfig;
  dog: DogConfig;
  dogTrigger: DogTrigger | null;
  brightnessClass: string;
  feedCounter: number;
  interactionEnabled?: boolean;
  onAquariumInteract?: (action: 'poke' | 'feed') => void;
  onDogCatch?: () => void;
}

interface WaterTheme3D {
  bgHex: number;
  fogHex: number;
  fogDensity: number;
  keyColor: number;
  keyIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  rimColor: number;
  rimIntensity: number;
  backdropTint: THREE.Color;
  backdropBrightness: number;
  nightMix: number;
  surfaceDeep: THREE.Color;
  surfaceBright: THREE.Color;
  surfaceSpec: THREE.Color;
  causticColor: THREE.Color;
  causticStrength: number;
  rayColor: number;
  rayOpacity: number;
  bubbleTint: THREE.Color;
  moteColor: number;
}

const REEF_BACKDROP_URL = '/src/assets/images/aquarium_lush_emerald_backdrop_1795685181087.jpg';

const THEMES_3D: Record<WaterThemeId, WaterTheme3D> = {
  lagoon: {
    bgHex: 0x168db5,
    fogHex: 0x1ba2cc,
    fogDensity: 0.011,
    keyColor: 0xfffef8,
    keyIntensity: 2.95,
    hemiSky: 0xa2f2ff,
    hemiGround: 0xede6d6,
    hemiIntensity: 1.75,
    rimColor: 0x86efff,
    rimIntensity: 1.25,
    backdropTint: new THREE.Color(0xffffff),
    backdropBrightness: 1.04,
    nightMix: 0.0,
    surfaceDeep: new THREE.Color(0x1692b8),
    surfaceBright: new THREE.Color(0xcefaff),
    surfaceSpec: new THREE.Color(0xffffff),
    causticColor: new THREE.Color(0xc8fbff),
    causticStrength: 0.42,
    rayColor: 0xd8fcff,
    rayOpacity: 0.13,
    bubbleTint: new THREE.Color(0xe6fcff),
    moteColor: 0xe6fbff,
  },
  'deep-reef': {
    bgHex: 0x093b5c,
    fogHex: 0x0a466b,
    fogDensity: 0.022,
    keyColor: 0xe2f6ff,
    keyIntensity: 2.65,
    hemiSky: 0x5cc7eb,
    hemiGround: 0x8ca2a8,
    hemiIntensity: 1.45,
    rimColor: 0x45c8f0,
    rimIntensity: 1.25,
    backdropTint: new THREE.Color(0x7cc8eb),
    backdropBrightness: 0.84,
    nightMix: 0.12,
    surfaceDeep: new THREE.Color(0x0b4c73),
    surfaceBright: new THREE.Color(0x98eeff),
    surfaceSpec: new THREE.Color(0xe8fbff),
    causticColor: new THREE.Color(0x88ebff),
    causticStrength: 0.36,
    rayColor: 0x9eedff,
    rayOpacity: 0.11,
    bubbleTint: new THREE.Color(0xc4f4ff),
    moteColor: 0xbaf2ff,
  },
  twilight: {
    bgHex: 0x16364d,
    fogHex: 0x193c54,
    fogDensity: 0.022,
    keyColor: 0xffe0b8,
    keyIntensity: 2.55,
    hemiSky: 0x8db2cf,
    hemiGround: 0x7c746a,
    hemiIntensity: 1.32,
    rimColor: 0xffb36b,
    rimIntensity: 1.35,
    backdropTint: new THREE.Color(0xe8c4a6),
    backdropBrightness: 0.78,
    nightMix: 0.08,
    surfaceDeep: new THREE.Color(0x234c6b),
    surfaceBright: new THREE.Color(0xffd9ad),
    surfaceSpec: new THREE.Color(0xfff1de),
    causticColor: new THREE.Color(0xffd8a8),
    causticStrength: 0.34,
    rayColor: 0xffe0b5,
    rayOpacity: 0.11,
    bubbleTint: new THREE.Color(0xffe8cc),
    moteColor: 0xffe6c7,
  },
  bioluminescent: {
    bgHex: 0x031424,
    fogHex: 0x041a2e,
    fogDensity: 0.036,
    keyColor: 0x7af5eb,
    keyIntensity: 2.05,
    hemiSky: 0x2692a6,
    hemiGround: 0x1a3342,
    hemiIntensity: 1.05,
    rimColor: 0x4ef7e2,
    rimIntensity: 1.55,
    backdropTint: new THREE.Color(0x6cd8e8),
    backdropBrightness: 0.56,
    nightMix: 0.72,
    surfaceDeep: new THREE.Color(0x062a42),
    surfaceBright: new THREE.Color(0x62fff2),
    surfaceSpec: new THREE.Color(0xc2fffa),
    causticColor: new THREE.Color(0x52f7ea),
    causticStrength: 0.3,
    rayColor: 0x58f7ec,
    rayOpacity: 0.09,
    bubbleTint: new THREE.Color(0x7efff4),
    moteColor: 0x70fff2,
  },
};

interface FishActor {
  rig: FishRig;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  target: THREE.Vector3;
  speedBase: number;
  phase: number;
  scale: number;
  turnTimer: number;
  schoolGroup: number;
  bankAngle: number;
  startleTimer: number;
  curiousTimer: number;
}

interface FoodPellet {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vy: number;
  phase: number;
  eaten: boolean;
}

interface BubbleActor {
  pos: THREE.Vector3;
  speed: number;
  scale: number;
  phase: number;
  ventIndex: number;
}

interface BurstBubble {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  scale: number;
  life: number;
  maxLife: number;
}

interface TapRipple {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  age: number;
  duration: number;
  maxScale: number;
}

// Pre-allocated zero-GC scratch math objects
const _dir = new THREE.Vector3();
const _desired = new THREE.Vector3();
const _schoolCenter = new THREE.Vector3();
const _targetQuat = new THREE.Quaternion();
const _bankQuat = new THREE.Quaternion();
const _lookMat = new THREE.Matrix4();
const _upVec = new THREE.Vector3(0, 1, 0);
const _forwardLocal = new THREE.Vector3(1, 0, 0);
const _dummy = new THREE.Object3D();
const _zeroVec = new THREE.Vector3(0, 0, 0);
const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();
const _tapPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0.15);
const _tapHitPoint = new THREE.Vector3();
const _fleeDir = new THREE.Vector3();
const _avoidForce = new THREE.Vector3();
const _segRes: SegmentSeparationResult = { dx: 0, dy: 0, dz: 0, distScaled: 0, s: 0, t: 0 };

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

export const AquariumCanvas: React.FC<AquariumCanvasProps> = ({
  config,
  dog,
  dogTrigger,
  brightnessClass,
  feedCounter,
  interactionEnabled = true,
  onAquariumInteract,
  onDogCatch,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const configRef = useRef<AquariumConfig>(config);
  const dogConfigRef = useRef<DogConfig>(dog);
  const interactionEnabledRef = useRef<boolean>(interactionEnabled);
  const onInteractRef = useRef(onAquariumInteract);
  const onDogCatchRef = useRef(onDogCatch);

  const rebuildFishRef = useRef<(() => void) | null>(null);
  const spawnFoodRef = useRef<((origin?: THREE.Vector3, count?: number) => void) | null>(null);
  const applyThemeRef = useRef<(() => void) | null>(null);
  const triggerDogRef = useRef<((mode: 'scare' | 'eat', targetX?: number) => void) | null>(null);
  const handleTapRef = useRef<((clientX: number, clientY: number) => void) | null>(null);
  const lastDogTriggerIdRef = useRef<number>(0);
  const [webglError, setWebglError] = useState(false);

  configRef.current = config;
  dogConfigRef.current = dog;
  interactionEnabledRef.current = interactionEnabled;
  onInteractRef.current = onAquariumInteract;
  onDogCatchRef.current = onDogCatch;

  // React to fish species / density changes without tearing down WebGL context
  useEffect(() => {
    rebuildFishRef.current?.();
  }, [config.species, config.fishDensity]);

  // React to theme / coral / plant visibility changes smoothly
  useEffect(() => {
    applyThemeRef.current?.();
  }, [
    config.waterTheme,
    config.corals,
    config.plantStyle,
    config.bubbles,
    config.caustics,
  ]);

  // React to toolbar/drawer feeding button
  useEffect(() => {
    if (feedCounter > 0) {
      spawnFoodRef.current?.();
    }
  }, [feedCounter]);

  // React to Pomeranian dog dip trigger
  useEffect(() => {
    if (dogTrigger && dogTrigger.id !== lastDogTriggerIdRef.current) {
      lastDogTriggerIdRef.current = dogTrigger.id;
      const tx = dogTrigger.xNorm !== undefined ? dogTrigger.xNorm * 3.8 : undefined;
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
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const initW = Math.max(320, container.clientWidth);
    const initH = Math.max(240, container.clientHeight);
    renderer.setSize(initW, initH);
    renderer.domElement.className = 'block w-full h-full touch-manipulation cursor-pointer';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    const onContextRestored = () => {
      setWebglError(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    // Scene & Studio Environment Map for wet glossy fish scales and glass refraction
    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    // Camera framed straight into the built-in wall aquarium glass window
    const camera = new THREE.PerspectiveCamera(42, initW / initH, 0.1, 45);
    camera.position.set(0, 0.12, 7.6);
    camera.lookAt(0, -0.08, -0.8);

    // Bright Aquarium Reef LED 3-Point Lighting + Crisp White-Sand Upward Bounce
    const keyLight = new THREE.DirectionalLight(0xfffef8, 2.95);
    keyLight.position.set(1.4, 7.5, 3.6);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 18;
    keyLight.shadow.camera.left = -7;
    keyLight.shadow.camera.right = 7;
    keyLight.shadow.camera.top = 5;
    keyLight.shadow.camera.bottom = -5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.022;
    scene.add(keyLight);

    // White coral sand bounces sunlight upward onto fish bellies — key to photographic realism!
    const hemiLight = new THREE.HemisphereLight(0xa2f2ff, 0xede6d6, 1.75);
    scene.add(hemiLight);

    const rimLight = new THREE.PointLight(0x86efff, 1.25, 24, 1.2);
    rimLight.position.set(-2.8, 2.8, -2.2);
    scene.add(rimLight);

    // Soft front-fill LED so close-up swimming fish show razor-sharp colorful scale detail
    const frontFill = new THREE.DirectionalLight(0xdff8ff, 0.72);
    frontFill.position.set(-1.5, 1.2, 6.5);
    scene.add(frontFill);

    // High-resolution procedural PBR textures + shared world-space caustics uniforms
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const textures = createAquariumTextures(maxAniso);

    const sharedCaustics: SharedCausticUniforms = {
      uTime: { value: 0 },
      uCurrent: { value: 0 },
      uCausticColor: { value: new THREE.Color(0xc8fbff) },
      uCausticStrength: { value: 0.42 },
    };

    // 1. Photorealistic 3D Coral Reef Aquarium Backdrop Panorama (live wave shimmer + caustics)
    const backdropZ = -4.25;
    const backdropMat = createPhotorealReefBackdropMaterial();
    const backdropGeo = new THREE.PlaneGeometry(1, 1, 1, 1);
    const backdropMesh = new THREE.Mesh(backdropGeo, backdropMat);
    backdropMesh.position.set(0, 0.02, backdropZ);
    backdropMesh.renderOrder = -2;
    scene.add(backdropMesh);

    let backdropTexture: THREE.Texture | null = null;
    const imgAspectRef = { value: 16 / 9 };

    const updateBackdropFit = (viewW: number, viewH: number) => {
      const dist = camera.position.z - backdropZ;
      const vFovRad = THREE.MathUtils.degToRad(camera.fov);
      // Slight overscan (1.1) so gentle camera parallax never reveals edges
      const planeH = 2 * Math.tan(vFovRad / 2) * dist * 1.1;
      const viewAspect = viewW / Math.max(1, viewH);
      const planeW = planeH * viewAspect;
      backdropMesh.scale.set(planeW, planeH, 1);

      const imgAspect = imgAspectRef.value;
      if (viewAspect > imgAspect) {
        const sy = imgAspect / viewAspect;
        backdropMat.uniforms.uUvScale.value.set(1, sy);
        backdropMat.uniforms.uUvOffset.value.set(0, (1 - sy) * 0.5);
      } else {
        const sx = viewAspect / imgAspect;
        backdropMat.uniforms.uUvScale.value.set(sx, 1);
        backdropMat.uniforms.uUvOffset.value.set((1 - sx) * 0.5, 0);
      }
    };
    updateBackdropFit(initW, initH);

    const texLoader = new THREE.TextureLoader();
    texLoader.load(
      REEF_BACKDROP_URL,
      (loaded) => {
        if (disposed) {
          loaded.dispose();
          return;
        }
        loaded.colorSpace = THREE.SRGBColorSpace;
        loaded.anisotropy = maxAniso;
        loaded.minFilter = THREE.LinearMipmapLinearFilter;
        loaded.magFilter = THREE.LinearFilter;
        backdropTexture = loaded;
        if (loaded.image && loaded.image.width && loaded.image.height) {
          imgAspectRef.value = loaded.image.width / loaded.image.height;
          updateBackdropFit(container.clientWidth, container.clientHeight);
        }
        backdropMat.uniforms.uMap.value = loaded;
        backdropMat.uniforms.uHasMap.value = 1;
      },
      undefined,
      () => {
        // Fallback stays smoothly rendered by procedural ocean gradient inside backdropMat
      }
    );

    // 2. Foreground White Aragonite Sand Apron (subtle feathered foreground floor catching shadows & caustics)
    const sandGeo = new THREE.PlaneGeometry(16, 4.4, 56, 20);
    sandGeo.rotateX(-Math.PI / 2);
    const sPos = sandGeo.attributes.position;
    for (let i = 0; i < sPos.count; i++) {
      const x = sPos.getX(i);
      const z = sPos.getZ(i) + 1.05;
      sPos.setY(i, getSandFloorHeight(x, z) - 0.12);
    }
    sandGeo.computeVertexNormals();

    const sandMat = new THREE.MeshStandardMaterial({
      map: textures.sandMap,
      bumpMap: textures.sandBump,
      bumpScale: 0.05,
      color: 0xf7f4ec,
      roughness: 0.88,
      metalness: 0.02,
      transparent: true,
      opacity: 0.72,
    });
    applyCausticsToMaterial(sandMat, sharedCaustics, 1.0);
    const sandMesh = new THREE.Mesh(sandGeo, sandMat);
    sandMesh.position.set(0, -0.1, 1.05);
    sandMesh.receiveShadow = true;
    scene.add(sandMesh);

    // 3. Photorealistic Rippling Underside Water Surface (Snell's Window + Fresnel TIR Silver Mirror)
    const waterSurfaceMat = createWaterSurfaceMaterial();
    const surfaceGeo = new THREE.PlaneGeometry(18, 8.5, 76, 44);
    surfaceGeo.rotateX(Math.PI / 2);
    const surfaceMesh = new THREE.Mesh(surfaceGeo, waterSurfaceMat);
    surfaceMesh.position.set(0, 2.74, -0.35);
    scene.add(surfaceMesh);

    // Subtle front-glass top water-meniscus luminous shimmer line
    const meniscusGeo = new THREE.PlaneGeometry(14.5, 0.09);
    const meniscusMat = new THREE.MeshBasicMaterial({
      color: 0xd8fcff,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const meniscusMesh = new THREE.Mesh(meniscusGeo, meniscusMat);
    meniscusMesh.position.set(0, 2.68, 2.1);
    scene.add(meniscusMesh);

    // 4. Layered Volumetric Underwater God Rays (8 staggered caustic sunbeams)
    const raysGroup = new THREE.Group();
    const rayMat = createGodRayMaterial();
    const rayMeshes: { mesh: THREE.Mesh; baseX: number; phase: number }[] = [];
    for (let i = 0; i < 8; i++) {
      const rayGeo = new THREE.PlaneGeometry(1.45 + (i % 3) * 0.55, 6.4);
      const mesh = new THREE.Mesh(rayGeo, rayMat);
      const baseX = -4.8 + i * 1.38;
      mesh.position.set(baseX, 0.45, -2.0 - (i % 3) * 0.55);
      mesh.rotation.z = -0.15 + (i - 3.5) * 0.045;
      raysGroup.add(mesh);
      rayMeshes.push({ mesh, baseX, phase: i * 1.15 });
    }
    scene.add(raysGroup);

    // 5. Foreground 3D Corals & Lush Swaying Aquatic Plants (depth parallax framing the photoreal reef)
    const liveRocks = createLiveReefRocks(textures, sharedCaustics);
    // Position subtle rock mounds slightly lower/wider so photographic reef & starfish stay crisp
    liveRocks.position.set(0, -0.52, -0.45);
    liveRocks.scale.set(1.08, 0.65, 0.85);
    scene.add(liveRocks);

    const coralSets = createCoralReefs(textures, sharedCaustics);
    coralSets.staghorn.position.set(0, -0.22, 0.35);
    coralSets.brain.position.set(0, -0.28, 0.45);
    coralSets.seafan.position.set(0, -0.25, 0.2);
    coralSets.anemone.position.set(0, -0.18, 0.55);
    scene.add(coralSets.staghorn, coralSets.brain, coralSets.seafan, coralSets.anemone);

    const plantSets = createAquaticPlants();
    plantSets.kelpGroup.position.set(0, -0.15, 0.35);
    plantSets.seagrassGroup.position.set(0, -0.24, 0.45);
    scene.add(plantSets.kelpGroup, plantSets.seagrassGroup);

    // 5b. True 3D Glowing Emerald Moss & Hairgrass Dome in Midground (fish swim both behind & in front!)
    const emeraldMound = createEmeraldMossMound(textures, sharedCaustics);
    emeraldMound.group.position.set(0, -0.14, 0.15);
    scene.add(emeraldMound.group);

    // 6. Instanced Photorealistic Fresnel-Rimmed Glassy Oxygen Bubbles (large hero crystal bubbles + fine streams)
    const ambientBubbleCount = 78;
    const maxBurstBubbles = 56;
    const totalBubbleSlots = ambientBubbleCount + maxBurstBubbles;
    const bubbleGeo = new THREE.SphereGeometry(1, 18, 14);
    const bubbleMat = createBubbleMaterial();
    const bubbleInst = new THREE.InstancedMesh(bubbleGeo, bubbleMat, totalBubbleSlots);
    bubbleInst.frustumCulled = false;
    bubbleInst.renderOrder = 5;
    scene.add(bubbleInst);

    const bubbleVents: [number, number][] = [
      [-4.2, -1.2],
      [-2.1, 0.35],
      [0.0, -0.45],
      [2.2, 0.25],
      [4.2, -1.1],
    ];
    const bubbles: BubbleActor[] = Array.from({ length: ambientBubbleCount }, (_, i) => {
      const vent = bubbleVents[i % bubbleVents.length];
      // First 14 bubbles are large dramatic crystal-clear 3D bubbles rising across midground/foreground
      const isHeroBubble = i < 14;
      return {
        pos: new THREE.Vector3(
          isHeroBubble
            ? (Math.random() - 0.5) * 9.2
            : vent[0] + (Math.random() - 0.5) * 1.1,
          -2.1 + Math.random() * 4.7,
          isHeroBubble
            ? -0.8 + Math.random() * 2.55
            : vent[1] + (Math.random() - 0.5) * 0.85
        ),
        speed: isHeroBubble
          ? 0.46 + Math.random() * 0.44
          : 0.65 + Math.random() * 0.92,
        scale: isHeroBubble
          ? 0.125 + Math.random() * 0.14
          : 0.024 + Math.random() * 0.058,
        phase: Math.random() * Math.PI * 2,
        ventIndex: i % bubbleVents.length,
      };
    });

    const burstBubbles: BurstBubble[] = [];
    const spawnBubbleBurst = (origin: THREE.Vector3, count: number) => {
      for (let i = 0; i < count; i++) {
        if (burstBubbles.length >= maxBurstBubbles) {
          burstBubbles.shift();
        }
        burstBubbles.push({
          pos: new THREE.Vector3(
            origin.x + (Math.random() - 0.5) * 0.35,
            origin.y + (Math.random() - 0.5) * 0.25,
            origin.z + (Math.random() - 0.5) * 0.3
          ),
          vel: new THREE.Vector3(
            (Math.random() - 0.5) * 0.9,
            0.75 + Math.random() * 1.15,
            (Math.random() - 0.5) * 0.55
          ),
          scale: 0.024 + Math.random() * 0.055,
          life: 0,
          maxLife: 1.4 + Math.random() * 1.2,
        });
      }
    };

    // 7. Interactive 3D Expanding Water-Glass Tap Ripple Rings
    const rippleGroup = new THREE.Group();
    scene.add(rippleGroup);
    const rippleGeo = new THREE.PlaneGeometry(1, 1);
    const tapRipples: TapRipple[] = [];

    const spawnTapRipple = (pos: THREE.Vector3, colorHex: number, maxScale = 1.25) => {
      const mat = createTapRippleMaterial();
      mat.uniforms.uColor.value.setHex(colorHex);
      const mesh = new THREE.Mesh(rippleGeo, mat);
      mesh.position.copy(pos);
      mesh.position.z = Math.min(pos.z + 0.35, 1.85);
      mesh.renderOrder = 6;
      rippleGroup.add(mesh);
      tapRipples.push({
        mesh,
        mat,
        age: 0,
        duration: 0.82,
        maxScale,
      });
    };

    // 8. 3D Drifting Sparkling Micro-Plankton / Marine Snow Motes
    const moteCount = 150;
    const motePositions = new Float32Array(moteCount * 3);
    const motePhases = new Float32Array(moteCount);
    for (let i = 0; i < moteCount; i++) {
      motePositions[i * 3] = (Math.random() - 0.5) * 13;
      motePositions[i * 3 + 1] = -2.1 + Math.random() * 4.7;
      motePositions[i * 3 + 2] = -3.4 + Math.random() * 5.2;
      motePhases[i] = Math.random() * Math.PI * 2;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
    const moteMat = new THREE.PointsMaterial({
      color: 0xe6fbff,
      size: 0.075,
      map: textures.softParticle,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const motePoints = new THREE.Points(moteGeo, moteMat);
    scene.add(motePoints);

    // 9. Dynamic High-Resolution 3D Swimming Fish Group
    const fishGroup = new THREE.Group();
    scene.add(fishGroup);
    let fishActors: FishActor[] = [];

    const disposeObjectTree = (obj: THREE.Object3D) => {
      obj.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const m = child as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material.dispose();
        }
      });
    };

    const rebuildFish = () => {
      fishActors.forEach((a) => {
        fishGroup.remove(a.rig.root);
        disposeObjectTree(a.rig.root);
      });
      fishActors = [];

      const cfg = configRef.current;
      if (cfg.species.length === 0) return;

      const totalReef =
        cfg.fishDensity === 'calm' ? 9 : cfg.fishDensity === 'lively' ? 22 : 15;
      const hasManta = cfg.species.includes('manta');
      const reefSpecies = cfg.species.filter((s) => s !== 'manta');

      if (hasManta) {
        const mantaCount = cfg.fishDensity === 'lively' ? 2 : 1;
        for (let i = 0; i < mantaCount; i++) {
          const rig = createFishModel('manta', textures, sharedCaustics);
          const sc = 0.88 + i * 0.14;
          rig.root.scale.setScalar(sc);
          const pos = new THREE.Vector3(i === 0 ? -3.2 : 3.4, 0.95 + i * 0.55, -2.1 - i * 0.6);
          rig.root.position.copy(pos);
          fishGroup.add(rig.root);
          fishActors.push({
            rig,
            pos,
            vel: new THREE.Vector3(i === 0 ? 0.82 : -0.82, 0, 0),
            target: new THREE.Vector3(i === 0 ? 4.3 : -4.3, 1.05, -2.0),
            speedBase: 0.72 + Math.random() * 0.22,
            phase: Math.random() * Math.PI * 2,
            scale: sc,
            turnTimer: 5 + Math.random() * 4,
            schoolGroup: 99,
            bankAngle: 0,
            startleTimer: 0,
            curiousTimer: 0,
          });
        }
      }

      if (reefSpecies.length === 0) return;

      for (let i = 0; i < totalReef; i++) {
        const sp = reefSpecies[i % reefSpecies.length] as FishSpeciesId;
        const rig = createFishModel(sp, textures, sharedCaustics);
        const sc =
          sp === 'anthias'
            ? 0.85 + Math.random() * 0.24
            : sp === 'emperor-angel'
              ? 0.98 + Math.random() * 0.24
              : 0.92 + Math.random() * 0.34;
        rig.root.scale.setScalar(sc);

        const pos = new THREE.Vector3();
        const myRad = rig.hitRadius * sc * 0.65;
        for (let attempt = 0; attempt < 22; attempt++) {
          pos.set(
            (Math.random() - 0.5) * 9.0,
            -0.95 + Math.random() * 2.9,
            -2.1 + Math.random() * 3.45
          );
          let clear = true;
          for (const existing of fishActors) {
            const minD = (myRad + existing.rig.hitRadius * existing.scale * 0.65) * 2.1;
            if (pos.distanceToSquared(existing.pos) < minD * minD) {
              clear = false;
              break;
            }
          }
          if (clear) break;
        }
        rig.root.position.copy(pos);
        fishGroup.add(rig.root);

        const speedBase =
          sp === 'anthias'
            ? 1.48 + Math.random() * 0.38
            : sp === 'clownfish'
              ? 0.92 + Math.random() * 0.34
              : 1.06 + Math.random() * 0.4;

        fishActors.push({
          rig,
          pos,
          vel: new THREE.Vector3((Math.random() > 0.5 ? 1 : -1) * speedBase, 0, 0),
          target: new THREE.Vector3(
            (Math.random() - 0.5) * 8.4,
            -1.0 + Math.random() * 2.85,
            -2.0 + Math.random() * 3.3
          ),
          speedBase,
          phase: Math.random() * Math.PI * 2,
          scale: sc,
          turnTimer: 2.5 + Math.random() * 5,
          schoolGroup: sp === 'anthias' ? 1 : 0,
          bankAngle: 0,
          startleTimer: 0,
          curiousTimer: 0,
        });
      }
    };

    // 10. Sinking 3D Reef Food Pellets
    const foodGroup = new THREE.Group();
    scene.add(foodGroup);
    const foodGeo = new THREE.SphereGeometry(0.055, 10, 8);
    const foodMat = new THREE.MeshStandardMaterial({
      color: 0xffd27a,
      emissive: 0xa66418,
      emissiveIntensity: 0.42,
      roughness: 0.5,
    });
    let foodPellets: FoodPellet[] = [];

    const spawnFood = (origin?: THREE.Vector3, count = 12) => {
      const cx = origin ? origin.x : (Math.random() - 0.5) * 4.4;
      const cy = origin ? origin.y : 2.52;
      const cz = origin ? origin.z : -0.35;
      const spreadX = origin ? 0.95 : 2.4;
      const spreadZ = origin ? 0.85 : 2.0;

      for (let i = 0; i < count; i++) {
        if (foodPellets.length > 42) {
          const oldest = foodPellets.shift();
          if (oldest) foodGroup.remove(oldest.mesh);
        }
        const mesh = new THREE.Mesh(foodGeo, foodMat);
        const pos = new THREE.Vector3(
          THREE.MathUtils.clamp(cx + (Math.random() - 0.5) * spreadX, -5.4, 5.4),
          THREE.MathUtils.clamp(cy + (Math.random() - 0.5) * 0.35, -1.3, 2.52),
          THREE.MathUtils.clamp(cz + (Math.random() - 0.5) * spreadZ, -2.5, 1.55)
        );
        mesh.position.copy(pos);
        foodGroup.add(mesh);
        foodPellets.push({
          mesh,
          pos,
          vy: 0.36 + Math.random() * 0.24,
          phase: Math.random() * Math.PI * 2,
          eaten: false,
        });
      }
    };

    // 10b. Interactive Fluffy Pomeranian Dog Diving & Swimming Underwater to Scare or Eat Fish!
    const dogRig = createPomeranianSwimRig(maxAniso, 'side');
    dogRig.root.scale.setScalar(0.95);
    scene.add(dogRig.root);

    const pendingFishRespawns: { timer: number; species: FishSpeciesId }[] = [];

    const spawnSingleReefFish = (sp: FishSpeciesId) => {
      const rig = createFishModel(sp, textures, sharedCaustics);
      const sc =
        sp === 'anthias'
          ? 0.85 + Math.random() * 0.24
          : sp === 'emperor-angel'
            ? 0.98 + Math.random() * 0.24
            : 0.92 + Math.random() * 0.34;
      rig.root.scale.setScalar(sc);
      const fromLeft = Math.random() > 0.5;
      const pos = new THREE.Vector3(
        fromLeft ? -5.8 : 5.8,
        -0.6 + Math.random() * 2.2,
        -1.6 + Math.random() * 2.8
      );
      rig.root.position.copy(pos);
      fishGroup.add(rig.root);

      const speedBase =
        sp === 'anthias'
          ? 1.48 + Math.random() * 0.38
          : sp === 'clownfish'
            ? 0.92 + Math.random() * 0.34
            : 1.06 + Math.random() * 0.4;

      fishActors.push({
        rig,
        pos,
        vel: new THREE.Vector3((fromLeft ? 1 : -1) * speedBase, 0, 0),
        target: new THREE.Vector3(
          (Math.random() - 0.5) * 6.5,
          -0.6 + Math.random() * 2.2,
          -1.6 + Math.random() * 2.8
        ),
        speedBase,
        phase: Math.random() * Math.PI * 2,
        scale: sc,
        turnTimer: 3.0 + Math.random() * 4.5,
        schoolGroup: sp === 'anthias' ? 1 : 0,
        bankAngle: 0,
        startleTimer: 0,
        curiousTimer: 0,
      });
    };

    const dogState = {
      active: false,
      mode: 'scare' as 'scare' | 'eat',
      timer: 0,
      duration: 6.4,
      x: -3.2,
      y: 4.5,
      z: 0.45,
      vx: 2.2,
      vy: -2.0,
      vz: 0,
      targetX: 2.5,
      targetY: 0.35,
      targetZ: 0.45,
      facing: 1,
      swimPhase: 0,
      splashedIn: false,
      splashedOut: false,
      barkCount: 0,
      nextBarkTime: 1.55,
      bubbleTimer: 0,
      caughtFish: false,
      autoTimer: 5.5,
      mixedToggle: 0,
      targetFish: null as FishActor | null,
    };

    const scareReefFishAround = (origin: THREE.Vector3, radius: number, powerMul: number) => {
      for (const actor of fishActors) {
        const d = actor.pos.distanceTo(origin);
        if (d < radius) {
          _fleeDir.subVectors(actor.pos, origin);
          if (_fleeDir.lengthSq() < 0.001) _fleeDir.set(Math.random() > 0.5 ? 1 : -1, -0.5, -0.3);
          _fleeDir.normalize();
          const boost = (1 - d / radius) * powerMul + 1.45;
          actor.vel.copy(_fleeDir).multiplyScalar(actor.speedBase * boost);
          actor.target.set(
            THREE.MathUtils.clamp(actor.pos.x + _fleeDir.x * 4.6, -5.3, 5.3),
            THREE.MathUtils.clamp(actor.pos.y + _fleeDir.y * 2.2, -1.3, 1.95),
            THREE.MathUtils.clamp(actor.pos.z + _fleeDir.z * 1.9, -2.7, 1.5)
          );
          actor.startleTimer = Math.max(actor.startleTimer, 1.85);
          actor.turnTimer = 2.0;
        }
      }
    };

    const triggerDogDip = (mode: 'scare' | 'eat', explicitX?: number) => {
      dogState.active = true;
      dogState.mode = mode;
      dogState.timer = 0;
      dogState.duration = mode === 'scare' ? 6.5 : 6.1;
      dogState.splashedIn = false;
      dogState.splashedOut = false;
      dogState.barkCount = 0;
      dogState.nextBarkTime = 1.45;
      dogState.bubbleTimer = 0;
      dogState.caughtFish = false;
      dogState.targetFish = null;

      // Dive into the aquarium from left or right top water surface
      const entryFromLeft =
        explicitX !== undefined ? explicitX >= 0 : Math.random() > 0.5;
      const startX =
        explicitX !== undefined
          ? THREE.MathUtils.clamp(explicitX + (entryFromLeft ? -1.8 : 1.8), -4.5, 4.5)
          : entryFromLeft
            ? -3.8
            : 3.8;

      let chosenTargetX =
        explicitX !== undefined
          ? THREE.MathUtils.clamp(explicitX, -4.1, 4.1)
          : entryFromLeft
            ? 2.8
            : -2.8;
      let chosenTargetY = 0.25 + (Math.random() - 0.5) * 0.9;
      let chosenTargetZ = 0.48;

      const candidates = fishActors.filter((a) => a.rig.species !== 'manta');
      if (candidates.length > 0) {
        let bestFish: FishActor | null = null;
        let bestScore = Infinity;
        for (const f of candidates) {
          const score =
            explicitX !== undefined
              ? Math.abs(f.pos.x - explicitX) + Math.abs(f.pos.y - 0.2) * 0.6
              : Math.abs(f.pos.x - startX) * 0.35 + Math.abs(f.pos.z - 0.3) * 0.7;
          if (score < bestScore) {
            bestScore = score;
            bestFish = f;
          }
        }
        if (bestFish) {
          dogState.targetFish = bestFish;
          chosenTargetX = THREE.MathUtils.clamp(bestFish.pos.x, -4.3, 4.3);
          chosenTargetY = THREE.MathUtils.clamp(bestFish.pos.y, -0.75, 1.35);
          chosenTargetZ = THREE.MathUtils.clamp(bestFish.pos.z + 0.15, -0.35, 0.95);
        }
      }

      dogState.x = startX;
      dogState.y = 4.45;
      dogState.z = 0.62;
      dogState.targetX = chosenTargetX;
      dogState.targetY = chosenTargetY;
      dogState.targetZ = chosenTargetZ;
      dogState.facing = chosenTargetX >= startX ? 1 : -1;
      dogState.vx = dogState.facing * 2.1;
      dogState.vy = -2.6;
      dogState.vz = 0;

      dogRig.root.visible = true;
      dogRig.root.position.set(dogState.x, dogState.y, dogState.z);
      dogRig.root.rotation.set(0, 0, -0.38 * dogState.facing);
      dogRig.root.scale.setScalar(0.95);
      dogRig.uniforms.uFlipX.value = dogState.facing;
      dogRig.uniforms.uMouthOpen.value = 0;
      dogRig.uniforms.uSubmerge.value = 0;
      dogRig.uniforms.uOpacity.value = 1;
    };

    // 11. Interactive Screen Tap Handler: Tap Fish to Poke / Tap Water to Feed / Dog Dip!
    const handleScreenTap = (clientX: number, clientY: number) => {
      if (!interactionEnabledRef.current) return;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      _pointerNdc.set(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      );
      _raycaster.setFromCamera(_pointerNdc, camera);

      const tapMode = configRef.current.tapMode ?? 'smart';

      if (tapMode === 'dog') {
        if (_raycaster.ray.intersectPlane(_tapPlane, _tapHitPoint)) {
          const dCfg = dogConfigRef.current;
          const mode: 'scare' | 'eat' =
            dCfg.actionMode === 'mixed'
              ? (dogState.mixedToggle++ % 2 === 0 ? 'scare' : 'eat')
              : dCfg.actionMode;
          triggerDogDip(mode, THREE.MathUtils.clamp(_tapHitPoint.x, -3.6, 3.6));
          onInteractRef.current?.('poke');
        }
        return;
      }

      // Find closest fish intersected by the tap ray (with touch-friendly margin)
      let pokedFish: FishActor | null = null;
      let bestCameraDist = Infinity;

      if (tapMode !== 'feed') {
        for (const actor of fishActors) {
          const hitDistSq = _raycaster.ray.distanceSqToPoint(actor.pos);
          const threshold = actor.rig.hitRadius * actor.scale * 1.48;
          if (hitDistSq <= threshold * threshold) {
            const camDist = camera.position.distanceTo(actor.pos);
            if (camDist < bestCameraDist) {
              bestCameraDist = camDist;
              pokedFish = actor;
            }
          }
        }
      }

      if (tapMode === 'poke' || (tapMode === 'smart' && pokedFish)) {
        // POKE INTERACTION!
        if (pokedFish) {
          // Calculate startled flee burst perpendicular / away from the tap
          _fleeDir.set(
            (Math.random() > 0.5 ? 1 : -1) * (1.2 + Math.random() * 1.2),
            (Math.random() - 0.35) * 1.3,
            -0.85 - Math.random() * 0.7
          );
          if (Math.abs(pokedFish.vel.x) > 0.15) {
            _fleeDir.x = Math.sign(pokedFish.vel.x) * (2.6 + Math.random() * 1.1);
          }
          pokedFish.vel.copy(_fleeDir.normalize().multiplyScalar(pokedFish.speedBase * 3.1));
          pokedFish.target.set(
            THREE.MathUtils.clamp(pokedFish.pos.x + _fleeDir.x * 3.6, -5.2, 5.2),
            THREE.MathUtils.clamp(pokedFish.pos.y + _fleeDir.y * 1.8, -1.2, 2.0),
            THREE.MathUtils.clamp(pokedFish.pos.z - 1.4, -2.7, 1.4)
          );
          pokedFish.startleTimer = 1.35;
          pokedFish.turnTimer = 1.6;

          spawnTapRipple(pokedFish.pos, 0x9cf7ff, 1.35);
          spawnBubbleBurst(pokedFish.pos, 16);

          // Gently startle neighboring fish within 2.3 units
          for (const other of fishActors) {
            if (other === pokedFish) continue;
            const d = other.pos.distanceTo(pokedFish.pos);
            if (d < 2.3 && d > 0.01) {
              _fleeDir.subVectors(other.pos, pokedFish.pos).normalize();
              other.vel.addScaledVector(_fleeDir, other.speedBase * 1.7);
              other.startleTimer = Math.max(other.startleTimer, 0.75);
            }
          }
        } else {
          // Explicit poke mode tapped on glass/water: glass-tap shockwave scatters nearby fish!
          if (_raycaster.ray.intersectPlane(_tapPlane, _tapHitPoint)) {
            _tapHitPoint.x = THREE.MathUtils.clamp(_tapHitPoint.x, -5.6, 5.6);
            _tapHitPoint.y = THREE.MathUtils.clamp(_tapHitPoint.y, -1.7, 2.35);
            spawnTapRipple(_tapHitPoint, 0xa8f6ff, 1.75);
            spawnBubbleBurst(_tapHitPoint, 12);

            for (const actor of fishActors) {
              const d = actor.pos.distanceTo(_tapHitPoint);
              if (d < 3.9 && d > 0.01) {
                const power = (1 - d / 3.9) * 2.8 + 0.9;
                _fleeDir.subVectors(actor.pos, _tapHitPoint).normalize();
                actor.vel.addScaledVector(_fleeDir, actor.speedBase * power);
                actor.target.set(
                  THREE.MathUtils.clamp(actor.pos.x + _fleeDir.x * 3.2, -5.2, 5.2),
                  THREE.MathUtils.clamp(actor.pos.y + _fleeDir.y * 1.6, -1.2, 2.0),
                  THREE.MathUtils.clamp(actor.pos.z + _fleeDir.z * 1.5, -2.7, 1.5)
                );
                actor.startleTimer = Math.max(actor.startleTimer, 1.15);
                actor.turnTimer = 1.4;
              }
            }
          }
        }
        onInteractRef.current?.('poke');
      } else {
        // FEED INTERACTION AT EXACT TAP LOCATION!
        if (_raycaster.ray.intersectPlane(_tapPlane, _tapHitPoint)) {
          _tapHitPoint.x = THREE.MathUtils.clamp(_tapHitPoint.x, -5.4, 5.4);
          _tapHitPoint.y = THREE.MathUtils.clamp(_tapHitPoint.y, -1.2, 2.45);
          spawnFood(_tapHitPoint, 7);
          spawnTapRipple(_tapHitPoint, 0xffe59c, 1.15);
          spawnBubbleBurst(_tapHitPoint, 7);
          onInteractRef.current?.('feed');
        }
      }
    };

    const applyThemeAndVisibility = () => {
      const cfg = configRef.current;
      const t = THEMES_3D[cfg.waterTheme] || THEMES_3D.lagoon;

      scene.background = new THREE.Color(t.bgHex);
      scene.fog = new THREE.FogExp2(t.fogHex, t.fogDensity);

      keyLight.color.setHex(t.keyColor);
      keyLight.intensity = t.keyIntensity;
      hemiLight.color.setHex(t.hemiSky);
      hemiLight.groundColor.setHex(t.hemiGround);
      hemiLight.intensity = t.hemiIntensity;
      rimLight.color.setHex(t.rimColor);
      rimLight.intensity = t.rimIntensity;

      backdropMat.uniforms.uTint.value.copy(t.backdropTint);
      backdropMat.uniforms.uBrightness.value = t.backdropBrightness;
      backdropMat.uniforms.uNightMix.value = t.nightMix;
      backdropMat.uniforms.uCausticColor.value.copy(t.causticColor);
      backdropMat.uniforms.uCausticStrength.value = cfg.caustics ? t.causticStrength : 0;

      waterSurfaceMat.uniforms.uDeepColor.value.copy(t.surfaceDeep);
      waterSurfaceMat.uniforms.uBrightColor.value.copy(t.surfaceBright);
      waterSurfaceMat.uniforms.uSpecColor.value.copy(t.surfaceSpec);

      sharedCaustics.uCausticColor.value.copy(t.causticColor);
      sharedCaustics.uCausticStrength.value = cfg.caustics ? t.causticStrength : 0;

      raysGroup.visible = cfg.caustics;
      rayMat.uniforms.uColor.value.setHex(t.rayColor);
      rayMat.uniforms.uOpacity.value = t.rayOpacity;

      bubbleMat.uniforms.uTint.value.copy(t.bubbleTint);
      moteMat.color.setHex(t.moteColor);
      moteMat.opacity = cfg.waterTheme === 'bioluminescent' ? 0.85 : 0.45;

      bubbleInst.visible = cfg.bubbles;
      getCoralSetVisible(coralSets, cfg.corals);

      plantSets.kelpGroup.visible =
        cfg.plantStyle === 'mixed' || cfg.plantStyle === 'kelp';
      plantSets.seagrassGroup.visible =
        cfg.plantStyle === 'mixed' || cfg.plantStyle === 'seagrass';
      emeraldMound.group.visible = cfg.plantStyle !== 'none';
      dogRig.uniforms.uWaterTint.value.copy(t.causticColor);
    };

    rebuildFishRef.current = rebuildFish;
    spawnFoodRef.current = spawnFood;
    applyThemeRef.current = applyThemeAndVisibility;
    triggerDogRef.current = triggerDogDip;
    handleTapRef.current = handleScreenTap;

    applyThemeAndVisibility();
    rebuildFish();

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Subtle pointer parallax so looking at the tank feels genuinely 3D
    const pointerTarget = { x: 0, y: 0 };
    const onPointerMove = (e: PointerEvent) => {
      pointerTarget.x = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 0.42;
      pointerTarget.y = -(e.clientY / Math.max(1, window.innerHeight) - 0.5) * 0.2;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const resizeObserver = new ResizeObserver(() => {
      const w = Math.max(320, container.clientWidth);
      const h = Math.max(240, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      updateBackdropFit(w, h);
    });
    resizeObserver.observe(container);

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;
    let currentDriftAccum = 0;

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
      const speedNorm = cfg.currentSpeed / 100;
      const currentX =
        cfg.currentDirection === 'right'
          ? 0.28 + speedNorm * 0.95
          : cfg.currentDirection === 'left'
            ? -(0.28 + speedNorm * 0.95)
            : Math.sin(elapsed * (0.42 + speedNorm * 0.55)) * (0.22 + speedNorm * 0.72);

      currentDriftAccum += currentX * dt * motionMul;

      // Update shared shaders
      waterSurfaceMat.uniforms.uTime.value = elapsed;
      waterSurfaceMat.uniforms.uSpeed.value = speedNorm;
      waterSurfaceMat.uniforms.uDir.value = currentDriftAccum;

      backdropMat.uniforms.uTime.value = elapsed;
      backdropMat.uniforms.uCurrent.value = currentDriftAccum;

      sharedCaustics.uTime.value = elapsed;
      sharedCaustics.uCurrent.value = currentDriftAccum;

      rayMat.uniforms.uTime.value = elapsed;
      for (const ray of rayMeshes) {
        ray.mesh.position.x =
          ray.baseX + Math.sin(elapsed * 0.45 + ray.phase) * 0.35 + currentX * 0.22;
      }

      // Gentle breathing camera parallax (exponential damping)
      const camTargetX = pointerTarget.x + Math.sin(elapsed * 0.16) * 0.12;
      const camTargetY = 0.12 + pointerTarget.y + Math.cos(elapsed * 0.13) * 0.05;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, camTargetX, 2.2, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, camTargetY, 2.2, dt);
      camera.lookAt(0, -0.1, -1.1);

      // Animate swaying Gorgonian sea fans
      const fanFreq = 1.2 + speedNorm * 1.4;
      coralSets.swayableFans.forEach((fan, idx) => {
        fan.rotation.z =
          Math.sin(elapsed * fanFreq + idx * 1.1) * (0.06 + speedNorm * 0.09) -
          currentX * 0.14;
      });

      // Animate 3D Sea Anemone tentacles
      for (const t of coralSets.anemoneTentacles) {
        t.mesh.rotation.z =
          t.baseRotZ +
          Math.sin(elapsed * (2.0 + speedNorm * 1.5) + t.phase) * 0.16 -
          currentX * 0.24;
        t.mesh.rotation.x =
          t.baseRotX + Math.cos(elapsed * (1.7 + speedNorm) + t.phase) * 0.12;
      }

      // Animate 3D Kelp & Seagrass
      if (plantSets.kelpGroup.visible) {
        for (const k of plantSets.kelpStalks) {
          k.group.rotation.z =
            Math.sin(elapsed * (1.05 + speedNorm * 1.2) + k.phase) * (0.07 + speedNorm * 0.08) -
            currentX * 0.18;
          k.group.rotation.x = Math.cos(elapsed * 0.8 + k.phase) * 0.04;
        }
      }
      if (plantSets.seagrassGroup.visible) {
        for (const b of plantSets.seagrassBlades) {
          b.mesh.rotation.z =
            b.baseRotZ +
            Math.sin(elapsed * (1.65 + speedNorm * 1.5) + b.phase) * (0.14 + speedNorm * 0.14) -
            currentX * 0.34;
        }
      }
      if (emeraldMound.group.visible) {
        for (const t of emeraldMound.tufts) {
          t.mesh.rotation.z =
            t.baseRotZ +
            Math.sin(elapsed * (1.8 + speedNorm * 1.3) + t.phase) * (0.09 + speedNorm * 0.08) -
            currentX * 0.16;
          t.mesh.rotation.x =
            t.baseRotX + Math.cos(elapsed * 1.5 + t.phase) * 0.05;
        }
      }

      // Update sinking 3D food pellets
      for (let i = foodPellets.length - 1; i >= 0; i--) {
        const f = foodPellets[i];
        f.phase += dt * 3.0;
        f.pos.y -= f.vy * dt * motionMul;
        f.pos.x += (currentX * 0.48 + Math.sin(f.phase) * 0.15) * dt * motionMul;
        f.mesh.position.copy(f.pos);
        if (f.eaten || f.pos.y < getSandFloorHeight(f.pos.x, f.pos.z) + 0.05) {
          foodGroup.remove(f.mesh);
          foodPellets.splice(i, 1);
        }
      }

      // Update expanding 3D tap water-ripple rings
      for (let i = tapRipples.length - 1; i >= 0; i--) {
        const rp = tapRipples[i];
        rp.age += dt;
        const progress = Math.min(1, rp.age / rp.duration);
        rp.mat.uniforms.uProgress.value = progress;
        const sc = 0.25 + progress * rp.maxScale;
        rp.mesh.scale.set(sc, sc, 1);
        rp.mesh.lookAt(camera.position);
        if (rp.age >= rp.duration) {
          rippleGroup.remove(rp.mesh);
          rp.mat.dispose();
          tapRipples.splice(i, 1);
        }
      }

      // Compute Anthias school center
      _schoolCenter.set(0, 0, 0);
      let schoolCount = 0;
      for (const a of fishActors) {
        if (a.schoolGroup === 1) {
          _schoolCenter.add(a.pos);
          schoolCount++;
        }
      }
      if (schoolCount > 0) {
        _schoolCenter.divideScalar(schoolCount);
      }

      // Pass 1: Update High-Res 3D Swimming Fish Steering + Predictive Collision Avoidance + Integration
      const fishCount = fishActors.length;
      for (let i = 0; i < fishCount; i++) {
        const actor = fishActors[i];
        actor.turnTimer -= dt;
        if (actor.startleTimer > 0) {
          actor.startleTimer = Math.max(0, actor.startleTimer - dt);
        }

        const isStartled = actor.startleTimer > 0;

        // Seek nearest food pellet if not currently startled
        let targetFood: FoodPellet | null = null;
        if (!isStartled && actor.rig.species !== 'manta' && foodPellets.length > 0) {
          let bestDist = 5.4;
          for (const f of foodPellets) {
            if (f.eaten) continue;
            const d = actor.pos.distanceTo(f.pos);
            if (d < bestDist) {
              bestDist = d;
              targetFood = f;
            }
          }
        }

        if (targetFood) {
          actor.target.copy(targetFood.pos);
          if (actor.pos.distanceTo(targetFood.pos) < 0.44 * actor.scale) {
            targetFood.eaten = true;
            spawnBubbleBurst(targetFood.pos, 4);
          }
        } else if (
          !isStartled &&
          (actor.turnTimer <= 0 || actor.pos.distanceTo(actor.target) < 0.85)
        ) {
          if (actor.rig.species === 'manta') {
            actor.target.set(
              actor.pos.x > 0 ? -4.8 : 4.8,
              0.75 + Math.random() * 1.25,
              -2.5 + Math.random() * 1.4
            );
            actor.turnTimer = 7 + Math.random() * 5;
          } else {
            actor.target.set(
              (Math.random() - 0.5) * 9.2,
              -1.0 + Math.random() * 2.95,
              -2.2 + Math.random() * 3.6
            );
            actor.turnTimer = 3.2 + Math.random() * 5.2;
          }
        }

        _desired.subVectors(actor.target, actor.pos);
        const dist = Math.max(0.001, _desired.length());
        const moveSpeed = isStartled
          ? actor.speedBase * (1.28 + actor.startleTimer * 1.35)
          : targetFood
            ? actor.speedBase * 1.62
            : actor.speedBase;
        _desired.multiplyScalar(moveSpeed / dist);

        // Cohesive schooling for Anthias (balanced with personal space separation below)
        if (actor.schoolGroup === 1 && schoolCount > 1 && !targetFood && !isStartled) {
          _dir.subVectors(_schoolCenter, actor.pos).multiplyScalar(0.24);
          _desired.add(_dir);
        }

        // Smooth Predictive Fish-to-Fish Avoidance Steering (curve cleanly around neighbors!)
        _avoidForce.set(0, 0, 0);
        const rA = actor.rig.hitRadius * actor.scale * (actor.rig.species === 'manta' ? 0.78 : 0.62);
        for (let j = 0; j < fishCount; j++) {
          if (i === j) continue;
          const other = fishActors[j];
          const rB =
            other.rig.hitRadius * other.scale * (other.rig.species === 'manta' ? 0.78 : 0.62);
          const minSep = rA + rB;
          const senseRange = minSep * 2.45;

          // Current offset & 0.45s look-ahead offset
          const cx = actor.pos.x - other.pos.x;
          const cy = actor.pos.y - other.pos.y;
          const cz = actor.pos.z - other.pos.z;
          const cDistSq = cx * cx + cy * cy + cz * cz;

          const fx = cx + (actor.vel.x - other.vel.x) * 0.45;
          const fy = cy + (actor.vel.y - other.vel.y) * 0.45;
          const fz = cz + (actor.vel.z - other.vel.z) * 0.45;
          const fDistSq = fx * fx + fy * fy + fz * fz;

          if (cDistSq < senseRange * senseRange || fDistSq < senseRange * senseRange) {
            const useFuture = fDistSq < cDistSq;
            const dx = useFuture ? fx : cx;
            const dy = useFuture ? fy : cy;
            const dz = useFuture ? fz : cz;
            const d = Math.max(0.05, Math.sqrt(useFuture ? fDistSq : cDistSq));
            const strength = Math.pow(Math.max(0, 1 - d / senseRange), 1.65);
            const push = (2.6 + actor.speedBase * 1.45) * strength;
            _avoidForce.x += (dx / d) * push;
            _avoidForce.y += (dy / d) * push * 0.95 + (i < j ? 0.16 : -0.16) * strength;
            _avoidForce.z += (dz / d) * push * 1.18 + (i % 2 === 0 ? 0.18 : -0.18) * strength;
          }
        }

        // Gentle avoidance of solid limestone rock base beneath the emerald moss dome
        if (emeraldMound.group.visible) {
          const rx = actor.pos.x;
          const ry = actor.pos.y + 1.45;
          const rz = actor.pos.z - 0.15;
          const rDistSq = rx * rx + ry * ry * 1.5 + rz * rz;
          if (rDistSq < 1.35 * 1.35) {
            const rDist = Math.max(0.1, Math.sqrt(rDistSq));
            const push = (1 - rDist / 1.35) * 2.2;
            _avoidForce.x += (rx / rDist) * push;
            _avoidForce.y += Math.max(0.35, ry / rDist) * push;
            _avoidForce.z += (rz / rDist) * push * 1.2;
          }
        }

        // Live underwater dog evasion: fish continuously dodge around the swimming Pomeranian!
        if (dogState.active && dogState.y < 2.55) {
          const dx = actor.pos.x - dogState.x;
          const dy = actor.pos.y - dogState.y;
          const dz = actor.pos.z - dogState.z;
          const dDog = Math.sqrt(dx * dx + dy * dy + dz * dz);
          const dogRadius = dogState.mode === 'scare' ? 3.9 : 2.35;
          if (dDog < dogRadius && dDog > 0.05 && actor !== dogState.targetFish) {
            const fleeW = Math.pow(1 - dDog / dogRadius, 1.35);
            const fleePush = (dogState.mode === 'scare' ? 4.8 : 2.6) * fleeW;
            _avoidForce.x += (dx / dDog) * fleePush;
            _avoidForce.y += (dy / dDog) * fleePush;
            _avoidForce.z += (dz / dDog) * fleePush * 1.15;
            if (dogState.mode === 'scare' && dDog < 2.9) {
              actor.startleTimer = Math.max(actor.startleTimer, 0.9);
            }
          }
        }

        _desired.add(_avoidForce);

        // Subtle water current push
        _desired.x += currentX * (actor.rig.species === 'manta' ? 0.24 : 0.34);

        const steerLambda = isStartled
          ? 4.8
          : actor.rig.species === 'manta'
            ? 1.25
            : targetFood
              ? 3.3
              : 2.45;
        actor.vel.x = THREE.MathUtils.damp(actor.vel.x, _desired.x, steerLambda, dt);
        actor.vel.y = THREE.MathUtils.damp(actor.vel.y, _desired.y, steerLambda, dt);
        actor.vel.z = THREE.MathUtils.damp(actor.vel.z, _desired.z, steerLambda, dt);

        actor.pos.addScaledVector(actor.vel, dt * motionMul);
      }

      // Pass 2: 2-Iteration Exact 3D Spine-Segment Zero-Clipping Resolution (fish NEVER pass through each other!)
      for (let iter = 0; iter < 2; iter++) {
        for (let i = 0; i < fishCount; i++) {
          const a = fishActors[i];
          const spA = a.vel.length();
          const fAx = spA > 0.02 ? a.vel.x / spA : 1;
          const fAy = spA > 0.02 ? a.vel.y / spA : 0;
          const fAz = spA > 0.02 ? a.vel.z / spA : 0;
          const halfA = a.rig.hitRadius * a.scale * (a.rig.species === 'manta' ? 0.72 : 0.74);
          const radA = a.rig.hitRadius * a.scale * (a.rig.species === 'manta' ? 0.78 : 0.56);

          for (let j = i + 1; j < fishCount; j++) {
            const b = fishActors[j];
            const radB = b.rig.hitRadius * b.scale * (b.rig.species === 'manta' ? 0.78 : 0.56);
            const halfB = b.rig.hitRadius * b.scale * (b.rig.species === 'manta' ? 0.72 : 0.74);
            const quickRange = halfA + halfB + radA + radB;
            if (a.pos.distanceToSquared(b.pos) > quickRange * quickRange) continue;

            const spB = b.vel.length();
            const fBx = spB > 0.02 ? b.vel.x / spB : 1;
            const fBy = spB > 0.02 ? b.vel.y / spB : 0;
            const fBz = spB > 0.02 ? b.vel.z / spB : 0;

            computeSegmentSeparation(
              a.pos.x - fAx * halfA,
              a.pos.y - fAy * halfA,
              a.pos.z - fAz * halfA,
              a.pos.x + fAx * halfA,
              a.pos.y + fAy * halfA,
              a.pos.z + fAz * halfA,
              b.pos.x - fBx * halfB,
              b.pos.y - fBy * halfB,
              b.pos.z - fBz * halfB,
              b.pos.x + fBx * halfB,
              b.pos.y + fBy * halfB,
              b.pos.z + fBz * halfB,
              1.0,
              _segRes
            );

            const minSep = radA + radB;
            if (_segRes.distScaled < minSep) {
              let nx: number;
              let ny: number;
              let nz: number;
              if (_segRes.distScaled > 0.0005) {
                nx = _segRes.dx / _segRes.distScaled;
                ny = _segRes.dy / _segRes.distScaled;
                nz = _segRes.dz / _segRes.distScaled;
              } else {
                nx = 0;
                ny = 0.55;
                nz = 0.835;
              }

              const pen = Math.min(minSep - _segRes.distScaled, 0.35);
              const wA = a.rig.species === 'manta' ? 0.25 : b.rig.species === 'manta' ? 0.75 : 0.5;
              const wB = 1 - wA;
              const corr = pen * 1.04;

              a.pos.x += nx * corr * wA;
              a.pos.y += ny * corr * wA;
              a.pos.z += nz * corr * wA;
              b.pos.x -= nx * corr * wB;
              b.pos.y -= ny * corr * wB;
              b.pos.z -= nz * corr * wB;

              // Gently cancel closing velocity along separation normal so they curve cleanly past each other
              const relVn =
                (a.vel.x - b.vel.x) * nx +
                (a.vel.y - b.vel.y) * ny +
                (a.vel.z - b.vel.z) * nz;
              if (relVn < 0) {
                const imp = -relVn * 0.72;
                a.vel.x += nx * imp * wA;
                a.vel.y += ny * imp * wA;
                a.vel.z += nz * imp * wA;
                b.vel.x -= nx * imp * wB;
                b.vel.y -= ny * imp * wB;
                b.vel.z -= nz * imp * wB;
              }
            }
          }
        }
      }

      // Pass 3: Soft Glass Containment, Hydrodynamic Orientation & Continuous Spine Swim Shaders
      for (let i = 0; i < fishCount; i++) {
        const actor = fishActors[i];
        const isStartled = actor.startleTimer > 0;

        const floorLimit = getSandFloorHeight(actor.pos.x, actor.pos.z) + 0.58;
        if (actor.pos.y < floorLimit) {
          actor.pos.y = floorLimit;
          actor.vel.y = Math.abs(actor.vel.y) * 0.5 + 0.15;
        }
        if (actor.pos.y > 2.24) {
          actor.pos.y = 2.24;
          actor.vel.y = -Math.abs(actor.vel.y) * 0.5 - 0.1;
        }
        if (actor.pos.x < -5.7) {
          actor.pos.x = -5.7;
          actor.vel.x = Math.abs(actor.vel.x);
          actor.target.x = Math.abs(actor.target.x);
        } else if (actor.pos.x > 5.7) {
          actor.pos.x = 5.7;
          actor.vel.x = -Math.abs(actor.vel.x);
          actor.target.x = -Math.abs(actor.target.x);
        }
        if (actor.pos.z < -2.9) {
          actor.pos.z = -2.9;
          actor.vel.z = Math.abs(actor.vel.z);
        } else if (actor.pos.z > 1.75) {
          actor.pos.z = 1.75;
          actor.vel.z = -Math.abs(actor.vel.z);
        }

        actor.rig.root.position.copy(actor.pos);

        // Smooth 3D orientation with natural hydrodynamic turn banking
        const speedMag = actor.vel.length();
        if (speedMag > 0.05) {
          _dir.copy(actor.vel).divideScalar(speedMag);
          _lookMat.lookAt(_zeroVec, _dir, _upVec);
          _targetQuat.setFromRotationMatrix(_lookMat);
          _dummy.quaternion.setFromAxisAngle(_upVec, Math.PI / 2);
          _targetQuat.multiply(_dummy.quaternion);

          const turnBank = THREE.MathUtils.clamp(-actor.vel.z * 0.22, -0.32, 0.32);
          actor.bankAngle = THREE.MathUtils.damp(actor.bankAngle, turnBank, 3.6, dt);
          _bankQuat.setFromAxisAngle(_forwardLocal, actor.bankAngle);
          _targetQuat.multiply(_bankQuat);

          actor.rig.root.quaternion.slerp(
            _targetQuat,
            1 - Math.exp(-(isStartled ? 8.5 : actor.rig.species === 'manta' ? 2.4 : 4.8) * dt)
          );
        }

        // Drive real-time vertex-shader organic spine undulation + articulated pectoral fins
        const swimFreq = isStartled
          ? 12.5 + speedMag * 5.2
          : 4.0 + speedMag * 4.4;
        actor.phase += dt * motionMul * swimFreq;
        const swimAmp = isStartled
          ? 1.48
          : THREE.MathUtils.clamp(0.75 + speedMag * 0.24, 0.72, 1.32);

        actor.rig.swimUniforms.uSwimPhase.value = actor.phase;
        actor.rig.swimUniforms.uSwimAmp.value = swimAmp;

        if (actor.rig.species !== 'manta') {
          actor.rig.pecLeft.rotation.y = 0.42 + Math.sin(actor.phase * 1.05) * (isStartled ? 0.38 : 0.24);
          actor.rig.pecRight.rotation.y = -0.42 - Math.sin(actor.phase * 1.05) * (isStartled ? 0.38 : 0.24);
        }
      }

      // Respawn any playfully eaten fish smoothly from tank side
      for (let i = pendingFishRespawns.length - 1; i >= 0; i--) {
        pendingFishRespawns[i].timer -= dt;
        if (pendingFishRespawns[i].timer <= 0) {
          const item = pendingFishRespawns.splice(i, 1)[0];
          spawnSingleReefFish(item.species);
        }
      }

      // Auto-visit timer & 3D Pomeranian Diving & Swimming Underwater to Scare or Eat Fish!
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
        const exitStart = dogState.duration - 1.35;

        let desiredMouth = 0;
        let desiredScale = 0.95;
        let desiredOpacity = 1;
        let desiredSubmerge = 0;

        if (t < 0.95) {
          // Phase 1: Plunge dive through the shimmering water surface!
          const p = THREE.MathUtils.smoothstep(t, 0, 0.95);
          desiredOpacity = THREE.MathUtils.smoothstep(t, 0, 0.2);
          desiredSubmerge = THREE.MathUtils.smoothstep(2.85, 1.35, dogState.y);

          const diveGoalX = THREE.MathUtils.lerp(dogState.x, dogState.targetX, 0.35);
          const diveGoalY = 0.72;
          dogState.vx = THREE.MathUtils.damp(dogState.vx, (diveGoalX - dogState.x) * 2.1, 3.8, dt);
          dogState.vy = THREE.MathUtils.damp(dogState.vy, (diveGoalY - dogState.y) * 3.4, 4.4, dt);
          dogState.vz = THREE.MathUtils.damp(dogState.vz, (dogState.targetZ - dogState.z) * 2.2, 3.0, dt);
          dogState.swimPhase += dt * (9.5 + p * 4.0);

          if (dogState.y < 2.45 && !dogState.splashedIn) {
            dogState.splashedIn = true;
            _tapHitPoint.set(dogState.x, 2.35, dogState.z);
            spawnBubbleBurst(_tapHitPoint, 28);
            spawnTapRipple(_tapHitPoint, 0xbef9ff, 2.4);
            if (dCfg.soundEffects) playDogWaterSfx('splash');
          }
        } else if (t < exitStart) {
          // Phase 2: Full-Body Underwater Doggy-Paddle Chase (Scare or Eat)!
          desiredSubmerge = 1.0;
          dogState.swimPhase += dt * (dogState.mode === 'eat' ? 14.5 : 13.0);

          // Continuous trail of bubbles from kicking paws & snout
          dogState.bubbleTimer -= dt;
          if (dogState.bubbleTimer <= 0) {
            dogState.bubbleTimer = 0.14;
            _tapHitPoint.set(
              dogState.x - dogState.facing * 0.75 + (Math.random() - 0.5) * 0.35,
              dogState.y - 0.25 + (Math.random() - 0.5) * 0.25,
              dogState.z + (Math.random() - 0.5) * 0.2
            );
            spawnBubbleBurst(_tapHitPoint, 3);
          }

          if (dogState.mode === 'scare') {
            // Chase the nearest reef fish cluster underwater!
            const candidates = fishActors.filter((a) => a.rig.species !== 'manta');
            if (candidates.length > 0 && (!dogState.targetFish || !fishActors.includes(dogState.targetFish))) {
              dogState.targetFish = candidates[Math.floor(Math.random() * candidates.length)];
            }
            if (dogState.targetFish && fishActors.includes(dogState.targetFish)) {
              dogState.targetX = THREE.MathUtils.clamp(dogState.targetFish.pos.x, -4.3, 4.3);
              dogState.targetY = THREE.MathUtils.clamp(dogState.targetFish.pos.y, -0.7, 1.45);
              dogState.targetZ = THREE.MathUtils.clamp(dogState.targetFish.pos.z + 0.12, -0.45, 0.95);
            }

            const dx = dogState.targetX - dogState.x;
            const dy = dogState.targetY - dogState.y;
            const dz = dogState.targetZ - dogState.z;
            const dist = Math.max(0.01, Math.hypot(dx, dy, dz));
            const swimSpeed = 2.95;
            dogState.vx = THREE.MathUtils.damp(dogState.vx, (dx / dist) * swimSpeed, 3.6, dt);
            dogState.vy = THREE.MathUtils.damp(
              dogState.vy,
              (dy / dist) * swimSpeed * 0.72 + Math.sin(t * 5.2) * 0.25,
              3.8,
              dt
            );
            dogState.vz = THREE.MathUtils.damp(dogState.vz, (dz / dist) * 1.4, 2.8, dt);

            // Periodic playful underwater barks that blast bubbles & scatter the whole school!
            const barkWindow = Math.abs(t - (dogState.nextBarkTime - 0.15)) < 0.42;
            desiredMouth = barkWindow ? 1.0 : 0.25 + Math.max(0, Math.sin(t * 7.0)) * 0.2;
            desiredScale = barkWindow ? 1.02 : 0.95;

            if (t >= dogState.nextBarkTime && dogState.barkCount < 2) {
              dogState.barkCount++;
              dogState.nextBarkTime = t + 1.55;
              const mouthX = dogState.x + dogState.facing * 1.1;
              _tapHitPoint.set(mouthX, dogState.y + 0.15, dogState.z);
              spawnBubbleBurst(_tapHitPoint, 22);
              spawnTapRipple(_tapHitPoint, 0x9cf7ff, 2.65);
              scareReefFishAround(_tapHitPoint, 5.6, 3.6);
              if (dCfg.soundEffects) playDogWaterSfx('bark');
              // Switch patrol sweep toward the opposite side of the tank after barking
              dogState.targetFish = null;
              dogState.targetX = dogState.x > 0 ? -3.4 : 3.4;
              dogState.targetY = -0.15 + Math.random() * 1.15;
            }
          } else {
            // EAT MODE: Swim underwater hunting target fish, open mouth wide & chomp it!
            if (!dogState.caughtFish) {
              if (!dogState.targetFish || !fishActors.includes(dogState.targetFish)) {
                const candidates = fishActors.filter((a) => a.rig.species !== 'manta');
                if (candidates.length > 0) {
                  let closest = candidates[0];
                  let bestD = Infinity;
                  for (const c of candidates) {
                    const d = Math.hypot(c.pos.x - dogState.x, c.pos.y - dogState.y);
                    if (d < bestD) {
                      bestD = d;
                      closest = c;
                    }
                  }
                  dogState.targetFish = closest;
                }
              }

              if (dogState.targetFish) {
                dogState.targetX = THREE.MathUtils.clamp(dogState.targetFish.pos.x, -4.5, 4.5);
                dogState.targetY = THREE.MathUtils.clamp(dogState.targetFish.pos.y, -0.78, 1.55);
                dogState.targetZ = THREE.MathUtils.clamp(dogState.targetFish.pos.z + 0.08, -0.45, 0.98);
              }

              const dx = dogState.targetX - dogState.x;
              const dy = dogState.targetY - dogState.y;
              const dz = dogState.targetZ - dogState.z;
              const dist = Math.max(0.01, Math.hypot(dx, dy, dz));
              const chaseSpeed = 3.55;
              dogState.vx = THREE.MathUtils.damp(dogState.vx, (dx / dist) * chaseSpeed, 4.6, dt);
              dogState.vy = THREE.MathUtils.damp(dogState.vy, (dy / dist) * chaseSpeed * 0.85, 4.6, dt);
              dogState.vz = THREE.MathUtils.damp(dogState.vz, (dz / dist) * 2.2, 3.6, dt);

              // Open mouth wide as the Pomeranian closes in for the chomp!
              const mouthX = dogState.x + dogState.facing * 1.05;
              const mouthY = dogState.y + 0.12;
              const mouthDist = dogState.targetFish
                ? Math.hypot(dogState.targetFish.pos.x - mouthX, dogState.targetFish.pos.y - mouthY)
                : dist;
              desiredMouth = mouthDist < 2.2 ? 1.0 : 0.35;
              desiredScale = mouthDist < 1.8 ? 1.03 : 0.96;

              // Check chomp catch!
              if (t > 1.35) {
                let victimIdx = -1;
                let bestD = 1.15;
                for (let i = 0; i < fishActors.length; i++) {
                  if (fishActors[i].rig.species === 'manta') continue;
                  const d = Math.hypot(
                    fishActors[i].pos.x - mouthX,
                    fishActors[i].pos.y - mouthY
                  );
                  if (d < bestD) {
                    bestD = d;
                    victimIdx = i;
                  }
                }
                if (victimIdx !== -1) {
                  dogState.caughtFish = true;
                  dogState.targetFish = null;
                  const victim = fishActors.splice(victimIdx, 1)[0];
                  const victimSpecies = victim.rig.species;
                  fishGroup.remove(victim.rig.root);
                  disposeObjectTree(victim.rig.root);

                  spawnBubbleBurst(victim.pos, 28);
                  spawnTapRipple(victim.pos, 0xffe4a2, 2.5);
                  scareReefFishAround(victim.pos, 5.4, 3.2);
                  if (dCfg.soundEffects) playDogWaterSfx('chomp');
                  onDogCatchRef.current?.();
                  pendingFishRespawns.push({ timer: 3.6, species: victimSpecies });
                  // Cruise happily forward briefly after catching the fish
                  dogState.targetX = THREE.MathUtils.clamp(dogState.x + dogState.facing * 2.6, -4.4, 4.4);
                  dogState.targetY = 0.85;
                }
              }
            } else {
              // Victory swim glide after eating!
              desiredMouth = 0.15;
              desiredScale = 0.97;
              dogState.vx = THREE.MathUtils.damp(dogState.vx, dogState.facing * 1.9, 3.0, dt);
              dogState.vy = THREE.MathUtils.damp(dogState.vy, 0.55, 3.0, dt);
              dogState.vz = THREE.MathUtils.damp(dogState.vz, 0, 3.0, dt);
            }
          }
        } else if (t < dogState.duration) {
          // Phase 3: Swim upward, breach out of the shimmering water surface & exit!
          const p = THREE.MathUtils.smoothstep(t, exitStart, dogState.duration);
          dogState.vx = THREE.MathUtils.damp(dogState.vx, dogState.facing * 1.85, 3.2, dt);
          dogState.vy = THREE.MathUtils.damp(dogState.vy, 3.85, 4.5, dt);
          dogState.vz = THREE.MathUtils.damp(dogState.vz, 0, 3.0, dt);
          dogState.swimPhase += dt * 11.5;
          desiredSubmerge = THREE.MathUtils.smoothstep(2.95, 1.65, dogState.y);
          desiredMouth = 0;
          desiredOpacity = 1 - THREE.MathUtils.smoothstep(p, 0.62, 1.0);

          if (dogState.y > 2.25 && !dogState.splashedOut) {
            dogState.splashedOut = true;
            _tapHitPoint.set(dogState.x, 2.38, dogState.z);
            spawnBubbleBurst(_tapHitPoint, 20);
            spawnTapRipple(_tapHitPoint, 0xbef9ff, 2.1);
            if (dCfg.soundEffects) playDogWaterSfx('splash');
          }
        } else {
          dogState.active = false;
          dogRig.root.visible = false;
        }

        if (dogState.active) {
          dogState.x += dogState.vx * dt * motionMul;
          dogState.y += dogState.vy * dt * motionMul;
          dogState.z = THREE.MathUtils.clamp(dogState.z + dogState.vz * dt * motionMul, -0.55, 1.05);

          // Soft tank side bounce while submerged
          if (t >= 0.95 && t < exitStart) {
            dogState.x = THREE.MathUtils.clamp(dogState.x, -4.6, 4.6);
            dogState.y = THREE.MathUtils.clamp(dogState.y, -0.82, 1.72);
          }

          if (Math.abs(dogState.vx) > 0.35) {
            dogState.facing = dogState.vx > 0 ? 1 : -1;
          }

          dogRig.root.position.set(dogState.x, dogState.y, dogState.z);
          const pitch = THREE.MathUtils.clamp(
            Math.atan2(dogState.vy, Math.max(0.85, Math.abs(dogState.vx))) * 0.72,
            -0.58,
            0.58
          );
          const targetRotZ = pitch * dogState.facing + Math.sin(dogState.swimPhase * 0.5) * 0.04;
          dogRig.root.rotation.set(
            0,
            0,
            THREE.MathUtils.damp(dogRig.root.rotation.z, targetRotZ, 7.0, dt)
          );
          const scNow = THREE.MathUtils.damp(dogRig.root.scale.x, desiredScale, 6.0, dt);
          dogRig.root.scale.setScalar(scNow);

          dogRig.uniforms.uFlipX.value = dogState.facing;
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

      // Update Instanced Fresnel Glass Oxygen Bubbles (ambient streams + interactive bursts)
      for (let i = 0; i < ambientBubbleCount; i++) {
        const b = bubbles[i];
        if (cfg.bubbles) {
          b.phase += dt * motionMul * 3.4;
          b.pos.y += b.speed * dt * motionMul * (0.85 + speedNorm * 0.45);
          b.pos.x += (Math.sin(b.phase) * 0.22 + currentX * 0.58) * dt * motionMul;
          b.pos.z += Math.cos(b.phase * 0.8) * 0.12 * dt * motionMul;

          if (b.pos.y > 2.68) {
            if (i < 14) {
              const rx = (Math.random() - 0.5) * 9.2;
              const rz = -0.8 + Math.random() * 2.55;
              b.pos.set(rx, getSandFloorHeight(rx, rz) + 0.12, rz);
            } else {
              const vent = bubbleVents[b.ventIndex];
              b.pos.set(
                vent[0] + (Math.random() - 0.5) * 0.85,
                getSandFloorHeight(vent[0], vent[1]) + 0.1,
                vent[1] + (Math.random() - 0.5) * 0.65
              );
            }
          }
          _dummy.position.copy(b.pos);
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.set(b.scale, b.scale * 0.92, b.scale);
        } else {
          _dummy.scale.set(0, 0, 0);
        }
        _dummy.updateMatrix();
        bubbleInst.setMatrixAt(i, _dummy.matrix);
      }

      // Interactive tap/poke burst bubbles (always visible even if ambient bubbles are off!)
      for (let i = burstBubbles.length - 1; i >= 0; i--) {
        const bb = burstBubbles[i];
        bb.life += dt;
        bb.pos.addScaledVector(bb.vel, dt * motionMul);
        bb.vel.x *= Math.exp(-1.8 * dt);
        bb.vel.z *= Math.exp(-1.8 * dt);
        bb.vel.y = Math.min(bb.vel.y + 0.5 * dt, 1.8);
        if (bb.life >= bb.maxLife || bb.pos.y > 2.68) {
          burstBubbles.splice(i, 1);
        }
      }
      for (let j = 0; j < maxBurstBubbles; j++) {
        const slot = ambientBubbleCount + j;
        if (j < burstBubbles.length) {
          const bb = burstBubbles[j];
          const fade = 1 - Math.pow(bb.life / bb.maxLife, 2);
          _dummy.position.copy(bb.pos);
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.set(bb.scale * fade, bb.scale * fade * 0.92, bb.scale * fade);
        } else {
          _dummy.scale.set(0, 0, 0);
        }
        _dummy.updateMatrix();
        bubbleInst.setMatrixAt(slot, _dummy.matrix);
      }
      bubbleInst.visible = cfg.bubbles || burstBubbles.length > 0;
      bubbleInst.instanceMatrix.needsUpdate = true;

      // Update Drifting Sparkling Plankton Motes
      const mAttr = moteGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < moteCount; i++) {
        motePhases[i] += dt * motionMul * 1.1;
        let mx = mAttr.getX(i) + currentX * (0.42 + speedNorm * 0.72) * dt * motionMul;
        let my = mAttr.getY(i) + Math.sin(motePhases[i]) * 0.07 * dt * motionMul;
        if (mx > 6.6) mx = -6.6;
        if (mx < -6.6) mx = 6.6;
        if (my > 2.5) my = -2.0;
        if (my < -2.2) my = 2.4;
        mAttr.setXY(i, mx, my);
      }
      mAttr.needsUpdate = true;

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

      rebuildFishRef.current = null;
      spawnFoodRef.current = null;
      applyThemeRef.current = null;
      triggerDogRef.current = null;
      handleTapRef.current = null;

      dogRig.dispose();

      for (const rp of tapRipples) {
        rp.mat.dispose();
      }
      rippleGeo.dispose();

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh || (obj as THREE.Points).isPoints) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else if (m.material) {
            (m.material as THREE.Material).dispose();
          }
        }
      });

      backdropTexture?.dispose();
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
      <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-b from-[#0E6A8E] to-[#042336] p-8 text-center">
        <p className="font-serif text-2xl text-[#F4EFE6]">Hồ cá biển 3D</p>
        <p className="mt-2 text-sm text-[#D6CFC4] max-w-md">
          Thiết bị hiện tại chưa bật tăng tốc đồ họa WebGL để hiển thị bể cá 3D. Vui lòng bật tăng tốc phần cứng trên trình duyệt.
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
      aria-label="Hồ cá biển 3D mô phỏng chân thực — chạm vào cá để chọc hoặc chạm vào nước để thả thức ăn"
      className={`w-full h-full overflow-hidden ${brightnessClass}`}
    />
  );
};
