export const DEFAULT_VERTEX_SHADER = `
  attribute vec2 a_position;
  attribute vec2 a_texCoord;
  varying vec2 v_texCoord;
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
    v_texCoord = a_texCoord;
  }
`;

export const PASS_THROUGH_FRAGMENT = `
  precision mediump float;
  uniform sampler2D u_image;
  varying vec2 v_texCoord;
  void main() {
    gl_FragColor = texture2D(u_image, v_texCoord);
  }
`;

export const GRAYSCALE_FRAGMENT = `
  precision mediump float;
  uniform sampler2D u_image;
  uniform float u_intensity;
  varying vec2 v_texCoord;
  void main() {
    vec4 color = texture2D(u_image, v_texCoord);
    float gray = dot(color.rgb, vec3(0.299, 0.587, 0.114));
    vec3 grayColor = vec3(gray);
    gl_FragColor = vec4(mix(color.rgb, grayColor, u_intensity), color.a);
  }
`;

export const SEPIA_FRAGMENT = `
  precision mediump float;
  uniform sampler2D u_image;
  uniform float u_intensity;
  varying vec2 v_texCoord;
  void main() {
    vec4 color = texture2D(u_image, v_texCoord);
    float r = color.r;
    float g = color.g;
    float b = color.b;
    vec3 sepia = vec3(
      r * 0.393 + g * 0.769 + b * 0.189,
      r * 0.349 + g * 0.686 + b * 0.168,
      r * 0.272 + g * 0.534 + b * 0.131
    );
    gl_FragColor = vec4(mix(color.rgb, sepia, u_intensity), color.a);
  }
`;

export const BRIGHTNESS_FRAGMENT = `
  precision mediump float;
  uniform sampler2D u_image;
  uniform float u_brightness;
  varying vec2 v_texCoord;
  void main() {
    vec4 color = texture2D(u_image, v_texCoord);
    gl_FragColor = vec4(clamp(color.rgb + u_brightness, 0.0, 1.0), color.a);
  }
`;

export const CONTRAST_FRAGMENT = `
  precision mediump float;
  uniform sampler2D u_image;
  uniform float u_contrast;
  varying vec2 v_texCoord;
  void main() {
    vec4 color = texture2D(u_image, v_texCoord);
    gl_FragColor = vec4(clamp((color.rgb - 0.5) * u_contrast + 0.5, 0.0, 1.0), color.a);
  }
`;

export const SATURATION_FRAGMENT = `
  precision mediump float;
  uniform sampler2D u_image;
  uniform float u_saturation;
  varying vec2 v_texCoord;
  void main() {
    vec4 color = texture2D(u_image, v_texCoord);
    float gray = dot(color.rgb, vec3(0.299, 0.587, 0.114));
    vec3 grayColor = vec3(gray);
    gl_FragColor = vec4(mix(grayColor, color.rgb, u_saturation), color.a);
  }
`;

export const INVERT_FRAGMENT = `
  precision mediump float;
  uniform sampler2D u_image;
  uniform float u_intensity;
  varying vec2 v_texCoord;
  void main() {
    vec4 color = texture2D(u_image, v_texCoord);
    vec3 inverted = vec3(1.0) - color.rgb;
    gl_FragColor = vec4(mix(color.rgb, inverted, u_intensity), color.a);
  }
`;

export const HUE_ROTATE_FRAGMENT = `
  precision mediump float;
  uniform sampler2D u_image;
  uniform float u_hue;
  varying vec2 v_texCoord;
  void main() {
    vec4 color = texture2D(u_image, v_texCoord);
    float angle = u_hue * 3.14159265359 / 180.0;
    float s = sin(angle);
    float c = cos(angle);
    mat3 rotate = mat3(
      0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928,
      0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.140, 0.072 - c * 0.072 - s * 0.283,
      0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072
    );
    gl_FragColor = vec4(clamp(rotate * color.rgb, 0.0, 1.0), color.a);
  }
`;

export const BLUR_FRAGMENT = `
  precision mediump float;
  uniform sampler2D u_image;
  uniform vec2 u_resolution;
  uniform float u_radius;
  uniform float u_direction;
  varying vec2 v_texCoord;
  void main() {
    vec2 texelSize = 1.0 / u_resolution;
    vec4 result = vec4(0.0);
    float total = 0.0;
    float radius = u_radius;
    vec2 dir = vec2(cos(u_direction), sin(u_direction));
    for (float i = -20.0; i <= 20.0; i += 1.0) {
      if (abs(i) > radius) continue;
      float weight = exp(-(i * i) / (2.0 * radius * radius / 9.0));
      vec2 offset = dir * texelSize * i;
      result += texture2D(u_image, v_texCoord + offset) * weight;
      total += weight;
    }
    gl_FragColor = result / total;
  }
`;

