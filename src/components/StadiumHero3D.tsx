import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  ARENA_MOODS,
  type AnimationMode,
  type ArenaMood,
} from '../engine/categoryThemes';
import {
  createEnergyRibbonShader,
  createFloodlightShader,
  createFresnelAuraShader,
  createShotTrailShader,
  createStadiumFloorShader,
} from '../engine/stadiumShaders';
import {
  createBroadcastIdleClip,
  createDropKickClip,
  createMatchballTextures,
  createRibbonCurves,
} from '../engine/stadiumBuilder';

interface StadiumHero3DProps {
  /** 'hero' frames the matchball prominently beside Home copy; 'ambient' softens it behind inner pages. */
  variant?: 'hero' | 'ambient';
  className?: string;
}

const SHOWREEL_SEQUENCE: { mode: AnimationMode; mood: ArenaMood; duration: number }[] = [
  { mode: 'broadcast', mood: 'emerald', duration: 9.0 },
  { mode: 'freekick', mood: 'cyan', duration: 8.7 },
  { mode: 'vortex', mood: 'gold', duration: 8.5 },
  { mode: 'dropkick', mood: 'emerald', duration: 7.5 },
  { mode: 'broadcast', mood: 'cyan', duration: 9.0 },
  { mode: 'freekick', mood: 'gold', duration: 8.7 },
  { mode: 'vortex', mood: 'cyan', duration: 8.5 },
  { mode: 'dropkick', mood: 'gold', duration: 7.5 },
];

// Pre-allocated math helpers at module scope (zero GC inside animation tick)
const _dummy = new THREE.Object3D();
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _colorA = new THREE.Color();
const _colorB = new THREE.Color();
const _colorKey = new THREE.Color();
const _colorRim = new THREE.Color();
const _colorFog = new THREE.Color();
const _sparkColor = new THREE.Color();

interface BurstParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  rotX: number;
  rotY: number;
  vRot: number;
  scale: number;
}

interface AmbientMote {
  radius: number;
  angle: number;
  y: number;
  speed: number;
  angSpeed: number;
  phase: number;
  scale: number;
}

/**
 * Autonomous, full-viewport Three.js 3D stadium background playground.
 * Animation sequences and lighting themes are orchestrated automatically
 * and cannot be modified by users.
 */
