// js/bin_packer.js
import { parseOto, stableRegion } from './oto_parser.js';

const MAGIC            = 'TETO';
const VERSION          = 1;
const FFT_SIZE         = 1024;
const BINS             = 513;          /* FFT_SIZE/2 + 1 */
const MAX_FRAMES       = 10;
const SAMPLE_RATE      = 22050;
const HEADER_BYTES     = 24;
const ENTRY_BYTES      = 28;

/* SP scale: store as i16 = sp_linear_log_value * 100.
 * AP scale: store as i16 = ap_0_to_1 * 32767. */
const SP_SCALE = 100.0;
const AP_SCALE = 32767.0;

/**
 * Select up to MAX_FRAMES evenly-spaced frame indices from a run of frames.
 */
function selectFrames(totalFrames, count = MAX_FRAMES) {
  if (totalFrames <= count) return Array.from({ length: totalFrames }, (_, i) => i);
  const step = (totalFrames - 1) / (count - 1);
  return Array.from({ length: count }, (_, i) => Math.round(i * step));
}

/**
 * Pack all analysed phonemes into a .bin ArrayBuffer.
 *
 * @param {Array<{alias: string, sp: Float64Array[], ap: Float64Array[]}>} phonemes
 *   Each element has `alias` (string) and `sp`/`ap` as arrays of Float64Arrays,
 *   one Float64Array per frame, length BINS each.
 * @param {number} voicebankType  0 = CV, 1 = VCV
 * @returns {ArrayBuffer}
 */
export function packBin(phonemes, voicebankType) {
  const count = phonemes.length;

  /* Calculate data section size */
  const framesPerPhoneme = MAX_FRAMES;
  const bytesPerPhonemeBlock = framesPerPhoneme * BINS * 2; /* i16 */
  const dataSectionBytes = count * bytesPerPhonemeBlock * 2; /* SP + AP */

  const totalBytes =
    HEADER_BYTES +
    count * ENTRY_BYTES +
    dataSectionBytes;

  const buf = new ArrayBuffer(totalBytes);
  const view = new DataView(buf);
  let cursor = 0;

  /* --- Header --- */
  for (let i = 0; i < 4; i++) view.setUint8(cursor++, MAGIC.charCodeAt(i));
  view.setUint8(cursor++, VERSION);
  view.setUint8(cursor++, voicebankType);
  view.setUint16(cursor, count, true);           cursor += 2;
  view.setUint32(cursor, SAMPLE_RATE, true);     cursor += 4;
  view.setUint16(cursor, FFT_SIZE, true);        cursor += 2;
  view.setUint16(cursor, BINS, true);            cursor += 2;
  view.setUint8(cursor++, framesPerPhoneme);
  cursor += 7; /* reserved */

  /* --- Directory --- */
  const dirStart  = HEADER_BYTES;
  const dataStart = dirStart + count * ENTRY_BYTES;
  /* offsets within the data section */
  const spBase    = 0;
  const apBase    = count * bytesPerPhonemeBlock;

  for (let p = 0; p < count; p++) {
    const { alias, sp, ap } = phonemes[p];
    const nameBytes = new TextEncoder().encode(alias.slice(0, 15));
    /* name field: 16 bytes, null-padded */
    for (let i = 0; i < 16; i++) {
      view.setUint8(cursor++, i < nameBytes.length ? nameBytes[i] : 0);
    }
    const spOff = spBase + p * bytesPerPhonemeBlock;
    const apOff = apBase + p * bytesPerPhonemeBlock;
    view.setUint32(cursor, spOff, true); cursor += 4;
    view.setUint32(cursor, apOff, true); cursor += 4;
    view.setUint8(cursor++, Math.min(sp.length, framesPerPhoneme));
    cursor += 7; /* reserved */
  }

  /* --- Data section --- */
  for (let p = 0; p < count; p++) {
    const { sp } = phonemes[p];
    const indices = selectFrames(sp.length);
    for (let fi = 0; fi < framesPerPhoneme; fi++) {
      const frame = sp[indices[Math.min(fi, indices.length - 1)]];
      const base  = dataStart + spBase + (p * framesPerPhoneme + fi) * BINS * 2;
      for (let b = 0; b < BINS; b++) {
        const raw = Math.round(frame[b] * SP_SCALE);
        view.setInt16(base + b * 2, Math.max(-32768, Math.min(32767, raw)), true);
      }
    }
  }
  for (let p = 0; p < count; p++) {
    const { ap } = phonemes[p];
    const indices = selectFrames(ap.length);
    for (let fi = 0; fi < framesPerPhoneme; fi++) {
      const frame = ap[indices[Math.min(fi, indices.length - 1)]];
      const base  = dataStart + apBase + (p * framesPerPhoneme + fi) * BINS * 2;
      for (let b = 0; b < BINS; b++) {
        const raw = Math.round(frame[b] * AP_SCALE);
        view.setInt16(base + b * 2, Math.max(-32768, Math.min(32767, raw)), true);
      }
    }
  }

  return buf;
}

/**
 * Validate a .bin ArrayBuffer. Returns { ok: boolean, error?: string }.
 */
export function validateBin(buf) {
  if (buf.byteLength < HEADER_BYTES) return { ok: false, error: 'too small' };
  const view = new DataView(buf);
  const magic = String.fromCharCode(
    view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3)
  );
  if (magic !== MAGIC) return { ok: false, error: `bad magic: ${magic}` };
  if (view.getUint8(4) !== VERSION) return { ok: false, error: 'wrong version' };
  const count   = view.getUint16(6,  true);
  const sr      = view.getUint32(8,  true);
  const fft     = view.getUint16(12, true);
  const bins    = view.getUint16(14, true);
  if (sr !== SAMPLE_RATE) return { ok: false, error: `bad sample rate: ${sr}` };
  if (fft !== FFT_SIZE)   return { ok: false, error: `bad fft size: ${fft}` };
  if (bins !== BINS)      return { ok: false, error: `bad bins: ${bins}` };
  const expectedMin = HEADER_BYTES + count * ENTRY_BYTES;
  if (buf.byteLength < expectedMin) return { ok: false, error: 'truncated' };
  return { ok: true };
}