export const SHARPEN_FRAGMENT = `
  precision mediump float;
  uniform sampler2D u_image;
  uniform vec2 u_resolution;
  uniform float u_amount;
  varying vec2 v_texCoord;
  void main() {
    vec2 texelSize = 1.0 / u_resolution;
    vec4 center = texture2D(u_image, v_texCoord);
    vec4 sum = vec4(0.0);
    sum += texture2D(u_image, v_texCoord + vec2(-texelSize.x, -texelSize.y));
    sum += texture2D(u_image, v_texCoord + vec2(texelSize.x, -texelSize.y));
    sum += texture2D(u_image, v_texCoord + vec2(-texelSize.x, texelSize.y));
    sum += texture2D(u_image, v_texCoord + vec2(texelSize.x, texelSize.y));
    vec4 blurred = sum / 4.0;
    gl_FragColor = vec4(clamp(center.rgb + (center.rgb - blurred.rgb) * u_amount, 0.0, 1.0), center.a);
  }
`;

export const VIGNETTE_FRAGMENT = `
  precision mediump float;
  uniform sampler2D u_image;
  uniform float u_intensity;
  uniform float u_radius;
  varying vec2 v_texCoord;
  void main() {
    vec4 color = texture2D(u_image, v_texCoord);
    vec2 center = vec2(0.5);
    float dist = distance(v_texCoord, center);
    float vignette = smoothstep(u_radius, u_radius - 0.3, dist);
    gl_FragColor = vec4(mix(color.rgb * vignette, color.rgb, 1.0 - u_intensity), color.a);
  }
`;

export const NOISE_FRAGMENT = `
  precision mediump float;
  uniform sampler2D u_image;
  uniform float u_amount;
  uniform float u_seed;
  varying vec2 v_texCoord;
  float random(vec2 st) {
    return fract(sin(dot(st.xy, vec2(12.9898, 78.233)) + u_seed) * 43758.5453123);
  }
  void main() {
    vec4 color = texture2D(u_image, v_texCoord);
    float noise = random(v_texCoord + u_seed) * 2.0 - 1.0;
    gl_FragColor = vec4(clamp(color.rgb + noise * u_amount, 0.0, 1.0), color.a);
  }
`;

export const CHROMA_ABERRATION_FRAGMENT = `
  precision mediump float;
  uniform sampler2D u_image;
  uniform vec2 u_resolution;
  uniform float u_amount;
  varying vec2 v_texCoord;
  void main() {
    vec2 texelSize = 1.0 / u_resolution;
    vec2 offset = texelSize * u_amount;
    float r = texture2D(u_image, v_texCoord + offset).r;
    float g = texture2D(u_image, v_texCoord).g;
    float b = texture2D(u_image, v_texCoord - offset).b;
    gl_FragColor = vec4(r, g, b, texture2D(u_image, v_texCoord).a);
  }
`;

export const PIXELATE_FRAGMENT = `
  precision mediump float;
  uniform sampler2D u_image;
  uniform vec2 u_resolution;
  uniform float u_pixelSize;
  varying vec2 v_texCoord;
  void main() {
    vec2 pixelSize = u_pixelSize / u_resolution;
    vec2 coord = floor(v_texCoord / pixelSize) * pixelSize;
    gl_FragColor = texture2D(u_image, coord);
  }
`;

export const EMBOSS_FRAGMENT = `
  precision mediump float;
  uniform sampler2D u_image;
  uniform vec2 u_resolution;
  uniform float u_strength;
  varying vec2 v_texCoord;
  void main() {
    vec2 texelSize = 1.0 / u_resolution;
    vec4 tl = texture2D(u_image, v_texCoord + vec2(-texelSize.x, -texelSize.y));
    vec4 br = texture2D(u_image, v_texCoord + vec2(texelSize.x, texelSize.y));
    vec4 diff = tl - br;
    float gray = dot(diff.rgb, vec3(0.299, 0.587, 0.114));
    vec4 color = texture2D(u_image, v_texCoord);
    gl_FragColor = vec4(clamp(vec3(0.5) + gray * u_strength, 0.0, 1.0), color.a);
  }
`;

export const COLOR_TINT_FRAGMENT = `
  precision mediump float;
  uniform sampler2D u_image;
  uniform vec3 u_tint;
  uniform float u_intensity;
  varying vec2 v_texCoord;
  void main() {
    vec4 color = texture2D(u_image, v_texCoord);
    vec3 tinted = color.rgb * u_tint;
    gl_FragColor = vec4(mix(color.rgb, tinted, u_intensity), color.a);
  }
`;

export const GAMMA_FRAGMENT = `
  precision mediump float;
  uniform sampler2D u_image;
  uniform float u_gamma;
  varying vec2 v_texCoord;
  void main() {
    vec4 color = texture2D(u_image, v_texCoord);
    gl_FragColor = vec4(pow(color.rgb, vec3(1.0 / u_gamma)), color.a);
  }
`;

export const THRESHOLD_FRAGMENT = `
  precision mediump float;
  uniform sampler2D u_image;
  uniform float u_threshold;
  varying vec2 v_texCoord;
  void main() {
    vec4 color = texture2D(u_image, v_texCoord);
    float gray = dot(color.rgb, vec3(0.299, 0.587, 0.114));
    float binary = step(u_threshold, gray);
    gl_FragColor = vec4(vec3(binary), color.a);
  }
`;

