// Assembles wasm/raster.wasm by hand (no toolchain needed): node tools/build-wasm.js
//
// export render(src, n, scale, quiet, dst, fg, bg)
//   Rasterises an n*n module matrix (one byte per module in memory at `src`) into an
//   RGBA bitmap at `dst` of ((n + 2*quiet) * scale)^2 pixels. fg/bg are little-endian RGBA u32.
const fs = require("fs");
const path = require("path");

const uleb = (n) => { const o = []; do { let b = n & 0x7f; n >>>= 7; if (n) b |= 0x80; o.push(b); } while (n); return o; };
const sleb = (n) => { const o = []; for (;;) { const b = n & 0x7f; n >>= 7; if ((n === 0 && !(b & 0x40)) || (n === -1 && (b & 0x40))) { o.push(b); return o; } o.push(b | 0x80); } };
const section = (id, bytes) => [id, ...uleb(bytes.length), ...bytes];
const vec = (items) => [...uleb(items.length), ...items.flat()];
const str = (s) => [...uleb(s.length), ...Buffer.from(s)];

const get = (i) => [0x20, i], set = (i) => [0x21, i];
const c = (v) => [0x41, ...sleb(v)];
const ADD = [0x6a], SUB = [0x6b], MUL = [0x6c], DIVU = [0x6e], AND = [0x71], SHL = [0x74];
const GE_S = [0x4e], LT_U = [0x49];
const [SRC, N, SCALE, QUIET, DST, FG, BG, SIZE, X, Y, CX, CY, COLOR] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

const body = [
  ...get(N), ...get(QUIET), ...c(2), ...MUL, ...ADD, ...get(SCALE), ...MUL, ...set(SIZE),
  ...c(0), ...set(Y),
  0x02, 0x40, // block outY
  0x03, 0x40, //   loop Ly
  ...get(Y), ...get(SIZE), ...GE_S, 0x0d, 1,
  ...c(0), ...set(X),
  0x02, 0x40, //   block outX
  0x03, 0x40, //     loop Lx
  ...get(X), ...get(SIZE), ...GE_S, 0x0d, 1,
  ...get(X), ...get(SCALE), ...DIVU, ...get(QUIET), ...SUB, ...set(CX),
  ...get(Y), ...get(SCALE), ...DIVU, ...get(QUIET), ...SUB, ...set(CY),
  ...get(BG), ...set(COLOR),
  // unsigned compare also rejects the negative (quiet zone) coordinates
  ...get(CX), ...get(N), ...LT_U, ...get(CY), ...get(N), ...LT_U, ...AND,
  0x04, 0x40,
  ...get(SRC), ...get(CY), ...get(N), ...MUL, ...ADD, ...get(CX), ...ADD, 0x2d, 0, 0, // i32.load8_u
  0x04, 0x40, ...get(FG), ...set(COLOR), 0x0b,
  0x0b,
  ...get(DST), ...get(Y), ...get(SIZE), ...MUL, ...get(X), ...ADD, ...c(2), ...SHL, ...ADD,
  ...get(COLOR), 0x36, 2, 0, // i32.store
  ...get(X), ...c(1), ...ADD, ...set(X),
  0x0c, 0, //     br Lx
  0x0b, 0x0b,
  ...get(Y), ...c(1), ...ADD, ...set(Y),
  0x0c, 0, //   br Ly
  0x0b, 0x0b,
  0x0b,
];

const I32 = 0x7f;
const fn = [...uleb(1), ...uleb(6), I32, ...body]; // 6 extra i32 locals (SIZE..COLOR)
const code = [...uleb(1), ...uleb(fn.length), ...fn];

const wasm = [
  0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00,
  ...section(1, vec([[0x60, ...vec(Array(7).fill([I32])), 0x00]])),
  ...section(3, vec([[0]])),
  ...section(5, vec([[0x00, 1]])),
  ...section(7, vec([[...str("memory"), 0x02, 0], [...str("render"), 0x00, 0]])),
  ...section(10, code),
];

module.exports = Buffer.from(wasm);
if (require.main === module) {
  const out = path.join(__dirname, "..", "wasm", "raster.wasm");
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, module.exports);
  console.log(`wrote ${out} (${module.exports.length} bytes)`);
}
