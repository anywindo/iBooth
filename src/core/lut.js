// 3D .cube LUT loader, WebGL live renderer helpers, and 2D canvas trilinear applier

const lutCache = new Map();

function fetchText(url) {
  return fetch(url)
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.text();
    })
    .catch(
      () =>
        new Promise((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open('GET', url, true);
          xhr.onload = () => {
            if (xhr.status === 0 || (xhr.status >= 200 && xhr.status < 300)) {
              resolve(xhr.responseText);
            } else {
              reject(new Error(`XHR ${xhr.status}`));
            }
          };
          xhr.onerror = () => reject(new Error('Failed to load LUT file'));
          xhr.send();
        })
    );
}

/**
 * Parse an Adobe .cube 3D LUT file into a Float32Array (for 2D canvas)
 * and a packed 2D RGBA atlas Uint8Array of size (N*N) x N (for WebGL).
 */
export function parseCubeLut(text) {
  let size = 0;
  let domainMin = [0, 0, 0];
  let domainMax = [1, 1, 1];
  const rawValues = [];

  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line || line.startsWith('#')) continue;

    if (line.startsWith('TITLE')) continue;
    if (line.startsWith('LUT_3D_SIZE')) {
      size = parseInt(line.split(/\s+/)[1], 10);
      continue;
    }
    if (line.startsWith('DOMAIN_MIN')) {
      const parts = line.split(/\s+/);
      domainMin = [parseFloat(parts[1]) || 0, parseFloat(parts[2]) || 0, parseFloat(parts[3]) || 0];
      continue;
    }
    if (line.startsWith('DOMAIN_MAX')) {
      const parts = line.split(/\s+/);
      domainMax = [parseFloat(parts[1]) || 1, parseFloat(parts[2]) || 1, parseFloat(parts[3]) || 1];
      continue;
    }
    // Skip unsupported keywords
    if (/^[A-Za-z_]/.test(line)) continue;

    const parts = line.split(/\s+/);
    if (parts.length >= 3) {
      rawValues.push(parseFloat(parts[0]), parseFloat(parts[1]), parseFloat(parts[2]));
    }
  }

  if (!size || rawValues.length < size * size * size * 3) {
    throw new Error(`Invalid .cube LUT: size=${size}, values=${rawValues.length / 3}`);
  }

  const totalEntries = size * size * size;
  const data = new Float32Array(totalEntries * 3);
  for (let i = 0; i < totalEntries * 3; i++) {
    const v = rawValues[i];
    data[i] = v < 0 ? 0 : v > 1 ? 1 : v;
  }

  // Pack into a 2D atlas of width (size * size), height (size):
  // pixel (x = b * size + r, y = g) stores RGB for (r, g, b).
  const width = size * size;
  const height = size;
  const textureData = new Uint8Array(width * height * 4);
  for (let b = 0; b < size; b++) {
    for (let g = 0; g < size; g++) {
      for (let r = 0; r < size; r++) {
        const srcIdx = (b * size * size + g * size + r) * 3;
        const dstIdx = (g * width + b * size + r) * 4;
        textureData[dstIdx] = Math.round(data[srcIdx] * 255);
        textureData[dstIdx + 1] = Math.round(data[srcIdx + 1] * 255);
        textureData[dstIdx + 2] = Math.round(data[srcIdx + 2] * 255);
        textureData[dstIdx + 3] = 255;
      }
    }
  }

  return { size, domainMin, domainMax, data, textureData, textureWidth: width, textureHeight: height };
}

export function loadLut(url) {
  if (!url) return Promise.resolve(null);
  if (lutCache.has(url)) return lutCache.get(url);

  const promise = fetchText(url)
    .then(parseCubeLut)
    .catch((err) => {
      lutCache.delete(url);
      console.error('[LUT] Failed to load LUT:', url, err);
      return null;
    });

  lutCache.set(url, promise);
  return promise;
}

/**
 * Apply a parsed 3D LUT to an ImageData object in-place using trilinear interpolation.
 */