export function StadiumHero3D({
  variant = 'hero',
  className = '',
}: StadiumHero3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const variantRef = useRef<'hero' | 'ambient'>(variant);
  const [webglError, setWebglError] = useState(false);

  useEffect(() => {
    variantRef.current = variant;
  }, [variant]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Software WebGL probe (cost/pacing only; identical scene content for all devices)
    const isSoftwareGl = (() => {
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
    })();

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x000000, 0);

    const initW = Math.max(container.clientWidth, 320);
    const initH = Math.max(container.clientHeight, 320);
    renderer.setSize(initW, initH);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.pointerEvents = 'none';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    let chapterIdx = 0;
    let chapterTimer = 0;
    let activeMode: AnimationMode = SHOWREEL_SEQUENCE[0].mode;
    let activeMoodKey: ArenaMood = SHOWREEL_SEQUENCE[0].mood;
    const initialMood = ARENA_MOODS[activeMoodKey];
    scene.fog = new THREE.FogExp2(initialMood.fogHex, 0.04);

    // Studio reflection environment for brushed gold/cyan metallic gleam
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, initW / initH, 0.1, 80);
    camera.position.set(1.6, 1.8, 7.8);

    // Framing anchor: shifts hero 3D focal point rightward on wide desktop Hero screens,
    // and smoothly centers it in ambient background mode across inner pages
    const stageGroup = new THREE.Group();
    const getTargetStageOffsetX = (w: number) =>
      variantRef.current === 'hero' && w >= 1024 ? 2.15 : 0;
    const getTargetStageOffsetY = (w: number) =>
      variantRef.current === 'hero' ? (w >= 1024 ? 0.32 : 0.15) : -0.1;
    stageGroup.position.x = getTargetStageOffsetX(initW);
    stageGroup.position.y = getTargetStageOffsetY(initW);
    scene.add(stageGroup);

    // Optional real-GPU Bloom Post-Processing Pipeline (skipped on software WebGL)
    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    if (!isSoftwareGl) {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(initW, initH),
        0.52,
        0.48,
        0.78
      );
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
    }

    // ---- 3-Point Warm/Cool Stadium Lighting Rig ----
    const hemiLight = new THREE.HemisphereLight(0xd2ebff, 0x091b14, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(initialMood.lightKeyHex, 2.5);
    keyLight.position.set(5.5, 7.5, 6.2);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 24;
    keyLight.shadow.camera.left = -5;
    keyLight.shadow.camera.right = 5;
    keyLight.shadow.camera.top = 5;
    keyLight.shadow.camera.bottom = -5;
    keyLight.shadow.bias = -0.0005;
    stageGroup.add(keyLight);

    const rimLight = new THREE.DirectionalLight(initialMood.lightRimHex, 1.9);
    rimLight.position.set(-5.0, 4.0, -4.5);
    stageGroup.add(rimLight);

    const coreLight = new THREE.PointLight(initialMood.pitchGlowHex, 3.2, 12, 1.6);
    coreLight.position.set(0, -1.1, 0.5);
    stageGroup.add(coreLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // ---- 1. Custom GLSL Holographic Turf & Tactical Wave Floor ----
    const floorMat = createStadiumFloorShader(
      initialMood.ringBHex,
      initialMood.ringAHex,
      0x22d3ee
    );
    const floorGeo = new THREE.PlaneGeometry(24, 24, 1, 1);
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -1.68;
    stageGroup.add(floorMesh);

    // ---- 2. Chamfered Pedestal & Luminous Center Crown ----
    const pedGeo = new THREE.CylinderGeometry(1.18, 1.38, 0.14, 48);
    const pedMat = new THREE.MeshStandardMaterial({
      color: 0x0b1320,
      metalness: 0.78,
      roughness: 0.36,
    });
    const pedBase = new THREE.Mesh(pedGeo, pedMat);
    pedBase.position.y = -1.61;
    stageGroup.add(pedBase);

    const pedRimGeo = new THREE.TorusGeometry(1.24, 0.028, 12, 72);
    const pedRimMat = new THREE.MeshStandardMaterial({
      color: initialMood.ringBHex,
      emissive: initialMood.ringBHex,
      emissiveIntensity: 1.35,
      metalness: 0.45,
      roughness: 0.2,
    });
    const pedRim = new THREE.Mesh(pedRimGeo, pedRimMat);
    pedRim.rotation.x = Math.PI / 2;
    pedRim.position.y = -1.54;
    stageGroup.add(pedRim);

    // ---- 3. 360° Architectural Stadium Crown LED Arches (InstancedMesh) ----
    const ledCount = 48;
    const ledGeo = new THREE.BoxGeometry(0.11, 0.04, 0.36);
    const ledMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.88,
    });
    const stadiumLeds = new THREE.InstancedMesh(ledGeo, ledMat, ledCount);
    const ledRadius = 4.65;
    for (let i = 0; i < ledCount; i++) {
      const a = (i / ledCount) * Math.PI * 2;
      _dummy.position.set(
        Math.cos(a) * ledRadius,
        -1.56 + Math.sin(a * 2) * 0.02,
        Math.sin(a) * ledRadius
      );
      _dummy.rotation.set(0, -a + Math.PI / 2, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      stadiumLeds.setMatrixAt(i, _dummy.matrix);
      stadiumLeds.setColorAt(i, new THREE.Color(initialMood.ringBHex));
    }
    stadiumLeds.instanceMatrix.needsUpdate = true;
    if (stadiumLeds.instanceColor) stadiumLeds.instanceColor.needsUpdate = true;
    stadiumLeds.computeBoundingSphere();
    stageGroup.add(stadiumLeds);

    // ---- 4. Hero Matchball Rig (Driven by THREE.AnimationMixer + Fresnel Aura) ----
    const ballRig = new THREE.Group();
    ballRig.position.set(0, 0.36, 0);
    stageGroup.add(ballRig);

    const { albedoMap, bumpMap } = createMatchballTextures(maxAniso);
    const ballGeo = new THREE.SphereGeometry(1.02, 48, 36);
    const ballMat = new THREE.MeshPhysicalMaterial({
      map: albedoMap,
      bumpMap,
      bumpScale: 0.036,
      roughness: 0.34,
      metalness: 0.08,
      clearcoat: 0.78,
      clearcoatRoughness: 0.16,
    });
    const ballMesh = new THREE.Mesh(ballGeo, ballMat);
    ballMesh.castShadow = !isSoftwareGl;
    ballMesh.receiveShadow = !isSoftwareGl;
    ballRig.add(ballMesh);

    // Metallic equatorial seam
    const seamGeo = new THREE.TorusGeometry(1.028, 0.016, 12, 64);
    const seamMat = new THREE.MeshPhysicalMaterial({
      color: initialMood.ringAHex,
      emissive: initialMood.ringAHex,
      emissiveIntensity: 0.35,
      metalness: 0.94,
      roughness: 0.18,
      anisotropy: 0.75,
    });
    const seamRing = new THREE.Mesh(seamGeo, seamMat);
    seamRing.rotation.x = Math.PI / 2;
    ballMesh.add(seamRing);

    // GLSL Fresnel Plasma Energy Shell wrapping the matchball
    const auraGeo = new THREE.SphereGeometry(1.13, 36, 28);
    const auraMat = createFresnelAuraShader(
      initialMood.ringBHex,
      initialMood.ringAHex
    );
    const auraMesh = new THREE.Mesh(auraGeo, auraMat);
    ballRig.add(auraMesh);

    // ---- 5. Gyroscopic Championship Rings + Instanced Beacons ----
    const gyroGroup = new THREE.Group();
    gyroGroup.position.set(0, 0.36, 0);
    stageGroup.add(gyroGroup);

    const ringAGeo = new THREE.TorusGeometry(1.66, 0.036, 16, 96);
    const ringAMat = new THREE.MeshPhysicalMaterial({
      color: initialMood.ringAHex,
      emissive: initialMood.ringAHex,
      emissiveIntensity: 0.42,
      metalness: 0.95,
      roughness: 0.16,
      anisotropy: 0.85,
      clearcoat: 0.7,
    });
    const ringA = new THREE.Mesh(ringAGeo, ringAMat);
    ringA.rotation.set(Math.PI * 0.38, 0.2, 0.14);
    gyroGroup.add(ringA);

    const ringBGeo = new THREE.TorusGeometry(1.34, 0.022, 12, 80);
    const ringBMat = new THREE.MeshStandardMaterial({
      color: initialMood.ringBHex,
      emissive: initialMood.ringBHex,
      emissiveIntensity: 0.95,
      metalness: 0.78,
      roughness: 0.22,
    });
    const ringB = new THREE.Mesh(ringBGeo, ringBMat);
    ringB.rotation.set(-Math.PI * 0.28, 0.45, -0.2);
    gyroGroup.add(ringB);

    const beaconCount = 12;
    const beaconGeo = new THREE.OctahedronGeometry(0.072, 0);
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: initialMood.ringAHex,
      emissiveIntensity: 1.15,
      metalness: 0.85,
      roughness: 0.14,
    });
    const beacons = new THREE.InstancedMesh(beaconGeo, beaconMat, beaconCount);
    for (let i = 0; i < beaconCount; i++) {
      const a = (i / beaconCount) * Math.PI * 2;
      _dummy.position.set(Math.cos(a) * 1.66, Math.sin(a) * 1.66, 0);
      const s = i % 3 === 0 ? 1.25 : 0.82;
      _dummy.scale.set(s, s, s);
      _dummy.rotation.set(a, a * 0.5, 0);
      _dummy.updateMatrix();
      beacons.setMatrixAt(i, _dummy.matrix);
    }
    beacons.instanceMatrix.needsUpdate = true;
    beacons.computeBoundingSphere();
    ringA.add(beacons);

    // ---- 6. Three CatmullRomCurve3 Energy Ribbons + Comet Orbs ----
    const { ribbonA, ribbonB, ribbonC, freeKickCurve } = createRibbonCurves();

    const ribbonAGeo = new THREE.TubeGeometry(ribbonA, 96, 0.024, 8, true);
    const ribbonAMat = createEnergyRibbonShader(initialMood.ringBHex, 1.35, 0);
    const ribbonMeshA = new THREE.Mesh(ribbonAGeo, ribbonAMat);
    ribbonMeshA.position.y = 0.25;
    stageGroup.add(ribbonMeshA);

    const ribbonBGeo = new THREE.TubeGeometry(ribbonB, 96, 0.02, 8, true);
    const ribbonBMat = createEnergyRibbonShader(initialMood.ringAHex, 1.05, 0.35);
    const ribbonMeshB = new THREE.Mesh(ribbonBGeo, ribbonBMat);
    ribbonMeshB.position.y = 0.28;
    stageGroup.add(ribbonMeshB);

    const ribbonCGeo = new THREE.TubeGeometry(ribbonC, 80, 0.015, 8, true);
    const ribbonCMat = createEnergyRibbonShader(0x22d3ee, 1.75, 0.7);
    const ribbonMeshC = new THREE.Mesh(ribbonCGeo, ribbonCMat);
    ribbonMeshC.position.y = 0.3;
    stageGroup.add(ribbonMeshC);

    // Glowing comet orbs riding along the curves
    const cometGeo = new THREE.SphereGeometry(0.082, 16, 16);
    const cometMatA = new THREE.MeshBasicMaterial({ color: initialMood.ringBHex });
    const cometMatB = new THREE.MeshBasicMaterial({ color: initialMood.ringAHex });
    const cometOrbA = new THREE.Mesh(cometGeo, cometMatA);
    const cometOrbB = new THREE.Mesh(cometGeo, cometMatB);
    stageGroup.add(cometOrbA, cometOrbB);

    // ---- 7. Banana Free-Kick Tracer Ribbon (for Curved Shot mode) ----
    const shotGeo = new THREE.TubeGeometry(freeKickCurve, 80, 0.055, 8, false);
    const shotMat = createShotTrailShader(initialMood.ringAHex);
    const shotMesh = new THREE.Mesh(shotGeo, shotMat);
    stageGroup.add(shotMesh);

    // ---- 8. GLSL Volumetric Sweeping Stadium Floodlight Beams ----
    const beamGeo = new THREE.PlaneGeometry(5.6, 10.5);
    const beamMatA = createFloodlightShader(initialMood.ringBHex);
    const beamA = new THREE.Mesh(beamGeo, beamMatA);
    beamA.position.set(-2.9, 2.2, -3.2);
    beamA.rotation.z = -0.38;
    stageGroup.add(beamA);

    const beamMatB = createFloodlightShader(initialMood.ringAHex);
    const beamB = new THREE.Mesh(beamGeo, beamMatB);
    beamB.position.set(2.9, 2.3, -3.4);
    beamB.rotation.z = 0.4;
    stageGroup.add(beamB);

    // ---- 9. Ambient Swirling Stadium Embers / Vortex Tunnel (96 InstancedMesh) ----
    const ambientCount = 96;
    const moteGeo = new THREE.OctahedronGeometry(0.042, 0);
    const moteMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.85,
    });
    const ambientMotes = new THREE.InstancedMesh(moteGeo, moteMat, ambientCount);
    const ambientData: AmbientMote[] = [];
    const sparkPalette = [
      new THREE.Color(0x22c55e),
      new THREE.Color(0x38bdf8),
      new THREE.Color(0xfacc15),
      new THREE.Color(0xa78bfa),
    ];
    for (let i = 0; i < ambientCount; i++) {
      ambientData.push({
        radius: 1.7 + Math.random() * 4.1,
        angle: Math.random() * Math.PI * 2,
        y: -1.45 + Math.random() * 4.6,
        speed: 0.25 + Math.random() * 0.5,
        angSpeed: (0.28 + Math.random() * 0.42) * (i % 2 === 0 ? 1 : -1),
        phase: Math.random() * Math.PI * 2,
        scale: 0.55 + Math.random() * 1.15,
      });
      ambientMotes.setColorAt(i, sparkPalette[i % sparkPalette.length]);
    }
    if (ambientMotes.instanceColor) ambientMotes.instanceColor.needsUpdate = true;
    ambientMotes.frustumCulled = false;
    stageGroup.add(ambientMotes);

    // ---- 10. Physics Goal-Burst Celebration System (160 Instanced Sparks) ----
    const burstCount = 160;
    const burstGeo = new THREE.BoxGeometry(0.065, 0.065, 0.02);
    const burstMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
    });
    const burstMesh = new THREE.InstancedMesh(burstGeo, burstMat, burstCount);
    const bursts: BurstParticle[] = [];
    for (let i = 0; i < burstCount; i++) {
      bursts.push({
        x: 0,
        y: -99,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        rotX: 0,
        rotY: 0,
        vRot: 0,
        scale: 0,
      });
      burstMesh.setColorAt(i, sparkPalette[i % sparkPalette.length]);
    }
    if (burstMesh.instanceColor) burstMesh.instanceColor.needsUpdate = true;
    burstMesh.frustumCulled = false;
    stageGroup.add(burstMesh);

    // ---- 11. Official THREE.AnimationMixer Keyframe Choreography ----
    const mixer = new THREE.AnimationMixer(ballRig);
    const broadcastClip = createBroadcastIdleClip();
    const dropKickClip = createDropKickClip();
    const broadcastAction = mixer.clipAction(broadcastClip);
    const dropKickAction = mixer.clipAction(dropKickClip);
    broadcastAction.play();

    // Pre-warm shaders on real GPUs
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // ---- Autonomous Showreel Director State (Locked — no user controls) ----
    let elapsed = 0;
    let spinImpulse = 0;
    let shockProgress = 1;
    let freeKickTimer = 0;
    let freeKickBursted = false;
    let lastDropBounceIdx = -1;

    const triggerBurst = (origin?: THREE.Vector3, power = 1.0) => {
      const ox = origin ? origin.x : ballRig.position.x;
      const oy = origin ? origin.y : ballRig.position.y;
      const oz = origin ? origin.z : ballRig.position.z;
      const currentMoodObj = ARENA_MOODS[activeMoodKey];
      const paletteHex = [
        currentMoodObj.ringBHex,
        currentMoodObj.ringAHex,
        0x38bdf8,
        0xffffff,
      ];

      for (let i = 0; i < burstCount; i++) {
        const p = bursts[i];
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const speed = (2.1 + Math.random() * 4.8) * power;
        p.x = ox;
        p.y = oy;
        p.z = oz;
        p.vx = Math.sin(phi) * Math.cos(theta) * speed;
        p.vy = Math.abs(Math.cos(phi)) * speed * 1.15 + 1.2;
        p.vz = Math.sin(phi) * Math.sin(theta) * speed;
        p.maxLife = 0.85 + Math.random() * 0.95;
        p.life = p.maxLife;
        p.rotX = Math.random() * Math.PI;
        p.rotY = Math.random() * Math.PI;
        p.vRot = (Math.random() - 0.5) * 14;
        p.scale = 0.7 + Math.random() * 1.1;
        _sparkColor.setHex(paletteHex[i % paletteHex.length]);
        burstMesh.setColorAt(i, _sparkColor);
      }
      if (burstMesh.instanceColor) burstMesh.instanceColor.needsUpdate = true;

      shockProgress = 0;
      spinImpulse = Math.min(spinImpulse + 8.5, 16);
    };

    const applyModeTransition = (nextMode: AnimationMode) => {
      shockProgress = 0;
      if (nextMode === 'dropkick') {
        broadcastAction.fadeOut(0.35);
        dropKickAction.reset().fadeIn(0.35).play();
        lastDropBounceIdx = -1;
      } else {
        dropKickAction.fadeOut(0.35);
        broadcastAction.reset().fadeIn(0.35).play();
      }
      if (nextMode === 'freekick') {
        freeKickTimer = 0;
        freeKickBursted = false;
      }
      if (nextMode === 'vortex') {
        spinImpulse = Math.max(spinImpulse, 9.5);
      }
    };

    // Fire an initial welcome spark shockwave
    shockProgress = 0;

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    let viewportW = initW;
    const onResize = () => {
      const w = Math.max(container.clientWidth, 240);
      const h = Math.max(container.clientHeight, 240);
      viewportW = w;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (composer) composer.setSize(w, h);
      if (bloomPass) bloomPass.resolution.set(w, h);
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);

    // ---- Software-WebGL-Safe Frame Scheduler ----
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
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

    const updateFrame = (dt: number) => {
      elapsed += dt;

      // Advance locked autonomous Showreel Director
      chapterTimer += dt;
      const currentChapter = SHOWREEL_SEQUENCE[chapterIdx];
      if (chapterTimer >= currentChapter.duration) {
        chapterTimer = 0;
        chapterIdx = (chapterIdx + 1) % SHOWREEL_SEQUENCE.length;
        const nextChapter = SHOWREEL_SEQUENCE[chapterIdx];
        activeMode = nextChapter.mode;
        activeMoodKey = nextChapter.mood;
        applyModeTransition(activeMode);
        triggerBurst(undefined, 0.95);
      }
      const activeMood = ARENA_MOODS[activeMoodKey];

      // Smoothly cross-fade all colors toward active lighting theme
      _colorA.setHex(activeMood.ringAHex);
      _colorB.setHex(activeMood.ringBHex);
      _colorKey.setHex(activeMood.lightKeyHex);
      _colorRim.setHex(activeMood.lightRimHex);
      _colorFog.set(activeMood.fogHex);

      const fade = 1 - Math.exp(-3.8 * dt);
      ringAMat.color.lerp(_colorA, fade);
      ringAMat.emissive.lerp(_colorA, fade);
      seamMat.color.lerp(_colorA, fade);
      seamMat.emissive.lerp(_colorA, fade);
      beaconMat.emissive.lerp(_colorA, fade);
      ribbonBMat.uniforms.uColor.value.lerp(_colorA, fade);
      cometMatB.color.lerp(_colorA, fade);
      shotMat.uniforms.uColor.value.lerp(_colorA, fade);
      beamMatB.uniforms.uColor.value.lerp(_colorA, fade);
      floorMat.uniforms.uSecondary.value.lerp(_colorA, fade);
      auraMat.uniforms.uSecondary.value.lerp(_colorA, fade);

      ringBMat.color.lerp(_colorB, fade);
      ringBMat.emissive.lerp(_colorB, fade);
      pedRimMat.color.lerp(_colorB, fade);
      pedRimMat.emissive.lerp(_colorB, fade);
      ribbonAMat.uniforms.uColor.value.lerp(_colorB, fade);
      cometMatA.color.lerp(_colorB, fade);
      beamMatA.uniforms.uColor.value.lerp(_colorB, fade);
      floorMat.uniforms.uPrimary.value.lerp(_colorB, fade);
      auraMat.uniforms.uPrimary.value.lerp(_colorB, fade);

      keyLight.color.lerp(_colorKey, fade);
      rimLight.color.lerp(_colorRim, fade);
      coreLight.color.lerp(_colorB, fade);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.lerp(_colorFog, fade);
      }

      // Advance keyframed AnimationMixer
      mixer.update(dt);

      // Advance shockwave pulse
      if (shockProgress < 1) {
        shockProgress = Math.min(1, shockProgress + dt * 0.85);
      }

      // Update shader uniforms
      const isVortex = activeMode === 'vortex';
      const energyTarget = isVortex ? 1.85 : activeMode === 'freekick' ? 1.45 : 1.05;
      floorMat.uniforms.uTime.value = elapsed;
      floorMat.uniforms.uShockProgress.value = shockProgress;
      floorMat.uniforms.uEnergy.value = THREE.MathUtils.damp(
        floorMat.uniforms.uEnergy.value,
        energyTarget,
        4,
        dt
      );
      auraMat.uniforms.uTime.value = elapsed;
      auraMat.uniforms.uIntensity.value = THREE.MathUtils.damp(
        auraMat.uniforms.uIntensity.value,
        isVortex ? 1.15 : 0.62 + (1 - shockProgress) * 0.65,
        4.5,
        dt
      );
      ribbonAMat.uniforms.uTime.value = elapsed;
      ribbonBMat.uniforms.uTime.value = elapsed;
      ribbonCMat.uniforms.uTime.value = elapsed;
      const ribbonSpeed = isVortex ? 3.2 : 1.35;
      ribbonAMat.uniforms.uSpeed.value = THREE.MathUtils.damp(
        ribbonAMat.uniforms.uSpeed.value,
        ribbonSpeed,
        3.5,
        dt
      );
      ribbonBMat.uniforms.uSpeed.value = ribbonAMat.uniforms.uSpeed.value * 0.82;
      ribbonCMat.uniforms.uSpeed.value = ribbonAMat.uniforms.uSpeed.value * 1.25;
      beamMatA.uniforms.uTime.value = elapsed;
      beamMatB.uniforms.uTime.value = elapsed;

      // Mode-specific choreography
      let spinRate = isVortex ? 3.4 : 0.82;
      if (activeMode === 'freekick') {
        freeKickTimer = (freeKickTimer + dt) % 2.9;
        const t = Math.min(freeKickTimer / 1.45, 1);
        const eased = 1 - Math.pow(1 - t, 2.2);
        freeKickCurve.getPointAt(eased, _vecA);
        ballRig.position.copy(_vecA);
        const s = 1.0 - Math.sin(eased * Math.PI) * 0.14;
        ballRig.scale.setScalar(s);
        gyroGroup.position.lerp(_vecA, 1 - Math.exp(-3.2 * dt));
        shotMat.uniforms.uProgress.value = eased;
        shotMat.uniforms.uOpacity.value =
          freeKickTimer < 1.55
            ? 0.95
            : Math.max(0, 1 - (freeKickTimer - 1.55) / 1.1);
        spinRate = 6.2;
        if (t >= 0.98 && !freeKickBursted) {
          freeKickBursted = true;
          triggerBurst(_vecA, 1.3);
        }
        if (freeKickTimer < 0.15) freeKickBursted = false;
      } else {
        shotMat.uniforms.uOpacity.value = THREE.MathUtils.damp(
          shotMat.uniforms.uOpacity.value,
          0,
          6,
          dt
        );
        gyroGroup.position.lerp(ballRig.position, 1 - Math.exp(-4.5 * dt));

        // Trigger shockwave & sparks on Drop Kick slam frames
        if (activeMode === 'dropkick') {
          const ct = dropKickAction.time;
          const slamIdx =
            ct >= 0.52 && ct <= 0.62 ? 0 : ct >= 1.46 && ct <= 1.56 ? 1 : -1;
          if (slamIdx !== -1 && slamIdx !== lastDropBounceIdx) {
            lastDropBounceIdx = slamIdx;
            _vecB.set(0, -1.42, 0);
            triggerBurst(_vecB, slamIdx === 0 ? 1.25 : 0.72);
          }
          if (ct < 0.2) lastDropBounceIdx = -1;
        } else {
          // Ensure scale resets cleanly when leaving dropkick
          ballRig.scale.x = THREE.MathUtils.damp(ballRig.scale.x, 1, 6, dt);
          ballRig.scale.y = THREE.MathUtils.damp(ballRig.scale.y, 1, 6, dt);
          ballRig.scale.z = THREE.MathUtils.damp(ballRig.scale.z, 1, 6, dt);
        }
      }

      // Ball spin + decaying impulse
      spinImpulse = THREE.MathUtils.damp(spinImpulse, 0, 2.0, dt);
      ballMesh.rotation.y += (spinRate + spinImpulse) * dt;
      ballMesh.rotation.x += (0.28 + spinImpulse * 0.42) * dt;

      // Gyroscopic rings accelerate dramatically in Vortex mode
      const gyroMult = isVortex ? 3.2 : 1.0;
      ringA.rotation.z += 0.58 * gyroMult * dt;
      ringA.rotation.y = 0.2 + Math.sin(elapsed * 0.7) * 0.35;
      ringB.rotation.z -= 0.92 * gyroMult * dt;
      ringB.rotation.x = -Math.PI * 0.28 + Math.cos(elapsed * 0.85) * 0.28;

      // Ribbon gentle orbital sway
      ribbonMeshA.rotation.y = elapsed * (isVortex ? 0.55 : 0.14);
      ribbonMeshB.rotation.y = -elapsed * (isVortex ? 0.72 : 0.18);
      ribbonMeshC.rotation.y = elapsed * (isVortex ? 0.92 : 0.22);

      // Comet orbs race continuously along CatmullRomCurve3 paths
      const tA = (elapsed * (isVortex ? 0.62 : 0.28)) % 1;
      const tB = (elapsed * (isVortex ? 0.78 : 0.34) + 0.45) % 1;
      ribbonA.getPointAt(tA, cometOrbA.position);
      cometOrbA.position.applyAxisAngle(THREE.Object3D.DEFAULT_UP, ribbonMeshA.rotation.y);
      cometOrbA.position.y += 0.25;
      ribbonB.getPointAt(tB, cometOrbB.position);
      cometOrbB.position.applyAxisAngle(THREE.Object3D.DEFAULT_UP, ribbonMeshB.rotation.y);
      cometOrbB.position.y += 0.28;

      // 360° stadium LED traveling wave around arena ring
      for (let i = 0; i < ledCount; i++) {
        const wave = Math.sin((i / ledCount) * Math.PI * 2 * 3 - elapsed * (isVortex ? 7.5 : 3.2)) * 0.5 + 0.5;
        _sparkColor.copy(_colorB).lerp(_colorA, wave);
        if (wave > 0.82) _sparkColor.lerp(new THREE.Color(0xffffff), 0.38);
        stadiumLeds.setColorAt(i, _sparkColor);
      }
      if (stadiumLeds.instanceColor) stadiumLeds.instanceColor.needsUpdate = true;

      // Sweeping floodlight beams overhead
      beamA.rotation.z = -0.38 + Math.sin(elapsed * 0.75) * 0.18;
      beamB.rotation.z = 0.4 + Math.cos(elapsed * 0.68) * 0.18;

      // Swirling ambient orbital particles / vortex spiral
      for (let i = 0; i < ambientCount; i++) {
        const m = ambientData[i];
        m.angle += m.angSpeed * (isVortex ? 2.8 : 0.85) * dt;
        m.y += m.speed * (isVortex ? 2.1 : 1.0) * dt;
        if (m.y > 3.2) m.y = -1.55;
        const rad = isVortex ? m.radius * 0.72 + Math.sin(elapsed * 2 + m.phase) * 0.2 : m.radius;
        _dummy.position.set(
          Math.cos(m.angle) * rad,
          m.y,
          Math.sin(m.angle) * rad
        );
        const s = m.scale * (0.75 + Math.sin(elapsed * 3.1 + m.phase) * 0.25);
        _dummy.scale.setScalar(s);
        _dummy.rotation.set(elapsed + m.phase, elapsed * 1.3, 0);
        _dummy.updateMatrix();
        ambientMotes.setMatrixAt(i, _dummy.matrix);
      }
      ambientMotes.instanceMatrix.needsUpdate = true;

      // Physics goal-burst confetti / spark particles
      let dirtyBurst = false;
      for (let i = 0; i < burstCount; i++) {
        const p = bursts[i];
        if (p.life > 0) {
          p.life = Math.max(0, p.life - dt);
          p.vy -= 7.8 * dt;
          p.vx *= 1 - 0.8 * dt;
          p.vz *= 1 - 0.8 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          if (p.y < -1.58) {
            p.y = -1.58;
            p.vy *= -0.45;
          }
          p.rotX += p.vRot * dt;
          p.rotY += p.vRot * 0.7 * dt;
          const lifeFrac = p.life / p.maxLife;
          _dummy.position.set(p.x, p.y, p.z);
          _dummy.rotation.set(p.rotX, p.rotY, 0);
          _dummy.scale.setScalar(p.scale * lifeFrac);
          dirtyBurst = true;
        } else {
          _dummy.position.set(0, -99, 0);
          _dummy.scale.setScalar(0);
        }
        _dummy.updateMatrix();
        burstMesh.setMatrixAt(i, _dummy.matrix);
      }
      if (dirtyBurst || shockProgress < 0.05) {
        burstMesh.instanceMatrix.needsUpdate = true;
      }

      // Smoothly reposition stage between Hero (offset right) and Ambient inner pages (centered)
      stageGroup.position.x = THREE.MathUtils.damp(
        stageGroup.position.x,
        getTargetStageOffsetX(viewportW),
        2.8,
        dt
      );
      stageGroup.position.y = THREE.MathUtils.damp(
        stageGroup.position.y,
        getTargetStageOffsetY(viewportW),
        2.8,
        dt
      );

      // Autonomous cinematic camera rail choreography (locked, non-interactive)
      const isAmbient = variantRef.current === 'ambient';
      const railX = Math.sin(elapsed * 0.29) * (isVortex ? 1.5 : 0.95);
      const railY = Math.cos(elapsed * 0.22) * 0.36;
      const targetCamX = railX;
      const targetCamY = 1.68 + railY;
      const targetCamZ = isAmbient
        ? 9.4
        : activeMode === 'freekick'
          ? 8.5
          : isVortex
            ? 7.0
            : 7.8;

      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamX, 2.2, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamY, 2.2, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamZ, 2.2, dt);
      camera.lookAt(stageGroup.position.x * 0.5, stageGroup.position.y + 0.08, 0);
    };

    const renderFrame = () => {
      if (composer) composer.render();
      else renderer.render(scene, camera);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      updateFrame(dt);
      renderFrame();
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (prefersReducedMotion) {
      updateFrame(0.016);
      renderFrame();
    } else {
      tick();
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);

      mixer.stopAllAction();
      mixer.uncacheRoot(ballRig);
      albedoMap.dispose();
      bumpMap.dispose();
      envRT.dispose();

      floorGeo.dispose();
      floorMat.dispose();
      pedGeo.dispose();
      pedMat.dispose();
      pedRimGeo.dispose();
      pedRimMat.dispose();
      ledGeo.dispose();
      ledMat.dispose();
      ballGeo.dispose();
      ballMat.dispose();
      seamGeo.dispose();
      seamMat.dispose();
      auraGeo.dispose();
      auraMat.dispose();
      ringAGeo.dispose();
      ringAMat.dispose();
      ringBGeo.dispose();
      ringBMat.dispose();
      beaconGeo.dispose();
      beaconMat.dispose();
      ribbonAGeo.dispose();
      ribbonAMat.dispose();
      ribbonBGeo.dispose();
      ribbonBMat.dispose();
      ribbonCGeo.dispose();
      ribbonCMat.dispose();
      cometGeo.dispose();
      cometMatA.dispose();
      cometMatB.dispose();
      shotGeo.dispose();
      shotMat.dispose();
      beamGeo.dispose();
      beamMatA.dispose();
      beamMatB.dispose();
      moteGeo.dispose();
      moteMat.dispose();
      burstGeo.dispose();
      burstMat.dispose();

      composer?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglError) {
    return (
      <div className={`relative flex items-center justify-center bg-[#060A0F] ${className}`} />
    );
  }

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      className={`relative select-none pointer-events-none ${className}`}
    />
  );
}
