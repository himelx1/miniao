/**
 * Deterministic PWA PNG & SVG Icon Generator for Wild Island.
 * Produces compliant PNGs (180x180, 192x192, 512x512, and 512x512 maskable with 15% safe zone)
 * using pure Node.js zlib without external image dependencies.
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width: number, height: number, rgba: Uint8Array): Buffer {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0; // filter type 0
    raw.set(rgba.subarray(y * width * 4, (y + 1) * width * 4), rowStart + 1);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function mixRgb(
  c1: [number, number, number],
  c2: [number, number, number],
  t: number
): [number, number, number] {
  return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
}

function renderIcon(size: number, maskable: boolean): Uint8Array {
  const data = new Uint8Array(size * size * 4);
  const scale = maskable ? 0.72 : 0.92; // 14-15% padding on maskable icons

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      // Normalized -1..1 coordinates
      const u = (px / (size - 1)) * 2 - 1;
      const v = (py / (size - 1)) * 2 - 1;

      // Sky-to-ocean backdrop gradient
      const skyT = Math.max(0, Math.min(1, (v + 1) * 0.5));
      let col: [number, number, number] =
        v < 0.16
          ? mixRgb([45, 168, 224], [150, 224, 245], Math.max(0, (v + 1) / 1.16))
          : mixRgb([20, 132, 168], [10, 82, 128], Math.max(0, (v - 0.16) / 0.84));

      // Scaled emblem space
      const x = u / scale;
      const y = v / scale;

      // Golden sun disc
      const sunDx = x - 0.36;
      const sunDy = y + 0.42;
      const sunDist = Math.hypot(sunDx, sunDy);
      if (sunDist < 0.24) {
        const edge = Math.max(0, Math.min(1, (0.24 - sunDist) * 28));
        col = mixRgb(col, [254, 212, 92], edge);
      }

      // Horizon ocean band
      if (y > 0.14 && y < 0.30) {
        const wave = Math.sin(x * 7) * 0.015;
        if (y > 0.14 + wave) {
          col = mixRgb(col, [32, 176, 186], 0.55);
        }
      }

      // Distant mountain peak (left-center)
      const peakH = 0.22 - Math.abs(x + 0.08) * 0.85;
      if (y < 0.22 && y > 0.22 - Math.max(0, peakH + 0.52)) {
        col = x < -0.08 ? [76, 124, 146] : [58, 102, 124];
      }

      // Lush green island hill
      const hillY = 0.26 - Math.max(0, 0.36 - x * x * 0.45);
      if (y > hillY && y < 0.36) {
        col = x < 0.05 ? [66, 178, 88] : [48, 148, 72];
      }

      // Sandy crescent beach
      const beachY = 0.29 - Math.max(0, 0.10 - (x - 0.18) * (x - 0.18) * 0.22);
      if (y > beachY && y < 0.44) {
        col = [242, 212, 148];
      }

      // Stylized pine tree silhouette on island left
      const tx = x + 0.26;
      const ty = y - 0.02;
      if (tx > -0.14 && tx < 0.14 && ty > -0.26 && ty < 0.10) {
        const halfW = ((ty + 0.26) / 0.36) * 0.14;
        if (Math.abs(tx) < halfW) {
          col = [24, 96, 52];
        }
      }

      // Rounded icon vignette for non-maskable standard icon
      let alpha = 255;
      if (!maskable) {
        const rx = Math.max(0, Math.abs(u) - 0.68);
        const ry = Math.max(0, Math.abs(v) - 0.68);
        const dist = Math.hypot(rx, ry);
        if (dist > 0.30) {
          alpha = Math.round(Math.max(0, Math.min(1, (0.32 - dist) / 0.02)) * 255);
        }
      }

      const idx = (py * size + px) * 4;
      data[idx] = Math.round(col[0]);
      data[idx + 1] = Math.round(col[1]);
      data[idx + 2] = Math.round(col[2]);
      data[idx + 3] = alpha;
    }
  }
  return data;
}

const SVG_ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#2da8e0"/>
      <stop offset="56%" stop-color="#96e0f5"/>
      <stop offset="56.5%" stop-color="#1484a8"/>
      <stop offset="100%" stop-color="#0a5280"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="108" fill="url(#sky)"/>
  <circle cx="348" cy="150" r="56" fill="#fed45c"/>
  <path d="M96 300 L236 142 L378 300 Z" fill="#4c7c92"/>
  <path d="M236 142 L378 300 L236 300 Z" fill="#3a667c"/>
  <path d="M64 316 Q256 218 448 316 L448 344 L64 344 Z" fill="#42b258"/>
  <path d="M84 336 Q260 296 426 336 Q340 368 172 364 Z" fill="#f2d494"/>
  <polygon points="188,204 148,288 228,288" fill="#186034"/>
</svg>
`;

function main() {
  const iconsDir = path.resolve(process.cwd(), 'public/icons');
  fs.mkdirSync(iconsDir, { recursive: true });

  fs.writeFileSync(path.join(iconsDir, 'icon.svg'), SVG_ICON, 'utf8');
  fs.writeFileSync(path.join(iconsDir, 'apple-touch-icon.png'), encodePng(180, 180, renderIcon(180, false)));
  fs.writeFileSync(path.join(iconsDir, 'pwa-192x192.png'), encodePng(192, 192, renderIcon(192, false)));
  fs.writeFileSync(path.join(iconsDir, 'pwa-512x512.png'), encodePng(512, 512, renderIcon(512, false)));
  fs.writeFileSync(
    path.join(iconsDir, 'pwa-maskable-512x512.png'),
    encodePng(512, 512, renderIcon(512, true))
  );

  console.log('Generated PWA icons in public/icons/');
}

main();
