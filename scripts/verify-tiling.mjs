// Verifies the tile planning + placement math: every output pixel must be
// written exactly once (no seams, no gaps), and each blit must stay within
// the padded tile's upscaled bounds.
const TILE_OVERLAP = 16;

function planTiles(width, height, tile) {
  const tiles = [];
  for (let cy = 0; cy < height; cy += tile) {
    for (let cx = 0; cx < width; cx += tile) {
      const cw = Math.min(tile, width - cx);
      const ch = Math.min(tile, height - cy);
      const px = Math.max(0, cx - TILE_OVERLAP);
      const py = Math.max(0, cy - TILE_OVERLAP);
      const pw = Math.min(width, cx + cw + TILE_OVERLAP) - px;
      const ph = Math.min(height, cy + ch + TILE_OVERLAP) - py;
      tiles.push({ cx, cy, cw, ch, px, py, pw, ph });
    }
  }
  return tiles;
}

function check(width, height, tile, scale) {
  const tiles = planTiles(width, height, tile);
  const dw = width * scale;
  const dh = height * scale;
  const coverage = new Uint8Array(dw * dh);

  for (const t of tiles) {
    // Sub-rect inside the (upscaled) padded tile.
    const sx = (t.cx - t.px) * scale;
    const sy = (t.cy - t.py) * scale;
    const sw = t.cw * scale;
    const sh = t.ch * scale;
    const outW = t.pw * scale;
    const outH = t.ph * scale;
    if (sx + sw > outW || sy + sh > outH) {
      return `sub-rect out of bounds at tile ${t.cx},${t.cy}`;
    }
    // Destination top-left.
    const dx = t.cx * scale;
    const dy = t.cy * scale;
    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        coverage[(dy + y) * dw + (dx + x)]++;
      }
    }
  }

  for (let i = 0; i < coverage.length; i++) {
    if (coverage[i] !== 1) {
      return `pixel ${i} written ${coverage[i]} times (expected 1)`;
    }
  }
  return null;
}

const cases = [
  [40, 24, 256, 2],
  [512, 512, 256, 2],
  [513, 300, 256, 4],
  [1000, 750, 128, 2],
  [1920, 1080, 384, 2],
  [100, 100, 256, 4],
];

let ok = true;
for (const [w, h, tile, scale] of cases) {
  const err = check(w, h, tile, scale);
  const n = planTiles(w, h, tile).length;
  if (err) {
    console.error(`FAIL ${w}x${h} tile=${tile} scale=${scale}: ${err}`);
    ok = false;
  } else {
    console.log(`PASS ${w}x${h} tile=${tile} scale=${scale} (${n} tiles) -> ${w * scale}x${h * scale} fully covered`);
  }
}
process.exit(ok ? 0 : 1);
