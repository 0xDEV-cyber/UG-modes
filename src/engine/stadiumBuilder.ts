import * as THREE from 'three';

/**
 * Procedural geometry, CanvasTextures, spline trajectories, and keyframe
 * AnimationClip builders for the UG MODS broadcast stadium arena.
 */

export function createMatchballTextures(maxAniso: number) {
  const w = 1024;
  const h = 512;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = w;
  albedoCanvas.height = h;
  const ctx = albedoCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d')!;

  // Rich sculpted pearlescent base
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#D4DDE7');
  grad.addColorStop(0.5, '#C7D2DF');
  grad.addColorStop(1, '#B8C5D4');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  bCtx.fillStyle = '#D4D4D4';
  bCtx.fillRect(0, 0, w, h);

  // Micro-dimple stadium leather texture
  ctx.fillStyle = 'rgba(15, 23, 42, 0.05)';
  bCtx.fillStyle = '#B8B8B8';
  for (let y = 0; y < h; y += 12) {
    const offset = (y / 12) % 2 === 0 ? 0 : 6;
    for (let x = -6; x < w + 6; x += 12) {
      ctx.beginPath();
      ctx.arc(x + offset, y, 2.0, 0, Math.PI * 2);
      ctx.fill();
      bCtx.beginPath();
      bCtx.arc(x + offset, y, 2.3, 0, Math.PI * 2);
      bCtx.fill();
    }
  }

  // Stylized championship pentagon panels wrapped across UV sphere
  const panels: [number, number, string][] = [
    [0.1, 0.5, '#09111E'],
    [0.3, 0.5, '#0E192A'],
    [0.5, 0.5, '#09111E'],
    [0.7, 0.5, '#0E192A'],
    [0.9, 0.5, '#09111E'],
    [0.0, 0.22, '#0A1220'],
    [0.2, 0.22, '#0A1220'],
    [0.4, 0.22, '#0A1220'],
    [0.6, 0.22, '#0A1220'],
    [0.8, 0.22, '#0A1220'],
    [1.0, 0.22, '#0A1220'],
    [0.0, 0.78, '#0A1220'],
    [0.2, 0.78, '#0A1220'],
    [0.4, 0.78, '#0A1220'],
    [0.6, 0.78, '#0A1220'],
    [0.8, 0.78, '#0A1220'],
    [1.0, 0.78, '#0A1220'],
  ];

  // Crisp connecting seams + dynamic angled speed chevrons
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 4.5;
  bCtx.strokeStyle = '#1D1D1D';
  bCtx.lineWidth = 7.5;

  for (let i = 0; i < 5; i++) {
    const cx = panels[i][0] * w;
    const cy = panels[i][1] * h;
    const topX = panels[6 + i][0] * w;
    const topY = panels[6 + i][1] * h;
    const botX = panels[12 + i][0] * w;
    const botY = panels[12 + i][1] * h;

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(topX, topY);
    ctx.moveTo(cx, cy);
    ctx.lineTo(botX, botY);
    ctx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(cx, cy);
    bCtx.lineTo(topX, topY);
    bCtx.moveTo(cx, cy);
    bCtx.lineTo(botX, botY);
    bCtx.stroke();
  }

  const drawPentagon = (
    target: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number,
    rot: number
  ) => {
    target.beginPath();
    for (let k = 0; k < 5; k++) {
      const ang = rot + (k * Math.PI * 2) / 5 - Math.PI / 2;
      const px = cx + Math.cos(ang) * r;
      const py = cy + Math.sin(ang) * r;
      if (k === 0) target.moveTo(px, py);
      else target.lineTo(px, py);
    }
    target.closePath();
  };

  for (let i = 0; i < panels.length; i++) {
    const [nx, ny, fill] = panels[i];
    const cx = nx * w;
    const cy = ny * h;
    const r = ny === 0.5 ? 58 : 50;
    const rot = i % 2 === 0 ? 0 : Math.PI / 5;

    // Luminous metallic stitch rim (emerald / cyan / gold)
    drawPentagon(ctx, cx, cy, r + 6, rot);
    ctx.fillStyle = i % 3 === 0 ? '#10B981' : i % 3 === 1 ? '#06B6D4' : '#FACC15';
    ctx.fill();

    // Inner deep carbon leather pentagon
    drawPentagon(ctx, cx, cy, r, rot);
    ctx.fillStyle = fill;
    ctx.fill();

    // Gloss inner highlight triangle
    drawPentagon(ctx, cx - 5, cy - 6, r * 0.52, rot);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.fill();

    drawPentagon(bCtx, cx, cy, r + 5, rot);
    bCtx.strokeStyle = '#151515';
    bCtx.lineWidth = 7;
    bCtx.stroke();
  }

  const albedoMap = new THREE.CanvasTexture(albedoCanvas);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.anisotropy = maxAniso;
  albedoMap.wrapS = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = maxAniso;
  bumpMap.wrapS = THREE.RepeatWrapping;

  return { albedoMap, bumpMap };
}

