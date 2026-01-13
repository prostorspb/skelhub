import { Effect } from 'postprocessing';
import { Uniform, Texture, Vector2 } from 'three';

const fragmentShader = `
uniform float time;
uniform float hatchScale;
uniform float edgeDarkness;
uniform float noiseAmount;
uniform vec2 resolution;

// Simple random
float rand(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

// Stripe pattern at angle
float stripes(vec2 uv, float angle, float freq) {
  float s = sin(angle), c = cos(angle);
  vec2 p = vec2(c * uv.x - s * uv.y, s * uv.x + c * uv.y);
  float v = sin(p.y * freq);
  return smoothstep(0.3, 0.0, abs(v));
}

// Sobel edge detection
float edgeDetect(vec2 uv, vec2 texelSize) {
  float tl = dot(texture2D(inputBuffer, uv + texelSize * vec2(-1, -1)).rgb, vec3(0.299, 0.587, 0.114));
  float t  = dot(texture2D(inputBuffer, uv + texelSize * vec2( 0, -1)).rgb, vec3(0.299, 0.587, 0.114));
  float tr = dot(texture2D(inputBuffer, uv + texelSize * vec2( 1, -1)).rgb, vec3(0.299, 0.587, 0.114));
  float l  = dot(texture2D(inputBuffer, uv + texelSize * vec2(-1,  0)).rgb, vec3(0.299, 0.587, 0.114));
  float r  = dot(texture2D(inputBuffer, uv + texelSize * vec2( 1,  0)).rgb, vec3(0.299, 0.587, 0.114));
  float bl = dot(texture2D(inputBuffer, uv + texelSize * vec2(-1,  1)).rgb, vec3(0.299, 0.587, 0.114));
  float b  = dot(texture2D(inputBuffer, uv + texelSize * vec2( 0,  1)).rgb, vec3(0.299, 0.587, 0.114));
  float br = dot(texture2D(inputBuffer, uv + texelSize * vec2( 1,  1)).rgb, vec3(0.299, 0.587, 0.114));

  float gx = -tl - 2.0*l - bl + tr + 2.0*r + br;
  float gy = -tl - 2.0*t - tr + bl + 2.0*b + br;

  return sqrt(gx*gx + gy*gy);
}

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec2 texelSize = 1.0 / resolution;

  // Get original color
  vec4 col = texture2D(inputBuffer, uv);

  // Convert to grayscale (luminance)
  float lum = dot(col.rgb, vec3(0.299, 0.587, 0.114));
  float inv = 1.0 - lum; // Darkness

  // Edge detection (pencil outlines)
  float edge = edgeDetect(uv, texelSize);
  edge = smoothstep(0.05, 0.3, edge) * edgeDarkness;

  // Hatching layers based on darkness
  vec2 hatchUv = uv * resolution * 0.003 * hatchScale;
  float h1 = stripes(hatchUv, 0.4, 1.0);   // 23 degrees
  float h2 = stripes(hatchUv, 1.2, 1.2);   // 69 degrees
  float h3 = stripes(hatchUv, 2.4, 1.4);   // 137 degrees
  float h4 = stripes(hatchUv, -0.5, 1.1);  // Cross-hatch

  float hatch = 0.0;
  hatch += step(0.15, inv) * h1 * 0.5;
  hatch += step(0.35, inv) * h2 * 0.6;
  hatch += step(0.55, inv) * h3 * 0.7;
  hatch += step(0.75, inv) * h4 * 0.5;

  // Pencil noise texture
  float noise = (rand(uv * resolution + time * 5.0) - 0.5) * noiseAmount;

  // Paper texture simulation (subtle grain)
  float paper = 0.97 + (rand(uv * resolution * 0.5) - 0.5) * 0.06;

  // Combine: paper base - ink (hatching + edges + noise)
  float ink = clamp(hatch * 0.5 + edge * 1.2 + noise, 0.0, 1.0);
  float result = clamp((1.0 - ink) * paper, 0.0, 1.0);

  // Warm paper tint
  vec3 paperColor = vec3(0.98, 0.97, 0.94);
  vec3 inkColor = vec3(0.15, 0.12, 0.1);

  vec3 finalColor = mix(inkColor, paperColor, result);

  outputColor = vec4(finalColor, 1.0);
}
`;

export class PencilSketchEffect extends Effect {
  constructor({
    hatchScale = 1.5,
    edgeDarkness = 1.2,
    noiseAmount = 0.06,
  } = {}) {
    super('PencilSketchEffect', fragmentShader, {
      uniforms: new Map<string, Uniform>([
        ['time', new Uniform(0)],
        ['hatchScale', new Uniform(hatchScale)],
        ['edgeDarkness', new Uniform(edgeDarkness)],
        ['noiseAmount', new Uniform(noiseAmount)],
        ['resolution', new Uniform(new Vector2(1920, 1080))],
      ]),
    });
  }

  update(renderer: any, inputBuffer: any, deltaTime: number) {
    const time = this.uniforms.get('time');
    if (time) {
      time.value += deltaTime;
    }

    const resolution = this.uniforms.get('resolution');
    if (resolution && renderer) {
      const size = renderer.getSize(new Vector2());
      resolution.value.set(size.x, size.y);
    }
  }
}

export default PencilSketchEffect;
