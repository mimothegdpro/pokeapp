import * as THREE from 'three';
import { PokemonCard } from '../data/types';

export type FoilMode = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
// 0=none, 1=reverse, 2=cosmos, 3=diagonal(Ultra), 4=iridescent(SIR),
// 5=gold(Hyper), 6=rainbow(Secret), 7=prismatic(Tera Crystal), 8=galaxy(Mythic)

export function foilPatternToMode(pattern: PokemonCard['foilPattern']): FoilMode {
  switch (pattern) {
    case 'reverse': return 1;
    case 'cosmos': return 2;
    case 'diagonal': return 3;
    case 'iridescent': return 4;
    case 'gold': return 5;
    case 'rainbow': return 6;
    case 'prismatic': return 7;
    case 'galaxy': return 8;
    default: return 0;
  }
}

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uMode; // 0..8
  uniform vec2 uTilt;  // -1..1
  uniform float uOpacity;

  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;

  vec3 rainbow(float t) {
    return 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67)));
  }

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float starSparkle(vec2 uv, float scale, float time) {
    vec2 gv = fract(uv * scale) - 0.5;
    vec2 id = floor(uv * scale);
    float n = hash21(id);
    float d = length(gv);
    float pulse = 0.45 + 0.55 * sin(time * 3.4 + n * 48.0);
    float star = smoothstep(0.18, 0.01, d) * step(0.82, n) * pulse;
    float cross = (smoothstep(0.03, 0.0, abs(gv.x)) * smoothstep(0.34, 0.0, abs(gv.y)) +
                   smoothstep(0.03, 0.0, abs(gv.y)) * smoothstep(0.34, 0.0, abs(gv.x)));
    return star * (0.65 + 0.65 * cross);
  }

  float crystalFacet(vec2 uv, float scale) {
    vec2 p = uv * scale;
    vec2 id = floor(p);
    vec2 f = fract(p);
    float d1 = abs(f.x + f.y - 1.0);
    float d2 = abs(f.x - f.y);
    float ridge = smoothstep(0.08, 0.0, min(d1, d2));
    return ridge * (0.5 + 0.5 * hash21(id));
  }

  void main() {
    if (uMode < 0.5) discard;

    float fresnel = clamp(1.0 - max(dot(vNormalWorld, vViewDir), 0.0), 0.0, 1.0);
    vec2 shift = uTilt * 0.72 + (vViewDir.xy * 0.35);

    float inArt =
      step(0.07, vUv.x) * step(vUv.x, 0.93) *
      step(0.45, vUv.y) * step(vUv.y, 0.86);

    float border = max(
      step(vUv.x, 0.065) + step(0.935, vUv.x),
      step(vUv.y, 0.045) + step(0.955, vUv.y)
    );
    border = clamp(border, 0.0, 1.0);

    vec3 col = vec3(0.0);
    float alpha = 0.0;

    float diag = vUv.x * 0.78 + vUv.y * 0.62 + shift.x * 0.75 + shift.y * 0.55;
    float sheen = pow(max(0.0, cos((diag - uTime * 0.22) * 7.2)), 5.0);

    if (uMode < 1.5) {
      // 1: REVERSE HOLO
      float nonArt = 1.0 - inArt;
      float grid = smoothstep(0.42, 0.5, abs(sin((vUv.x + shift.x * 0.1) * 90.0))) +
                   smoothstep(0.42, 0.5, abs(sin((vUv.y + shift.y * 0.1) * 125.0)));
      vec3 spec = rainbow(diag * 1.4 + shift.y * 0.4);
      col = mix(spec, vec3(1.0), 0.35) * (0.28 + sheen * 0.85 + grid * 0.16);
      alpha = nonArt * (0.14 + sheen * 0.3 + fresnel * 0.16);
    } else if (uMode < 2.5) {
      // 2: COSMOS HOLO RARE
      float spark = starSparkle(vUv + shift * 0.04, 16.0, uTime) +
                    starSparkle(vUv + shift * 0.02 + vec2(0.37, 0.19), 26.0, uTime * 1.2);
      vec3 spec = rainbow(diag * 1.65 + sin(vUv.y * 12.0) * 0.1);
      col = spec * (0.35 + sheen * 0.95) + vec3(1.0, 0.98, 0.92) * spark * 1.25;
      alpha = inArt * (0.16 + sheen * 0.32 + spark * 0.58) + border * sheen * 0.15;
    } else if (uMode < 3.5) {
      // 3: ULTRA RARE
      float stripe = 0.5 + 0.5 * sin((vUv.x * 1.15 - vUv.y * 0.85 + shift.x * 0.5) * 44.0);
      float spark = starSparkle(vUv + shift * 0.05, 22.0, uTime);
      vec3 spec = rainbow(diag * 2.1 + shift.x * 0.55 + stripe * 0.12);
      col = spec * (0.42 + sheen * 1.1 + stripe * 0.25) + vec3(1.0) * spark * 1.35;
      alpha = (0.15 + sheen * 0.36 + fresnel * 0.2 + spark * 0.45) * (0.68 + inArt * 0.32);
    } else if (uMode < 4.5) {
      // 4: ILLUSTRATION RARE
      float wave = sin(vUv.x * 10.0 + uTime * 0.8 + shift.x * 3.0) * 0.2 +
                   cos(vUv.y * 12.0 - uTime * 0.6 + shift.y * 3.0) * 0.2;
      float spark = starSparkle(vUv + shift * 0.04, 18.0, uTime) +
                    starSparkle(vUv + vec2(0.41, 0.63), 30.0, uTime * 1.35);
      vec3 spec = rainbow(diag * 2.4 + wave + shift.y * 0.6);
      col = mix(spec, vec3(1.0, 0.94, 1.0), 0.25) * (0.42 + sheen * 1.08) + vec3(1.0) * spark * 1.45;
      alpha = (0.18 + sheen * 0.38 + fresnel * 0.22 + spark * 0.5);
    } else if (uMode < 5.5) {
      // 5: HYPER RARE GOLD
      float brush = 0.5 + 0.5 * sin(vUv.y * 190.0 + vUv.x * 20.0);
      float spark = starSparkle(vUv + shift * 0.03, 20.0, uTime) +
                    starSparkle(vUv + vec2(0.2, 0.5), 34.0, uTime * 1.5);
      vec3 goldBase = mix(vec3(0.95, 0.72, 0.14), vec3(1.0, 0.97, 0.68), sheen);
      vec3 prism = rainbow(diag * 1.9 + shift.x * 0.5) * 0.3;
      col = (goldBase + prism) * (0.58 + brush * 0.18 + sheen * 1.08) + vec3(1.0, 0.97, 0.8) * spark * 1.65;
      alpha = (0.22 + sheen * 0.42 + border * 0.24 + fresnel * 0.22 + spark * 0.55);
    } else if (uMode < 6.5) {
      // 6: RAINBOW SECRET RARE (flowing vivid etched prism spectrum!)
      float dist = length((vUv - vec2(0.5)) * vec2(1.0, 1.4));
      float etched = 0.5 + 0.5 * sin(dist * 95.0 - uTime * 1.2 + shift.x * 6.0);
      float spark = starSparkle(vUv + shift * 0.05, 19.0, uTime * 1.1) +
                    starSparkle(vUv + vec2(0.31, 0.73), 32.0, uTime * 1.6);
      vec3 spec = rainbow(diag * 2.8 - uTime * 0.28 + etched * 0.14 + shift.y * 0.4);
      vec3 bright = mix(spec, vec3(1.0, 0.98, 1.0), sheen * 0.55);
      col = bright * (0.52 + sheen * 1.18 + etched * 0.22) + vec3(1.0) * spark * 1.75;
      alpha = (0.26 + sheen * 0.42 + border * 0.25 + fresnel * 0.24 + spark * 0.55);
    } else if (uMode < 7.5) {
      // 7: PRISMATIC TERA CRYSTAL (faceted rainbow diamond refraction!)
      float facet = crystalFacet(vUv + shift * 0.03, 7.0) + crystalFacet(vUv * 1.3 - shift * 0.02, 11.0) * 0.7;
      float flash = pow(max(0.0, cos((vUv.x * 9.0 - vUv.y * 7.0 + shift.x * 4.5 + uTime * 0.9))), 6.0);
      float spark = starSparkle(vUv + shift * 0.06, 20.0, uTime * 1.4) +
                    starSparkle(vUv + vec2(0.57, 0.22), 34.0, uTime * 1.9);
      vec3 prismA = rainbow(diag * 3.1 + facet * 0.55 + uTime * 0.22);
      vec3 prismB = rainbow(vUv.y * 2.2 - vUv.x * 1.8 - shift.x * 0.8);
      col = mix(prismA, prismB, 0.45) * (0.5 + facet * 0.65 + flash * 0.9)
          + vec3(0.95, 1.0, 1.0) * (facet * 0.55 + spark * 1.9 + sheen * 0.65);
      alpha = (0.26 + facet * 0.34 + sheen * 0.4 + border * 0.26 + spark * 0.6);
    } else {
      // 8: GALAXY SECRET (cosmic swirling nebula + supernova star bursts!)
      vec2 c = vUv - vec2(0.5);
      float ang = atan(c.y, c.x);
      float rad = length(c);
      float swirl = sin(ang * 4.0 + rad * 16.0 - uTime * 1.4 + shift.x * 5.0) * 0.5 + 0.5;
      float spark = starSparkle(vUv + shift * 0.04, 15.0, uTime * 1.2) +
                    starSparkle(vUv + vec2(0.19, 0.61) - shift * 0.03, 28.0, uTime * 1.75) +
                    starSparkle(vUv + vec2(0.71, 0.33), 40.0, uTime * 2.2);
      vec3 nebA = mix(vec3(0.28, 0.14, 0.78), vec3(0.95, 0.25, 0.68), swirl);
      vec3 nebB = mix(vec3(0.12, 0.76, 0.98), vec3(1.0, 0.86, 0.26), sheen);
      col = mix(nebA, nebB, 0.48) * (0.48 + swirl * 0.45 + sheen * 0.95)
          + vec3(1.0, 0.96, 0.76) * spark * 2.1;
      alpha = (0.26 + swirl * 0.26 + sheen * 0.44 + fresnel * 0.26 + border * 0.26 + spark * 0.65);
    }

    gl_FragColor = vec4(col, clamp(alpha * uOpacity, 0.0, 0.88));
  }
`;

export function createHoloOverlayMaterial(initialMode: FoilMode = 0): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uMode: { value: initialMode },
      uTilt: { value: new THREE.Vector2(0, 0) },
      uOpacity: { value: 1.0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
}
