/**
 * With "Sharpen small covers" on in settings, small covers are upscaled 4× with LvW-CoverSR before
 * their thumbnail is made, so a 300 px cover looks sharp on the sleeve and on the players. It runs
 * only with WebGPU; onnxruntime-web and the 1 MB model load from jsDelivr and Hugging Face the first
 * time a small cover turns up. Off (the default), offline, without WebGPU, or on any error, covers
 * are used as they are and the page makes no requests.
 */

import { fromPlanar, needsUpscale, toPlanar } from './pixels';
import { prefs } from './store';

const ORT = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/';
const MODEL =
  'https://huggingface.co/Lucasgitguy-co/LvW-CoverSR/resolve/e10a56030001779e74e683bbb3b4c4130050b4be/lvw-coversr-x4-fp16.onnx';

/** Longer sides than this are scaled down first: the model's cost grows with the input's area. */
const MAX_INPUT = 384;

interface OrtTensor {
  data: Float32Array;
  dims: readonly number[];
  dispose?: () => void;
}
interface OrtSession {
  run(feeds: Record<string, OrtTensor>): Promise<Record<string, OrtTensor>>;
}
interface Ort {
  env: { wasm: { wasmPaths: string } };
  Tensor: new (type: 'float32', data: Float32Array, dims: number[]) => OrtTensor;
  InferenceSession: { create(url: string, opts: object): Promise<OrtSession> };
}

let session: Promise<{ ort: Ort; s: OrtSession } | null> | null = null;
let queue: Promise<unknown> = Promise.resolve();

function load(): Promise<{ ort: Ort; s: OrtSession } | null> {
  session ??= (async () => {
    const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
    if (!gpu || !(await gpu.requestAdapter())) return null;
    const ort = (await import(/* @vite-ignore */ ORT + 'ort.webgpu.min.mjs')) as Ort;
    ort.env.wasm.wasmPaths = ORT;
    return { ort, s: await ort.InferenceSession.create(MODEL, { executionProviders: ['webgpu'] }) };
  })().catch(() => null); // one failure turns it off for this visit
  return session;
}

/** A 4× sharper copy of a small cover, or null to use the cover as it is. */
export function upscaleCover(
  img: CanvasImageSource & { width: number; height: number },
): Promise<HTMLCanvasElement | null> {
  if (!prefs.get('upscale', false) || !needsUpscale(img.width, img.height))
    return Promise.resolve(null);
  // One at a time: a scan finds many covers at once and they would all compete for the GPU.
  const run = queue.then(async () => {
    const model = await load();
    if (!model) return null;
    const f = Math.min(1, MAX_INPUT / Math.max(img.width, img.height));
    const w = Math.round(img.width * f);
    const h = Math.round(img.height * f);
    const src = document.createElement('canvas');
    src.width = w;
    src.height = h;
    const g = src.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(img, 0, 0, w, h);
    const input = new model.ort.Tensor('float32', toPlanar(g.getImageData(0, 0, w, h).data, w, h), [
      1,
      3,
      h,
      w,
    ]);
    const { output } = await model.s.run({ input });
    const out = document.createElement('canvas');
    out.width = w * 4;
    out.height = h * 4;
    out
      .getContext('2d')!
      .putImageData(new ImageData(fromPlanar(output!.data, w * 4, h * 4), w * 4, h * 4), 0, 0);
    output!.dispose?.();
    return out;
  });
  queue = run.catch(() => null);
  return run.catch(() => null);
}
