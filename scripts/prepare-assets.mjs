import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const root = process.cwd();
const publicFonts = path.join(root, 'public', 'fonts');
const publicIcons = path.join(root, 'public', 'icons');

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function copyIfExists(srcRel, destRel) {
  const src = path.join(root, srcRel);
  const dest = path.join(publicFonts, destRel);
  if (!fs.existsSync(src)) {
    console.warn(`[warn] Missing source font: ${srcRel}`);
    return false;
  }
  ensureDir(path.dirname(dest));
  fs.copyFileSync(src, dest);
  return true;
}

const fontCopies = [
  // Vazirmatn (SIL OFL) - full real weights + TTF for PDF
  ['node_modules/vazirmatn/fonts/webfonts/Vazirmatn-Thin.woff2', 'vazirmatn/Vazirmatn-100.woff2'],
  ['node_modules/vazirmatn/fonts/webfonts/Vazirmatn-ExtraLight.woff2', 'vazirmatn/Vazirmatn-200.woff2'],
  ['node_modules/vazirmatn/fonts/webfonts/Vazirmatn-Light.woff2', 'vazirmatn/Vazirmatn-300.woff2'],
  ['node_modules/vazirmatn/fonts/webfonts/Vazirmatn-Regular.woff2', 'vazirmatn/Vazirmatn-400.woff2'],
  ['node_modules/vazirmatn/fonts/webfonts/Vazirmatn-Medium.woff2', 'vazirmatn/Vazirmatn-500.woff2'],
  ['node_modules/vazirmatn/fonts/webfonts/Vazirmatn-SemiBold.woff2', 'vazirmatn/Vazirmatn-600.woff2'],
  ['node_modules/vazirmatn/fonts/webfonts/Vazirmatn-Bold.woff2', 'vazirmatn/Vazirmatn-700.woff2'],
  ['node_modules/vazirmatn/fonts/webfonts/Vazirmatn-ExtraBold.woff2', 'vazirmatn/Vazirmatn-800.woff2'],
  ['node_modules/vazirmatn/fonts/webfonts/Vazirmatn-Black.woff2', 'vazirmatn/Vazirmatn-900.woff2'],
  ['node_modules/vazirmatn/fonts/ttf/Vazirmatn-Regular.ttf', 'vazirmatn/Vazirmatn-400.ttf'],
  ['node_modules/vazirmatn/fonts/ttf/Vazirmatn-Bold.ttf', 'vazirmatn/Vazirmatn-700.ttf'],

  // Sahel (SIL OFL)
  ['node_modules/sahel-font/dist/Sahel-Light.woff2', 'sahel/Sahel-300.woff2'],
  ['node_modules/sahel-font/dist/Sahel.woff2', 'sahel/Sahel-400.woff2'],
  ['node_modules/sahel-font/dist/Sahel-SemiBold.woff2', 'sahel/Sahel-600.woff2'],
  ['node_modules/sahel-font/dist/Sahel-Bold.woff2', 'sahel/Sahel-700.woff2'],
  ['node_modules/sahel-font/dist/Sahel-Black.woff2', 'sahel/Sahel-900.woff2'],
  ['node_modules/sahel-font/dist/Sahel.ttf', 'sahel/Sahel-400.ttf'],
  ['node_modules/sahel-font/dist/Sahel-Bold.ttf', 'sahel/Sahel-700.ttf'],

  // Shabnam (SIL OFL)
  ['node_modules/shabnam-font/dist/Shabnam-Thin.woff2', 'shabnam/Shabnam-100.woff2'],
  ['node_modules/shabnam-font/dist/Shabnam-Light.woff2', 'shabnam/Shabnam-300.woff2'],
  ['node_modules/shabnam-font/dist/Shabnam.woff2', 'shabnam/Shabnam-400.woff2'],
  ['node_modules/shabnam-font/dist/Shabnam-Medium.woff2', 'shabnam/Shabnam-500.woff2'],
  ['node_modules/shabnam-font/dist/Shabnam-Bold.woff2', 'shabnam/Shabnam-700.woff2'],
  ['node_modules/shabnam-font/dist/Shabnam.ttf', 'shabnam/Shabnam-400.ttf'],
  ['node_modules/shabnam-font/dist/Shabnam-Bold.ttf', 'shabnam/Shabnam-700.ttf'],

  // Samim (SIL OFL)
  ['node_modules/samim-font/dist/Samim.woff2', 'samim/Samim-400.woff2'],
  ['node_modules/samim-font/dist/Samim-Medium.woff2', 'samim/Samim-500.woff2'],
  ['node_modules/samim-font/dist/Samim-Bold.woff2', 'samim/Samim-700.woff2'],
  ['node_modules/samim-font/dist/Samim.ttf', 'samim/Samim-400.ttf'],
  ['node_modules/samim-font/dist/Samim-Bold.ttf', 'samim/Samim-700.ttf'],

  // Amiri (SIL OFL) - Classic Naskh
  ['node_modules/@fontsource/amiri/files/amiri-arabic-400-normal.woff2', 'amiri/amiri-arabic-400.woff2'],
  ['node_modules/@fontsource/amiri/files/amiri-arabic-700-normal.woff2', 'amiri/amiri-arabic-700.woff2'],
  ['node_modules/@fontsource/amiri/files/amiri-latin-400-normal.woff2', 'amiri/amiri-latin-400.woff2'],
  ['node_modules/@fontsource/amiri/files/amiri-latin-700-normal.woff2', 'amiri/amiri-latin-700.woff2'],

  // Noto Naskh Arabic (SIL OFL) - Classic Administrative Persian Naskh
  ['node_modules/@fontsource/noto-naskh-arabic/files/noto-naskh-arabic-arabic-400-normal.woff2', 'noto-naskh-arabic/noto-naskh-arabic-400.woff2'],
  ['node_modules/@fontsource/noto-naskh-arabic/files/noto-naskh-arabic-arabic-500-normal.woff2', 'noto-naskh-arabic/noto-naskh-arabic-500.woff2'],
  ['node_modules/@fontsource/noto-naskh-arabic/files/noto-naskh-arabic-arabic-600-normal.woff2', 'noto-naskh-arabic/noto-naskh-arabic-600.woff2'],
  ['node_modules/@fontsource/noto-naskh-arabic/files/noto-naskh-arabic-arabic-700-normal.woff2', 'noto-naskh-arabic/noto-naskh-arabic-700.woff2'],
  ['node_modules/@fontsource/noto-naskh-arabic/files/noto-naskh-arabic-latin-400-normal.woff2', 'noto-naskh-arabic/noto-naskh-latin-400.woff2'],
  ['node_modules/@fontsource/noto-naskh-arabic/files/noto-naskh-arabic-latin-700-normal.woff2', 'noto-naskh-arabic/noto-naskh-latin-700.woff2'],

  // Lalezar (SIL OFL) - Display/Titr style
  ['node_modules/@fontsource/lalezar/files/lalezar-arabic-400-normal.woff2', 'lalezar/lalezar-arabic-400.woff2'],
  ['node_modules/@fontsource/lalezar/files/lalezar-latin-400-normal.woff2', 'lalezar/lalezar-latin-400.woff2'],

  // Carlito (SIL OFL - Calibri metric equivalent)
  ['node_modules/@fontsource/carlito/files/carlito-latin-400-normal.woff2', 'carlito/carlito-400.woff2'],
  ['node_modules/@fontsource/carlito/files/carlito-latin-400-italic.woff2', 'carlito/carlito-400-italic.woff2'],
  ['node_modules/@fontsource/carlito/files/carlito-latin-700-normal.woff2', 'carlito/carlito-700.woff2'],
  ['node_modules/@fontsource/carlito/files/carlito-latin-700-italic.woff2', 'carlito/carlito-700-italic.woff2'],

  // Caladea (Apache 2.0 - Cambria metric equivalent)
  ['node_modules/@fontsource/caladea/files/caladea-latin-400-normal.woff2', 'caladea/caladea-400.woff2'],
  ['node_modules/@fontsource/caladea/files/caladea-latin-400-italic.woff2', 'caladea/caladea-400-italic.woff2'],
  ['node_modules/@fontsource/caladea/files/caladea-latin-700-normal.woff2', 'caladea/caladea-700.woff2'],
  ['node_modules/@fontsource/caladea/files/caladea-latin-700-italic.woff2', 'caladea/caladea-700-italic.woff2'],

  // Arimo (Apache 2.0 - Arial metric equivalent)
  ['node_modules/@fontsource/arimo/files/arimo-latin-400-normal.woff2', 'arimo/arimo-400.woff2'],
  ['node_modules/@fontsource/arimo/files/arimo-latin-400-italic.woff2', 'arimo/arimo-400-italic.woff2'],
  ['node_modules/@fontsource/arimo/files/arimo-latin-600-normal.woff2', 'arimo/arimo-600.woff2'],
  ['node_modules/@fontsource/arimo/files/arimo-latin-700-normal.woff2', 'arimo/arimo-700.woff2'],
  ['node_modules/@fontsource/arimo/files/arimo-latin-700-italic.woff2', 'arimo/arimo-700-italic.woff2'],

  // Tinos (Apache 2.0 - Times New Roman metric equivalent)
  ['node_modules/@fontsource/tinos/files/tinos-latin-400-normal.woff2', 'tinos/tinos-400.woff2'],
  ['node_modules/@fontsource/tinos/files/tinos-latin-400-italic.woff2', 'tinos/tinos-400-italic.woff2'],
  ['node_modules/@fontsource/tinos/files/tinos-latin-700-normal.woff2', 'tinos/tinos-700.woff2'],
  ['node_modules/@fontsource/tinos/files/tinos-latin-700-italic.woff2', 'tinos/tinos-700-italic.woff2'],

  // Cousine (Apache 2.0 - Courier New metric equivalent)
  ['node_modules/@fontsource/cousine/files/cousine-latin-400-normal.woff2', 'cousine/cousine-400.woff2'],
  ['node_modules/@fontsource/cousine/files/cousine-latin-700-normal.woff2', 'cousine/cousine-700.woff2'],

  // Inter (SIL OFL)
  ['node_modules/@fontsource/inter/files/inter-latin-300-normal.woff2', 'inter/inter-300.woff2'],
  ['node_modules/@fontsource/inter/files/inter-latin-400-normal.woff2', 'inter/inter-400.woff2'],
  ['node_modules/@fontsource/inter/files/inter-latin-500-normal.woff2', 'inter/inter-500.woff2'],
  ['node_modules/@fontsource/inter/files/inter-latin-600-normal.woff2', 'inter/inter-600.woff2'],
  ['node_modules/@fontsource/inter/files/inter-latin-700-normal.woff2', 'inter/inter-700.woff2'],

  // Roboto (Apache 2.0)
  ['node_modules/@fontsource/roboto/files/roboto-latin-300-normal.woff2', 'roboto/roboto-300.woff2'],
  ['node_modules/@fontsource/roboto/files/roboto-latin-400-normal.woff2', 'roboto/roboto-400.woff2'],
  ['node_modules/@fontsource/roboto/files/roboto-latin-400-italic.woff2', 'roboto/roboto-400-italic.woff2'],
  ['node_modules/@fontsource/roboto/files/roboto-latin-500-normal.woff2', 'roboto/roboto-500.woff2'],
  ['node_modules/@fontsource/roboto/files/roboto-latin-700-normal.woff2', 'roboto/roboto-700.woff2'],
  ['node_modules/@fontsource/roboto/files/roboto-latin-700-italic.woff2', 'roboto/roboto-700-italic.woff2'],

  // Open Sans (SIL OFL)
  ['node_modules/@fontsource/open-sans/files/open-sans-latin-400-normal.woff2', 'open-sans/open-sans-400.woff2'],
  ['node_modules/@fontsource/open-sans/files/open-sans-latin-400-italic.woff2', 'open-sans/open-sans-400-italic.woff2'],
  ['node_modules/@fontsource/open-sans/files/open-sans-latin-600-normal.woff2', 'open-sans/open-sans-600.woff2'],
  ['node_modules/@fontsource/open-sans/files/open-sans-latin-700-normal.woff2', 'open-sans/open-sans-700.woff2'],

  // Lato (SIL OFL)
  ['node_modules/@fontsource/lato/files/lato-latin-300-normal.woff2', 'lato/lato-300.woff2'],
  ['node_modules/@fontsource/lato/files/lato-latin-400-normal.woff2', 'lato/lato-400.woff2'],
  ['node_modules/@fontsource/lato/files/lato-latin-400-italic.woff2', 'lato/lato-400-italic.woff2'],
  ['node_modules/@fontsource/lato/files/lato-latin-700-normal.woff2', 'lato/lato-700.woff2'],

  // Montserrat (SIL OFL)
  ['node_modules/@fontsource/montserrat/files/montserrat-latin-400-normal.woff2', 'montserrat/montserrat-400.woff2'],
  ['node_modules/@fontsource/montserrat/files/montserrat-latin-500-normal.woff2', 'montserrat/montserrat-500.woff2'],
  ['node_modules/@fontsource/montserrat/files/montserrat-latin-600-normal.woff2', 'montserrat/montserrat-600.woff2'],
  ['node_modules/@fontsource/montserrat/files/montserrat-latin-700-normal.woff2', 'montserrat/montserrat-700.woff2'],
];

