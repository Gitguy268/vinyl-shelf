import { describe, expect, it } from 'vitest';
import { fromPlanar, needsUpscale, toPlanar, UPSCALE_BELOW } from '../../src/library/pixels';

describe('cover upscaling', () => {
  it('only takes covers smaller than the thumbnail', () => {
    expect(needsUpscale(300, 300)).toBe(true);
    expect(needsUpscale(UPSCALE_BELOW - 1, 200)).toBe(true);
    expect(needsUpscale(UPSCALE_BELOW, 300)).toBe(false);
    expect(needsUpscale(1200, 1200)).toBe(false);
    expect(needsUpscale(300, 8)).toBe(false);
  });

  it('round-trips pixels through the planar layout', () => {
    const rgba = new Uint8ClampedArray([10, 20, 30, 255, 200, 100, 0, 128]);
    const planar = toPlanar(rgba, 2, 1);
    expect(Array.from(planar).map((v) => Math.round(v * 255))).toEqual([10, 200, 20, 100, 30, 0]);
    expect(Array.from(fromPlanar(planar, 2, 1))).toEqual([10, 20, 30, 255, 200, 100, 0, 255]);
  });
});
