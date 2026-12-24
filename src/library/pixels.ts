/** Pure pixel helpers for upscale.ts, kept free of DOM types so the unit tests can load them. */

/** Covers whose long side is under this get upscaled; the thumbnail is 512 px. */
export const UPSCALE_BELOW = 512;

export function needsUpscale(width: number, height: number): boolean {
  return Math.max(width, height) < UPSCALE_BELOW && Math.min(width, height) >= 16;
}

/** RGBA bytes → planar RGB floats in [0, 1], the model's [1, 3, h, w] layout. */
export function toPlanar(rgba: Uint8ClampedArray, width: number, height: number): Float32Array {
  const n = width * height;
  const out = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) {
    out[i] = rgba[i * 4]! / 255;
    out[n + i] = rgba[i * 4 + 1]! / 255;
    out[2 * n + i] = rgba[i * 4 + 2]! / 255;
  }
  return out;
}

/** Planar RGB floats → opaque RGBA bytes. */
export function fromPlanar(
  planar: Float32Array,
  width: number,
  height: number,
): Uint8ClampedArray<ArrayBuffer> {
  const n = width * height;
  const out = new Uint8ClampedArray(4 * n);
  for (let i = 0; i < n; i++) {
    out[i * 4] = planar[i]! * 255; // Uint8ClampedArray rounds and clamps
    out[i * 4 + 1] = planar[n + i]! * 255;
    out[i * 4 + 2] = planar[2 * n + i]! * 255;
    out[i * 4 + 3] = 255;
  }
  return out;
}