let copied = 0;
for (const [src, dest] of fontCopies) {
  if (copyIfExists(src, dest)) copied += 1;
}
console.log(`Copied ${copied}/${fontCopies.length} local font files into public/fonts/`);

// Generate crisp PWA SVG & PNG icons without external dependencies
ensureDir(publicIcons);

const svgIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#2B579A"/>
      <stop offset="100%" stop-color="#1A3A6E"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="96" fill="url(#g)"/>
  <rect x="196" y="96" width="224" height="320" rx="20" fill="#ffffff" fill-opacity="0.96"/>
  <rect x="236" y="152" width="144" height="20" rx="8" fill="#2B579A" fill-opacity="0.28"/>
  <rect x="236" y="200" width="144" height="20" rx="8" fill="#2B579A" fill-opacity="0.28"/>
  <rect x="236" y="248" width="144" height="20" rx="8" fill="#2B579A" fill-opacity="0.28"/>
  <rect x="236" y="296" width="104" height="20" rx="8" fill="#2B579A" fill-opacity="0.28"/>
  <rect x="72" y="136" width="216" height="240" rx="28" fill="#1E4687" stroke="#ffffff" stroke-width="10"/>
  <path d="M114 196 L142 316 L168 316 L180 250 L192 316 L218 316 L246 196 L220 196 L204 278 L190 206 L170 206 L156 278 L140 196 Z" fill="#ffffff"/>
