// Duo Tone luminance gradient map helpers (WebGL real-time renderer + 2D canvas applier)

/**
 * Parse a #RGB or #RRGGBB hex string into normalized [r, g, b] in [0, 1].
 */
export function hexToRgb01(hex, fallback = [0, 0, 0]) {
  if (typeof hex !== 'string') return fallback;
  const clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return fallback;
    return [r / 255, g / 255, b / 255];
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return fallback;
    return [r / 255, g / 255, b / 255];
  }
  return fallback;
}

/**
 * Apply a duo tone gradient map to an ImageData object in-place using Rec. 709 luminance.
 */
export function applyDuotoneToImageData(imageData, shadowHex, highlightHex) {
  const s = hexToRgb01(shadowHex, [0.1, 0.1, 0.29]);
  const h = hexToRgb01(highlightHex, [1, 0.42, 0.42]);
  const sr = s[0] * 255;
  const sg = s[1] * 255;
  const sb = s[2] * 255;
  const dr = (h[0] - s[0]) * 255;
  const dg = (h[1] - s[1]) * 255;
  const db = (h[2] - s[2]) * 255;

  const pixels = imageData.data;
  const inv255 = 1 / 255;

  for (let i = 0; i < pixels.length; i += 4) {
    const luma = (0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2]) * inv255;
    pixels[i] = (sr + dr * luma + 0.5) | 0;
    pixels[i + 1] = (sg + dg * luma + 0.5) | 0;
    pixels[i + 2] = (sb + db * luma + 0.5) | 0;
  }

  return imageData;
}

export function applyDuotoneToCanvas(canvas, shadowHex, highlightHex) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  applyDuotoneToImageData(imageData, shadowHex, highlightHex);
  ctx.putImageData(imageData, 0, 0);
}

/**
 * Create a lightweight WebGL1 real-time duo tone video renderer bound to a <canvas>.
 */
export function createWebGlDuotoneRenderer(canvas) {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: false, preserveDrawingBuffer: true });
  if (!gl) return null;

  const vsSource = `
    attribute vec2 a_pos;
    attribute vec2 a_uv;
    varying vec2 v_uv;
    void main() {
      gl_Position = vec4(a_pos, 0.0, 1.0);
      v_uv = a_uv;
    }
  `;

  const fsSource = `
    precision mediump float;
    uniform sampler2D u_video;
    uniform vec3 u_shadow;
    uniform vec3 u_highlight;
    uniform float u_mirror;
    varying vec2 v_uv;

    void main() {
      vec2 uv = vec2(u_mirror > 0.5 ? 1.0 - v_uv.x : v_uv.x, v_uv.y);
      vec4 src = texture2D(u_video, uv);
      float luma = dot(src.rgb, vec3(0.2126, 0.7152, 0.0722));
      vec3 mapped = mix(u_shadow, u_highlight, clamp(luma, 0.0, 1.0));
      gl_FragColor = vec4(mapped, src.a);
    }
  `;

  const compile = (type, src) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error('[Duotone WebGL]', gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  };

  const vs = compile(gl.VERTEX_SHADER, vsSource);
  const fs = compile(gl.FRAGMENT_SHADER, fsSource);
  if (!vs || !fs) return null;

  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error('[Duotone WebGL] Link failed:', gl.getProgramInfoLog(program));
    return null;
  }

  gl.useProgram(program);

  const posBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const posLoc = gl.getAttribLocation(program, 'a_pos');
  gl.enableVertexAttribArray(posLoc);
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

  const uvBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 1, 1, 1, 0, 0, 1, 0]), gl.STATIC_DRAW);
  const uvLoc = gl.getAttribLocation(program, 'a_uv');
  gl.enableVertexAttribArray(uvLoc);
  gl.vertexAttribPointer(uvLoc, 2, gl.FLOAT, false, 0, 0);

  const videoTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, videoTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  const uVideo = gl.getUniformLocation(program, 'u_video');
  const uShadow = gl.getUniformLocation(program, 'u_shadow');
  const uHighlight = gl.getUniformLocation(program, 'u_highlight');
  const uMirror = gl.getUniformLocation(program, 'u_mirror');

  gl.uniform1i(uVideo, 0);
  gl.uniform3f(uShadow, 0.102, 0.106, 0.294);
  gl.uniform3f(uHighlight, 1.0, 0.42, 0.42);

  let shadowRgb = [0.102, 0.106, 0.294];
  let highlightRgb = [1.0, 0.42, 0.42];
  let destroyed = false;

  return {
    setColors(shadowHex, highlightHex) {
      if (destroyed) return;
      shadowRgb = hexToRgb01(shadowHex, shadowRgb);
      highlightRgb = hexToRgb01(highlightHex, highlightRgb);
      gl.useProgram(program);
      gl.uniform3f(uShadow, shadowRgb[0], shadowRgb[1], shadowRgb[2]);
      gl.uniform3f(uHighlight, highlightRgb[0], highlightRgb[1], highlightRgb[2]);
    },
    render(video, isMirrored) {
      if (destroyed || !video || video.readyState < 2) return;
      const vw = video.videoWidth;
      const vh = video.videoHeight;
      if (!vw || !vh) return;
      if (canvas.width !== vw || canvas.height !== vh) {
        canvas.width = vw;
        canvas.height = vh;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(program);
      gl.uniform1f(uMirror, isMirrored ? 1.0 : 0.0);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, videoTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      gl.deleteTexture(videoTex);
      gl.deleteBuffer(posBuf);
      gl.deleteBuffer(uvBuf);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    },
  };
}
