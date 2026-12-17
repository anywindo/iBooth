import { GIFEncoder, quantize, applyPalette } from 'gifenc';

self.onmessage = (event) => {
  try {
    const { frames, width, height, delayMs = 600 } = event.data;
    const gif = GIFEncoder();

    for (let i = 0; i < frames.length; i++) {
      const rgba = new Uint8ClampedArray(frames[i]);
      const palette = quantize(rgba, 256);
      const indexed = applyPalette(rgba, palette);
      gif.writeFrame(indexed, width, height, {
        palette,
        delay: delayMs,
        repeat: 0,
      });
    }

    gif.finish();
    const bytes = gif.bytes();
    self.postMessage({ ok: true, buffer: bytes.buffer }, [bytes.buffer]);
  } catch (error) {
    self.postMessage({ ok: false, error: error?.message || 'GIF encoding failed' });
  }
};