</svg>`;
fs.writeFileSync(path.join(publicIcons, 'icon.svg'), svgIcon, 'utf8');

// Pure-Node PNG generator for Word Online PWA icons (192x192, 512x512, 180x180)
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crcBuf]);
}

function generateWordPngIcon(size, outPath) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const radius = size * 0.18;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter none
    for (let x = 0; x < size; x++) {
      const idx = rowStart + 1 + x * 4;
      const nx = x / size;
      const ny = y / size;

      // Rounded rect mask
      const dx = Math.max(radius - x, 0, x - (size - 1 - radius));
      const dy = Math.max(radius - y, 0, y - (size - 1 - radius));
      const inRounded = dx * dx + dy * dy <= radius * radius;
      if (!inRounded) {
        raw[idx] = 0; raw[idx + 1] = 0; raw[idx + 2] = 0; raw[idx + 3] = 0;
        continue;
      }

      // Base Word Blue gradient
      let r = Math.round(43 - (nx + ny) * 10);
      let g = Math.round(87 - (nx + ny) * 15);
      let b = Math.round(154 - (nx + ny) * 22);
      let a = 255;

      // Right white document sheet
      if (nx >= 0.42 && nx <= 0.84 && ny >= 0.19 && ny <= 0.81) {
        r = 250; g = 252; b = 255;
        // Text lines on sheet
        const lineYs = [0.30, 0.40, 0.50, 0.60, 0.70];
        for (const ly of lineYs) {
          if (ny >= ly && ny <= ly + 0.036 && nx >= 0.52 && nx <= (ly === 0.70 ? 0.72 : 0.78)) {
            r = 165; g = 188; b = 222;
          }
        }
      }

      // Left Word badge box
      if (nx >= 0.14 && nx <= 0.56 && ny >= 0.27 && ny <= 0.73) {
        const border = nx < 0.165 || nx > 0.535 || ny < 0.295 || ny > 0.705;
        if (border) {
          r = 255; g = 255; b = 255;
        } else {
          r = 30; g = 68; b = 132;
          // Crisp "W" letter geometry inside badge
          const wx = (nx - 0.18) / 0.34; // 0..1
          const wy = (ny - 0.36) / 0.28; // 0..1
          if (wx >= 0 && wx <= 1 && wy >= 0 && wy <= 1) {
            const stroke = 0.14;
            const d1 = Math.abs(wx - (0.08 + wy * 0.18));
            const d2 = Math.abs(wx - (0.50 - (1 - wy) * 0.24));
            const d3 = Math.abs(wx - (0.50 + (1 - wy) * 0.24));
            const d4 = Math.abs(wx - (0.92 - wy * 0.18));
            if (
              (d1 < stroke * 0.6) ||
              (wy > 0.25 && d2 < stroke * 0.55) ||
              (wy > 0.25 && d3 < stroke * 0.55) ||
              (d4 < stroke * 0.6)
            ) {
              r = 255; g = 255; b = 255;
            }
          }
        }
      }

      raw[idx] = r; raw[idx + 1] = g; raw[idx + 2] = b; raw[idx + 3] = a;
    }
  }

  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

  const idat = zlib.deflateSync(raw, { level: 9 });
  const png = Buffer.concat([
    sig,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
  fs.writeFileSync(outPath, png);
}

generateWordPngIcon(192, path.join(publicIcons, 'icon-192.png'));
generateWordPngIcon(512, path.join(publicIcons, 'icon-512.png'));
generateWordPngIcon(180, path.join(publicIcons, 'apple-touch-icon.png'));
console.log('Generated PWA PNG & SVG icons in public/icons/');
