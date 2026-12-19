import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
// One pass over the raw bytes. A table maps each byte to its IBAN value
// (digit 0-9, letter 10-35), -2 for a space, -3 for LF, -1 for anything
// else (including every byte of a non-ASCII character, which can never
// be part of a match). The rearranged number is suffix followed by the
// first four characters; those always expand to six digits, so the
// checksum is (suffixMod * 27 + prefix) % 97 === 1, since 10^6 % 97 = 27.
// suffix is reduced only once it passes 1e13, far below 2^53, so every
// intermediate stays an exact integer. Once a line is known invalid its
// answer is fixed (CC if two leading letters were seen, else XX), so the
// rest of the line is skipped without further work. Answers are written
// as bytes into a preallocated buffer that doubles if it ever fills.
const inputDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const name = readdirSync(inputDir).find((entry) => entry.endsWith('.in'));
const buf = readFileSync(`${inputDir}/${name}`);
const table = new Int8Array(256).fill(-1);
for (let i = 0; i < 10; i++) table[48 + i] = i;
for (let i = 0; i < 26; i++) {
  table[65 + i] = 10 + i;
  table[97 + i] = 10 + i;
}
table[32] = -2;
table[10] = -3;
const n = buf.length;
let cap = (n >> 1) + 64;
let out = Buffer.allocUnsafe(cap);
let op = 0;
let i = 0;
while (i < n) {
  let count = 0;
  let cc0 = 88;
  let cc1 = 88;
  let prefix = 0;
  let suffix = 0;
  let bad = 0;
  while (i < n) {
    const b = buf[i++];
    const v = table[b];
    if (v >= 0) {
      if (count < 2) {
        if (v < 10) { bad = 1; break; }
        if (count === 0) cc0 = b & ~32; else cc1 = b & ~32;
        prefix = prefix * 100 + v;
      } else if (count < 4) {
        if (v >= 10) { bad = 1; break; }
        prefix = prefix * 10 + v;
      } else if (count < 34) {
        suffix = v < 10 ? suffix * 10 + v : suffix * 100 + v;
        if (suffix > 1e13) suffix %= 97;
      } else {
        bad = 1;
        break;
      }
      count++;
    } else if (v === -2) {
      continue;
    } else if (v === -3) {
      i--;
      break;
    } else {
      bad = 1;
      break;
    }
  }
  if (bad) {
    while (i < n && buf[i] !== 10) i++;
  }
  if (i < n) i++;
  if (op + 11 > cap) {
    const bigger = Buffer.allocUnsafe(cap * 2);
    out.copy(bigger, 0, 0, op);
    out = bigger;
    cap *= 2;
  }
  if (count < 2) {
    cc0 = 88;
    cc1 = 88;
  }
  out[op++] = cc0;
  out[op++] = cc1;
  out[op++] = 32;
  if (!bad && count >= 15 && ((suffix % 97) * 27 + prefix) % 97 === 1) {
    out[op++] = 86;
    out[op++] = 65;
    out[op++] = 76;
    out[op++] = 73;
    out[op++] = 68;
  } else {
    out[op++] = 73;
    out[op++] = 78;
    out[op++] = 86;
    out[op++] = 65;
    out[op++] = 76;
    out[op++] = 73;
    out[op++] = 68;
  }
  out[op++] = 10;
}
writeFileSync(`${outputDir}/${name.slice(0, -3)}.out`, out.subarray(0, op));