export function applyLutToImageData(imageData, lut) {
  if (!lut) return imageData;
  const { size, domainMin, domainMax, data } = lut;
  const pixels = imageData.data;
  const maxIdx = size - 1;
  const sizeSq = size * size;

  const rMin = domainMin[0];
  const gMin = domainMin[1];
  const bMin = domainMin[2];
  const rScale = maxIdx / (domainMax[0] - rMin || 1);
  const gScale = maxIdx / (domainMax[1] - gMin || 1);
  const bScale = maxIdx / (domainMax[2] - bMin || 1);
  const inv255 = 1 / 255;

  for (let i = 0; i < pixels.length; i += 4) {
    let r = (pixels[i] * inv255 - rMin) * rScale;
    let g = (pixels[i + 1] * inv255 - gMin) * gScale;
    let b = (pixels[i + 2] * inv255 - bMin) * bScale;

    if (r < 0) r = 0;
    else if (r > maxIdx) r = maxIdx;
    if (g < 0) g = 0;
    else if (g > maxIdx) g = maxIdx;
    if (b < 0) b = 0;
    else if (b > maxIdx) b = maxIdx;

    const r0 = r | 0;
    const g0 = g | 0;
    const b0 = b | 0;
    const r1 = r0 < maxIdx ? r0 + 1 : maxIdx;
    const g1 = g0 < maxIdx ? g0 + 1 : maxIdx;
    const b1 = b0 < maxIdx ? b0 + 1 : maxIdx;

    const dr = r - r0;
    const dg = g - g0;
    const db = b - b0;

    const i000 = (b0 * sizeSq + g0 * size + r0) * 3;
    const i100 = (b0 * sizeSq + g0 * size + r1) * 3;
    const i010 = (b0 * sizeSq + g1 * size + r0) * 3;
    const i110 = (b0 * sizeSq + g1 * size + r1) * 3;
    const i001 = (b1 * sizeSq + g0 * size + r0) * 3;
    const i101 = (b1 * sizeSq + g0 * size + r1) * 3;
    const i011 = (b1 * sizeSq + g1 * size + r0) * 3;
    const i111 = (b1 * sizeSq + g1 * size + r1) * 3;

    // Trilinear interpolation for R, G, B channels
    for (let c = 0; c < 3; c++) {
      const c00 = data[i000 + c] + (data[i100 + c] - data[i000 + c]) * dr;
      const c10 = data[i010 + c] + (data[i110 + c] - data[i010 + c]) * dr;
      const c01 = data[i001 + c] + (data[i101 + c] - data[i001 + c]) * dr;
      const c11 = data[i011 + c] + (data[i111 + c] - data[i011 + c]) * dr;

      const c0 = c00 + (c10 - c00) * dg;
      const c1 = c01 + (c11 - c01) * dg;

      const out = (c0 + (c1 - c0) * db) * 255;
      pixels[i + c] = out < 0 ? 0 : out > 255 ? 255 : (out + 0.5) | 0;
    }
  }

  return imageData;
}

export function applyLutToCanvas(canvas, lut) {
  if (!lut) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  applyLutToImageData(imageData, lut);
  ctx.putImageData(imageData, 0, 0);
}

/**
 * Create a lightweight WebGL1 3D LUT video renderer bound to a <canvas>.
 */
export function createWebGlLutRenderer(canvas) {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: false, preserveDrawingBuffer: false });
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
    uniform sampler2D u_lut;
    uniform float u_lutSize;
    uniform vec3 u_domainMin;
    uniform vec3 u_domainMax;
    uniform float u_mirror;
    varying vec2 v_uv;

    void main() {
      vec2 uv = vec2(u_mirror > 0.5 ? 1.0 - v_uv.x : v_uv.x, v_uv.y);
      vec4 src = texture2D(u_video, uv);
      vec3 c = clamp((src.rgb - u_domainMin) / max(u_domainMax - u_domainMin, vec3(0.0001)), 0.0, 1.0);

      float maxIdx = u_lutSize - 1.0;
      float bSlice = c.b * maxIdx;
      float b0 = floor(bSlice);
      float b1 = min(b0 + 1.0, maxIdx);
      float bFrac = bSlice - b0;

      float invW = 1.0 / (u_lutSize * u_lutSize);
      float invH = 1.0 / u_lutSize;
      float u0 = (b0 * u_lutSize + c.r * maxIdx + 0.5) * invW;
      float u1 = (b1 * u_lutSize + c.r * maxIdx + 0.5) * invW;
      float v  = (c.g * maxIdx + 0.5) * invH;

      vec3 col0 = texture2D(u_lut, vec2(u0, v)).rgb;
      vec3 col1 = texture2D(u_lut, vec2(u1, v)).rgb;
      gl_FragColor = vec4(mix(col0, col1, bFrac), src.a);
    }
  `;

  const compile = (type, src) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error('[LUT WebGL]', gl.getShaderInfoLog(shader));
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
    console.error('[LUT WebGL] Link failed:', gl.getProgramInfoLog(program));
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

  const createTexture = () => {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return tex;
  };

  const videoTex = createTexture();
  const lutTex = createTexture();

  const uVideo = gl.getUniformLocation(program, 'u_video');
  const uLut = gl.getUniformLocation(program, 'u_lut');
  const uLutSize = gl.getUniformLocation(program, 'u_lutSize');
  const uDomainMin = gl.getUniformLocation(program, 'u_domainMin');
  const uDomainMax = gl.getUniformLocation(program, 'u_domainMax');
  const uMirror = gl.getUniformLocation(program, 'u_mirror');

  gl.uniform1i(uVideo, 0);
  gl.uniform1i(uLut, 1);

  let currentLut = null;

  return {
    setLut(lut) {
      if (!lut || lut === currentLut) return;
      currentLut = lut;
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, lutTex);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        lut.textureWidth,
        lut.textureHeight,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        lut.textureData
      );
      gl.uniform1f(uLutSize, lut.size);
      gl.uniform3fv(uDomainMin, lut.domainMin);
      gl.uniform3fv(uDomainMax, lut.domainMax);
    },
    render(video, mirror) {
      if (!currentLut || !video || video.readyState < 2) return;
      const vw = video.videoWidth || 1280;
      const vh = video.videoHeight || 720;
      if (canvas.width !== vw || canvas.height !== vh) {
        canvas.width = vw;
        canvas.height = vh;
        gl.viewport(0, 0, vw, vh);
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, videoTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
      gl.uniform1f(uMirror, mirror ? 1.0 : 0.0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    destroy() {
      gl.deleteTexture(videoTex);
      gl.deleteTexture(lutTex);
      gl.deleteBuffer(posBuf);
      gl.deleteBuffer(uvBuf);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    },
  };
}
