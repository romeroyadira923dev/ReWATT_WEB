// ReWATT — iconos de la app (PNG dibujados a mano, sin dependencias)
// Motivo: gota de agua con una banda de nivel y un anillo de circularidad.
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const TEAL = [9, 58, 62];
const TEAL_MID = [15, 82, 87];
const COPPER = [181, 101, 43];
const SAND = [246, 241, 231];

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function draw(size, maskable) {
  const SS = 3;                       // supersampling para bordes suaves
  const N = size * SS;
  const buf = new Float32Array(N * N * 4);

  const cx = N / 2;
  const pad = maskable ? 0.16 : 0.10; // zona segura para iconos maskable
  const R = N * (0.5 - pad);          // radio de la gota
  const cyBody = N * 0.60;            // centro del cuerpo de la gota
  const tipY = cyBody - R * 1.45;

  function blend(i, col, a) {
    buf[i]     = buf[i]     * (1 - a) + col[0] * a;
    buf[i + 1] = buf[i + 1] * (1 - a) + col[1] * a;
    buf[i + 2] = buf[i + 2] * (1 - a) + col[2] * a;
    buf[i + 3] = Math.max(buf[i + 3], a);
  }

  // fondo con degradado
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const t = (x + y) / (2 * N);
      const i = (y * N + x) * 4;
      blend(i, [
        TEAL_MID[0] * (1 - t) + TEAL[0] * t,
        TEAL_MID[1] * (1 - t) + TEAL[1] * t,
        TEAL_MID[2] * (1 - t) + TEAL[2] * t
      ], 1);
    }
  }

  // gota
  const tipHalf = R * 0.30;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4;
      const dx = x - cx, dy = y - cyBody;
      const inBody = dx * dx + dy * dy <= R * R;
      let inTip = false;
      if (y < cyBody && y > tipY) {
        const k = (cyBody - y) / (cyBody - tipY); // 1 abajo, 0 en la punta
        const halfW = tipHalf * Math.pow(k, 1.6);
        inTip = Math.abs(dx) <= halfW;
      }
      if (inBody || inTip) blend(i, SAND, 1);
    }
  }

  // nivel de agua dentro de la gota
  const levelY = cyBody + R * 0.10;
  for (let y = Math.round(levelY); y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4;
      if (buf[i + 3] < 1) continue;
      const dx = x - cx, dy = y - cyBody;
      if (dx * dx + dy * dy <= (R - N * 0.02) * (R - N * 0.02)) blend(i, TEAL_MID, 0.9);
    }
  }

  // anillo de circularidad (con hueco arriba a la derecha)
  const rRing = N * (0.5 - pad * 0.45);
  const ringW = N * 0.022;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const dx = x - cx, dy = y - N / 2;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (Math.abs(d - rRing) > ringW) continue;
      const ang = Math.atan2(dy, dx);
      if (ang > -0.85 && ang < -0.15) continue; // hueco
      const i = (y * N + x) * 4;
      blend(i, COPPER, 0.95);
    }
  }

  // reducción a size con media de cajas
  const out = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const i = ((y * SS + sy) * N + (x * SS + sx)) * 4;
          r += buf[i]; g += buf[i + 1]; b += buf[i + 2]; a += buf[i + 3];
        }
      }
      const n = SS * SS, o = (y * size + x) * 4;
      out[o] = Math.round(r / n);
      out[o + 1] = Math.round(g / n);
      out[o + 2] = Math.round(b / n);
      out[o + 3] = Math.round((a / n) * 255);
    }
  }

  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    out.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0))
  ]);
}

const dir = process.argv[2] || ".";
fs.writeFileSync(path.join(dir, "icon-192.png"), draw(192, false));
fs.writeFileSync(path.join(dir, "icon-512.png"), draw(512, true));
console.log("icon-192.png, icon-512.png");
