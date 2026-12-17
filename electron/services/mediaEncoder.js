import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import ffmpegPathRaw from 'ffmpeg-static';

function resolveFfmpegPath() {
  if (!ffmpegPathRaw) return null;
  const unpacked = ffmpegPathRaw.replace('app.asar', 'app.asar.unpacked');
  if (fs.existsSync(unpacked)) return unpacked;
  if (fs.existsSync(ffmpegPathRaw)) return ffmpegPathRaw;
  return null;
}

export function isFfmpegAvailable() {
  return Boolean(resolveFfmpegPath());
}

function runFfmpeg(ffmpegBin, args) {
  return new Promise((resolve, reject) => {
    const proc = spawn(ffmpegBin, args, { windowsHide: true });
    let stderr = '';
    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
      if (stderr.length > 8000) stderr = stderr.slice(-8000);
    });
    proc.on('error', reject);
    proc.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg exited with code ${code}: ${stderr.slice(-500)}`));
    });
  });
}

export async function encodeLiveStripMp4({ frames, fps = 20, loopCount = 2 }) {
  const ffmpegBin = resolveFfmpegPath();
  if (!ffmpegBin) {
    throw new Error('FFmpeg binary is not available');
  }
  if (!Array.isArray(frames) || frames.length === 0) {
    throw new Error('No frames provided for MP4 encoding');
  }

  const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'ibooth-mp4-'));
  try {
    await Promise.all(
      frames.map((buf, index) => {
        const filename = `frame_${String(index).padStart(4, '0')}.jpg`;
        return fs.promises.writeFile(path.join(tmpDir, filename), Buffer.from(buf));
      })
    );

    const outPath = path.join(tmpDir, 'live.mp4');
    const args = [
      '-y',
      '-stream_loop', String(Math.max(0, loopCount - 1)),
      '-framerate', String(fps),
      '-i', path.join(tmpDir, 'frame_%04d.jpg'),
      '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2',
      '-c:v', 'libx264',
      '-preset', 'veryfast',
      '-crf', '21',
      '-pix_fmt', 'yuv420p',
      '-movflags', '+faststart',
      outPath,
    ];

    await runFfmpeg(ffmpegBin, args);
    const outBuffer = await fs.promises.readFile(outPath);
    return new Uint8Array(outBuffer);
  } finally {
    await fs.promises.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}

export async function encodeLoopGif({ frames, delayMs = 600, maxWidth = 720 }) {
  const ffmpegBin = resolveFfmpegPath();
  if (!ffmpegBin) {
    throw new Error('FFmpeg binary is not available');
  }
  if (!Array.isArray(frames) || frames.length === 0) {
    throw new Error('No frames provided for GIF encoding');
  }

  const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'ibooth-gif-'));
  try {
    await Promise.all(
      frames.map((buf, index) => {
        const filename = `still_${String(index).padStart(4, '0')}.png`;
        return fs.promises.writeFile(path.join(tmpDir, filename), Buffer.from(buf));
      })
    );

    const outPath = path.join(tmpDir, 'loop.gif');
    const fpsExpr = (1000 / Math.max(100, delayMs)).toFixed(3);
    const filter = `fps=${fpsExpr},scale='min(${maxWidth},iw)':-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=256:stats_mode=diff[p];[s1][p]paletteuse=dither=bayer:bayer_scale=3`;

    const args = [
      '-y',
      '-framerate', fpsExpr,
      '-i', path.join(tmpDir, 'still_%04d.png'),
      '-vf', filter,
      '-loop', '0',
      outPath,
    ];

    await runFfmpeg(ffmpegBin, args);
    const outBuffer = await fs.promises.readFile(outPath);
    return new Uint8Array(outBuffer);
  } finally {
    await fs.promises.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}

export async function uploadToPresignedUrl({ putUrl, contentType, data }) {
  const response = await fetch(putUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': contentType || 'application/octet-stream',
    },
    body: Buffer.from(data),
  });
  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(`R2 upload failed (${response.status}): ${text.slice(0, 200)}`);
  }
  return { ok: true, status: response.status };
}