/**
 * Generates three dramatic 3D spline paths around the stadium arena for
 * racing GLSL energy ribbons and orbiting comet orbs.
 */
export function createRibbonCurves() {
  const mkLoop = (rx: number, ry: number, rz: number, tiltX: number, tiltZ: number, phase = 0) => {
    const pts: THREE.Vector3[] = [];
    const steps = 14;
    const rot = new THREE.Euler(tiltX, 0, tiltZ);
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2 + phase;
      const v = new THREE.Vector3(
        Math.cos(a) * rx,
        Math.sin(a * 2) * ry,
        Math.sin(a) * rz
      );
      v.applyEuler(rot);
      pts.push(v);
    }
    return new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5);
  };

  const ribbonA = mkLoop(2.15, 0.48, 1.95, 0.34, 0.2, 0);
  const ribbonB = mkLoop(2.55, 0.55, 2.35, -0.28, -0.35, Math.PI * 0.4);
  const ribbonC = mkLoop(1.85, 0.32, 1.85, 0.52, -0.18, Math.PI * 0.9);

  // Dramatic curving banana free-kick trajectory sweeping across the stage
  const freeKickCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.9, -1.05, 1.45),
    new THREE.Vector3(-1.35, 0.95, 2.25),
    new THREE.Vector3(0.45, 1.48, 1.05),
    new THREE.Vector3(1.55, 0.72, -0.95),
    new THREE.Vector3(0.35, 0.25, -2.1),
  ]);

  return { ribbonA, ribbonB, ribbonC, freeKickCurve };
}

/**
 * Builds keyframed THREE.AnimationClips (using InterpolateSmooth cubic curves)
 * for professional AnimationMixer choreography.
 */
export function createDropKickClip(): THREE.AnimationClip {
  const times = [0.0, 0.24, 0.46, 0.56, 0.7, 1.06, 1.28, 1.5, 1.82, 2.15, 2.5];

  // Dramatic anticipation lift -> fast slam -> bounce apex -> double settle
  const posY = [
    0.38, // start
    1.15, // anticipation lift
    1.32, // hang apex
    -0.58, // SLAM impact near pedestal
    -0.54, // squash release
    0.92, // rebound apex
    0.16, // drop
    -0.46, // second bounce impact
    0.58, // second rebound
    0.32, // settle
    0.38, // loop back
  ];

  const posValues: number[] = [];
  for (let i = 0; i < times.length; i++) {
    posValues.push(0, posY[i], 0);
  }

  // Squash & stretch scales on impact frames
  const scaleValues = [
    1.0, 1.0, 1.0,
    0.96, 1.06, 0.96,
    1.0, 1.0, 1.0,
    1.28, 0.74, 1.28, // SLAM squash!
    0.9, 1.14, 0.9, // explosive rebound stretch!
    1.02, 0.98, 1.02,
    0.95, 1.07, 0.95,
    1.16, 0.84, 1.16, // secondary squash
    0.97, 1.04, 0.97,
    1.0, 1.0, 1.0,
    1.0, 1.0, 1.0,
  ];

  const posTrack = new THREE.VectorKeyframeTrack('.position', times, posValues);
  posTrack.setInterpolation(THREE.InterpolateSmooth);

  const scaleTrack = new THREE.VectorKeyframeTrack('.scale', times, scaleValues);
  scaleTrack.setInterpolation(THREE.InterpolateSmooth);

  return new THREE.AnimationClip('dropkick', 2.5, [posTrack, scaleTrack]);
}

export function createBroadcastIdleClip(): THREE.AnimationClip {
  const times = [0.0, 1.25, 2.5, 3.75, 5.0];
  const posValues = [
    0, 0.36, 0,
    0.08, 0.56, 0.04,
    0, 0.34, 0,
    -0.08, 0.58, -0.04,
    0, 0.36, 0,
  ];
  const posTrack = new THREE.VectorKeyframeTrack('.position', times, posValues);
  posTrack.setInterpolation(THREE.InterpolateSmooth);

  return new THREE.AnimationClip('broadcastIdle', 5.0, [posTrack]);
}
