import * as THREE from 'three';

/**
 * Custom GLSL shader library for UG MODS Stadium 3D Hero.
 * Built for WebGL2/Three.js with zero external assets and crisp real-time uniforms.
 */

export function createStadiumFloorShader(
  primaryHex: number,
  secondaryHex: number,
  accentHex: number
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uPrimary: { value: new THREE.Color(primaryHex) },
      uSecondary: { value: new THREE.Color(secondaryHex) },
      uAccent: { value: new THREE.Color(accentHex) },
      uShockProgress: { value: 1.0 },
      uEnergy: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec2 vFloorPos;
      void main() {
        vUv = uv;
        vFloorPos = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uPrimary;
      uniform vec3 uSecondary;
      uniform vec3 uAccent;
      uniform float uShockProgress;
      uniform float uEnergy;
      varying vec2 vUv;
      varying vec2 vFloorPos;

      void main() {
        vec2 p = vFloorPos;
        float dist = length(p);

        // Mowed stadium turf stripes
        float stripe = smoothstep(0.48, 0.52, fract(p.x * 0.55));
        vec3 turfBase = mix(vec3(0.025, 0.085, 0.075), vec3(0.04, 0.125, 0.105), stripe);

        // Tactical glowing pitch lines (center circle + halfway line + outer arcs)
        float circle1 = 1.0 - smoothstep(0.02, 0.07, abs(dist - 2.3));
        float circle2 = 1.0 - smoothstep(0.015, 0.055, abs(dist - 4.4));
        float circle3 = 1.0 - smoothstep(0.015, 0.06, abs(dist - 6.6));
        float halfLine = 1.0 - smoothstep(0.02, 0.065, abs(p.y));
        float spot = 1.0 - smoothstep(0.06, 0.14, dist);

        // Subtle animated perspective grid lines
        vec2 grid = abs(fract(p * 0.85 - 0.5) - 0.5) / 0.045;
        float gridLine = 1.0 - clamp(min(grid.x, grid.y), 0.0, 1.0);
        gridLine *= smoothstep(9.0, 1.8, dist) * 0.22;

        // Traveling concentric matchday radar pulse rings
        float wave1 = sin(dist * 2.4 - uTime * 3.1) * 0.5 + 0.5;
        float radar1 = pow(wave1, 10.0) * smoothstep(8.5, 0.6, dist);
        float wave2 = sin(dist * 1.4 - uTime * 1.9 + 2.1) * 0.5 + 0.5;
        float radar2 = pow(wave2, 12.0) * smoothstep(9.2, 1.2, dist);

        // Interactive kick shockwave pulse
        float shockRadius = uShockProgress * 7.8;
        float shockRing = (1.0 - smoothstep(0.05, 0.45, abs(dist - shockRadius))) * (1.0 - uShockProgress);
        float shockGlow = (1.0 - smoothstep(0.0, 1.2, abs(dist - shockRadius))) * (1.0 - uShockProgress) * 0.35;

        // Combine lighting
        vec3 col = turfBase;
        col += vec3(0.88, 0.96, 1.0) * (circle1 * 0.5 + halfLine * 0.38 + spot * 0.65);
        col += uSecondary * (circle2 * 0.65 + gridLine + radar2 * 0.45);
        col += uPrimary * (circle3 * 0.4 + radar1 * 0.52 * uEnergy);
        col += mix(uSecondary, uAccent, 0.45) * (shockRing * 1.85 + shockGlow);

        // Soft radial vignette fade into void so zero horizon rectangle shows
        float alpha = smoothstep(9.6, 2.0, dist);
        alpha = max(alpha * 0.94, shockRing * 0.85);
        alpha *= smoothstep(10.5, 6.2, dist);

        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

export function createFresnelAuraShader(
  primaryHex: number,
  secondaryHex: number
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uPrimary: { value: new THREE.Color(primaryHex) },
      uSecondary: { value: new THREE.Color(secondaryHex) },
      uIntensity: { value: 0.55 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uPrimary;
      uniform vec3 uSecondary;
      uniform float uIntensity;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;

      void main() {
        vec3 viewDir = normalize(vViewPos);
        float ndotv = clamp(dot(normalize(vNormal), viewDir), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 2.8);

        // Flowing energy bands spinning across the shell
        float band = sin(vLocalPos.y * 8.0 + vLocalPos.x * 5.0 - uTime * 4.5) * 0.5 + 0.5;
        float band2 = cos(vLocalPos.z * 7.0 - vLocalPos.y * 4.0 + uTime * 3.2) * 0.5 + 0.5;
        float energyMask = 0.55 + 0.45 * smoothstep(0.3, 0.95, band * band2 * 1.6);

        vec3 col = mix(uPrimary, uSecondary, clamp(band, 0.0, 1.0));
        float alpha = fresnel * energyMask * uIntensity;
        gl_FragColor = vec4(col * 1.35, clamp(alpha, 0.0, 0.9));
      }
    `,
  });
}

export function createEnergyRibbonShader(
  colorHex: number,
  speed = 1.4,
  phase = 0
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uSpeed: { value: speed },
      uPhase: { value: phase },
      uIntensity: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uSpeed;
      uniform float uPhase;
      uniform float uIntensity;
      varying vec2 vUv;

      void main() {
        // Two bright comet pulses racing around the tube UV.x
        float t1 = fract(vUv.x - uTime * uSpeed * 0.35 + uPhase);
        float comet1 = pow(t1, 7.0);
        float head1 = smoothstep(0.92, 1.0, t1) * 1.6;

        float t2 = fract(vUv.x - uTime * uSpeed * 0.35 + uPhase + 0.5);
        float comet2 = pow(t2, 9.0) * 0.7;

        float base = 0.09;
        float glow = (base + comet1 + head1 + comet2) * uIntensity;
        vec3 col = mix(uColor, vec3(1.0), clamp(head1 * 0.45, 0.0, 0.75));
        gl_FragColor = vec4(col * (1.0 + glow * 0.65), clamp(glow, 0.0, 1.0));
      }
    `,
  });
}

export function createShotTrailShader(colorHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uProgress: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uProgress;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        // Reveal tail behind uProgress head
        float behind = step(vUv.x, uProgress);
        float tail = smoothstep(max(0.0, uProgress - 0.52), uProgress, vUv.x);
        float head = smoothstep(0.06, 0.0, abs(vUv.x - uProgress));
        float alpha = behind * (pow(tail, 1.8) + head * 1.4) * uOpacity;
        vec3 col = mix(uColor, vec3(1.0, 0.98, 0.9), head * 0.75);
        gl_FragColor = vec4(col * 1.5, clamp(alpha, 0.0, 1.0));
      }
    `,
  });
}

export function createFloodlightShader(colorHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: 0.24 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        // vUv.y = 1 at top bulb source, 0 at ground fade
        float v = 1.0 - vUv.y;
        float spread = 0.06 + v * 0.44;
        float hDist = abs(vUv.x - 0.5);
        float cone = max(0.0, 1.0 - hDist / spread);
        cone = pow(cone, 2.4);

        float vertFade = pow(1.0 - v, 1.75) * smoothstep(0.0, 0.08, v);
        // Subtle atmospheric shimmer streaks
        float shimmer = 0.85 + 0.15 * sin(vUv.x * 28.0 + uTime * 2.2 + v * 6.0);
        float alpha = cone * vertFade * shimmer * uOpacity;
        gl_FragColor = vec4(uColor * 1.35, clamp(alpha, 0.0, 0.8));
      }
    `,
  });
}
