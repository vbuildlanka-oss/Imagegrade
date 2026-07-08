// End-to-end sanity check: downloads the lightweight model and upscales a
// small generated image, verifying the output dimensions double (2x).
import { pipeline, env, RawImage } from "@huggingface/transformers";

env.allowLocalModels = false;

const W = 40;
const H = 24;
const channels = 3;
const data = new Uint8ClampedArray(W * H * channels);
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const i = (y * W + x) * channels;
    // A simple gradient + checkerboard so there's real detail to upscale.
    const c = ((x >> 2) + (y >> 2)) % 2 ? 220 : 40;
    data[i] = c;
    data[i + 1] = (x / W) * 255;
    data[i + 2] = (y / H) * 255;
  }
}

const input = new RawImage(data, W, H, channels);

console.log("Loading model (Xenova/swin2SR-lightweight-x2-64)...");
const t0 = Date.now();
const upscaler = await pipeline(
  "image-to-image",
  "Xenova/swin2SR-lightweight-x2-64",
  { dtype: "fp32" },
);
console.log(`Model ready in ${((Date.now() - t0) / 1000).toFixed(1)}s`);

const t1 = Date.now();
const output = await upscaler(input);
console.log(`Upscaled in ${((Date.now() - t1) / 1000).toFixed(1)}s`);

console.log(
  `Input:  ${W}x${H}\nOutput: ${output.width}x${output.height} (${output.channels}ch)`,
);

const scale = output.width / W;
if (scale !== 2 || output.height !== H * 2) {
  console.error(`FAIL: expected 2x, got scale=${scale}`);
  process.exit(1);
}
if (output.data.length !== output.width * output.height * output.channels) {
  console.error("FAIL: output data length mismatch");
  process.exit(1);
}
console.log("PASS: model produced a correct 2x upscaled image.");
