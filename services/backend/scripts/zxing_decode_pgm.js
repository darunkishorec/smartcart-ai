const fs = require('fs');
const path = require('path');
const z = require('@zxing/library');

const backendRoot = path.resolve(__dirname, '..');
const assets = path.join(backendRoot, 'test-assets');
const mappingPath = path.join(assets, 'barcode_mapping.json');
const ppmDir = path.join(assets, 'zxing');
const outPath = path.join(assets, 'zxing_decode_raw.json');

function readPpm(file) {
  const buf = fs.readFileSync(file);
  let pos = 0;
  const tokens = [];
  while (tokens.length < 4) {
    while (pos < buf.length && /\s/.test(String.fromCharCode(buf[pos]))) pos += 1;
    if (buf[pos] === 0x23) {
      while (pos < buf.length && buf[pos] !== 0x0a) pos += 1;
      continue;
    }
    const start = pos;
    while (pos < buf.length && !/\s/.test(String.fromCharCode(buf[pos]))) pos += 1;
    tokens.push(buf.slice(start, pos).toString('ascii'));
  }
  pos += 1; // single whitespace after maxval
  if (tokens[0] !== 'P6') throw new Error(`Unsupported PPM magic ${tokens[0]}`);
  const width = Number(tokens[1]);
  const height = Number(tokens[2]);
  const rgb = buf.slice(pos, pos + width * height * 3);
  const lum = new Uint8ClampedArray(width * height);
  for (let i = 0, j = 0; i < lum.length; i += 1, j += 3) {
    const r = rgb[j];
    const g = rgb[j + 1];
    const b = rgb[j + 2];
    lum[i] = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
  }
  return { width, height, data: lum };
}

const mapping = JSON.parse(fs.readFileSync(mappingPath, 'utf8'));
const results = [];
for (const item of mapping.products) {
  const ppmPath = path.join(ppmDir, `product_${String(item.index).padStart(2, '0')}.ppm`);
  const entry = { index: item.index, expectedBarcode: item.barcode, productName: item.productName, ppm: ppmPath };
  try {
    const { width, height, data } = readPpm(ppmPath);
    const source = new z.RGBLuminanceSource(data, width, height);
    const bitmap = new z.BinaryBitmap(new z.HybridBinarizer(source));
    const hints = new Map();
    hints.set(z.DecodeHintType.POSSIBLE_FORMATS, [
      z.BarcodeFormat.EAN_13,
      z.BarcodeFormat.EAN_8,
      z.BarcodeFormat.UPC_A,
      z.BarcodeFormat.UPC_E,
      z.BarcodeFormat.CODE_128,
    ]);
    const reader = new z.MultiFormatReader();
    const result = reader.decode(bitmap, hints);
    entry.decodedText = result.getText();
    entry.format = String(result.getBarcodeFormat ? result.getBarcodeFormat() : result.format);
    entry.error = null;
  } catch (error) {
    entry.decodedText = null;
    entry.format = null;
    entry.error = error && error.message ? error.message : String(error);
  }
  results.push(entry);
}

fs.writeFileSync(outPath, JSON.stringify(results, null, 2));
console.log(`Decoded ${results.length} images -> ${outPath}`);