export function createBlendFragmentShader(
  blendMode: 'normal' | 'add' | 'multiply' | 'screen' | 'overlay' = 'normal'
): string {
  let blendFunc = '';
  switch (blendMode) {
    case 'add':
      blendFunc = 'return clamp(base + blend, 0.0, 1.0);';
      break;
    case 'multiply':
      blendFunc = 'return base * blend;';
      break;
    case 'screen':
      blendFunc = 'return 1.0 - (1.0 - base) * (1.0 - blend);';
      break;
    case 'overlay':
      blendFunc = `
        if (base < 0.5) {
          return 2.0 * base * blend;
        } else {
          return 1.0 - 2.0 * (1.0 - base) * (1.0 - blend);
        }
      `;
      break;
    default:
      blendFunc = 'return blend;';
  }

  return `
    precision mediump float;
    uniform sampler2D u_base;
    uniform sampler2D u_blend;
    uniform float u_opacity;
    varying vec2 v_texCoord;

    vec3 blendFunc(vec3 base, vec3 blend) {
      ${blendFunc}
    }

    void main() {
      vec4 baseColor = texture2D(u_base, v_texCoord);
      vec4 blendColor = texture2D(u_blend, v_texCoord);
      vec3 blended = blendFunc(baseColor.rgb, blendColor.rgb);
      vec3 result = mix(baseColor.rgb, blended, u_opacity * blendColor.a);
      gl_FragColor = vec4(result, max(baseColor.a, blendColor.a));
    }
  `;
}

export function createMultiInputFragmentShader(
  textureCount: number,
  blendMode: 'normal' | 'add' | 'multiply' | 'screen' | 'overlay' = 'normal'
): string {
  const uniforms: string[] = [];
  const samples: string[] = [];

  for (let i = 0; i < textureCount; i++) {
    uniforms.push(`uniform sampler2D u_texture${i};`);
    samples.push(`colors[${i}] = texture2D(u_texture${i}, v_texCoord);`);
  }

  let blendExpression = '';
  switch (blendMode) {
    case 'add':
      blendExpression = `
        vec4 result = vec4(0.0);
        for (int i = 0; i < ${textureCount}; i++) {
          float op = u_opacities[i];
          result.rgb += colors[i].rgb * colors[i].a * op;
          result.a = max(result.a, colors[i].a);
        }
        result.rgb = clamp(result.rgb, 0.0, 1.0);
      `;
      break;
    case 'multiply':
      blendExpression = `
        vec4 result = vec4(1.0);
        for (int i = 0; i < ${textureCount}; i++) {
          float op = u_opacities[i];
          result.rgb = mix(result.rgb, result.rgb * colors[i].rgb, op * colors[i].a);
          result.a = max(result.a, colors[i].a);
        }
      `;
      break;
    case 'screen':
      blendExpression = `
        vec4 result = vec4(0.0);
        for (int i = 0; i < ${textureCount}; i++) {
          float op = u_opacities[i];
          result.rgb = mix(result.rgb, 1.0 - (1.0 - result.rgb) * (1.0 - colors[i].rgb), op * colors[i].a);
          result.a = max(result.a, colors[i].a);
        }
      `;
      break;
    case 'overlay':
      blendExpression = `
        vec4 result = colors[0];
        for (int i = 1; i < ${textureCount}; i++) {
          float op = u_opacities[i];
          vec3 base = result.rgb;
          vec3 blend = colors[i].rgb;
          vec3 overlayed;
          for (int c = 0; c < 3; c++) {
            if (base[c] < 0.5) {
              overlayed[c] = 2.0 * base[c] * blend[c];
            } else {
              overlayed[c] = 1.0 - 2.0 * (1.0 - base[c]) * (1.0 - blend[c]);
            }
          }
          result.rgb = mix(result.rgb, overlayed, op * colors[i].a);
          result.a = max(result.a, colors[i].a);
        }
      `;
      break;
    default:
      blendExpression = `
        float totalWeight = 0.0;
        for (int i = 0; i < ${textureCount}; i++) {
          totalWeight += u_opacities[i] * colors[i].a;
        }
        vec4 result = vec4(0.0);
        if (totalWeight > 0.0) {
          for (int i = 0; i < ${textureCount}; i++) {
            float weight = (u_opacities[i] * colors[i].a) / totalWeight;
            result.rgb += colors[i].rgb * weight;
            result.a = max(result.a, colors[i].a);
          }
        } else {
          result = colors[0];
        }
      `;
  }

  return `
    precision mediump float;
    ${uniforms.join('\n')}
    uniform float u_opacities[${textureCount}];
    varying vec2 v_texCoord;

    void main() {
      vec4 colors[${textureCount}];
      ${samples.join('\n')}
      ${blendExpression}
      gl_FragColor = result;
    }
  `;
}

export const CUSTOM_SHADER_TEMPLATE = `
precision mediump float;
uniform sampler2D u_image;
uniform vec2 u_resolution;
uniform float u_time;
uniform float u_intensity;
varying vec2 v_texCoord;

void main() {
  vec4 color = texture2D(u_image, v_texCoord);
  gl_FragColor = vec4(color.rgb * u_intensity, color.a);
}
`;

