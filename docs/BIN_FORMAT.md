# Teto .bin Format Specification

Canonical source: `core/include/bin_format.h`. This document derives from it — keep them in sync.

## Overview

The `.bin` file stores pre-analysed spectral data (SP and AP) for each phoneme in a Kasane Teto UTAU voicebank, produced by the WORLD vocoder. It is designed to be loadable by embedded firmware (Daisy) and a browser-based synthesiser.

---

## Constants

| Name                | Value | Notes                        |
|---------------------|-------|------------------------------|
| `TETO_MAGIC`        | "TETO"| 4-byte ASCII magic           |
| `TETO_VERSION`      | 1     |                              |
| `TETO_FFT_SIZE`     | 1024  | WORLD FFT window             |
| `TETO_BINS`         | 513   | FFT_SIZE/2 + 1               |
| `TETO_MAX_FRAMES`   | 10    | Frames stored per phoneme    |
| `TETO_SAMPLE_RATE`  | 22050 | Hz                           |
| `VB_TYPE_CV`        | 0     | Tandokuon (~100 phonemes)    |
| `VB_TYPE_VCV`       | 1     | Renzokuon (~450 phonemes)    |

---

## File Layout

```
[ TetoHeader        ]  24 bytes
[ TetoPhonemeEntry  ]  28 bytes × phoneme_count
[ Data section      ]
    SP block: phoneme_count × frames_per_phoneme × TETO_BINS × int16_t
    AP block: phoneme_count × frames_per_phoneme × TETO_BINS × int16_t
```

---

## TetoHeader (24 bytes, packed)

| Offset | Size | Field              | Description                          |
|--------|------|--------------------|--------------------------------------|
| 0      | 4    | `magic`            | ASCII "TETO"                         |
| 4      | 1    | `version`          | Must be 1                            |
| 5      | 1    | `voicebank_type`   | 0=CV, 1=VCV                          |
| 6      | 2    | `phoneme_count`    | Number of phoneme entries (LE)       |
| 8      | 4    | `sample_rate`      | Must be 22050 (LE)                   |
| 12     | 2    | `fft_size`         | Must be 1024 (LE)                    |
| 14     | 2    | `bins`             | Must be 513 (LE)                     |
| 16     | 1    | `frames_per_phoneme` | Must be 10                         |
| 17     | 7    | `reserved`         | Zero-filled                          |

All multi-byte integers are little-endian.

---

## TetoPhonemeEntry (28 bytes, packed)

| Offset | Size | Field         | Description                                        |
|--------|------|---------------|----------------------------------------------------|
| 0      | 16   | `name`        | Null-terminated alias string, e.g. "a", "ka"       |
| 16     | 4    | `sp_offset`   | Byte offset into data section for SP data (LE)     |
| 20     | 4    | `ap_offset`   | Byte offset into data section for AP data (LE)     |
| 24     | 1    | `frame_count` | Actual frames stored (≤ 10)                        |
| 25     | 3    | `reserved`    | Zero-filled                                        |

`sp_offset` and `ap_offset` are relative to the start of the data section. To get the file offset:

```
file_offset = sizeof(TetoHeader) + phoneme_count * sizeof(TetoPhonemeEntry) + entry.sp_offset
```

---

## Data Section

### SP Block

```
phoneme_count × frames_per_phoneme × TETO_BINS × int16_t
```

SP values are WORLD's log spectral envelope output, scaled:

```
i16 = round(sp_value * 100.0)
```

To recover: `sp_value = i16 / 100.0`

### AP Block

```
phoneme_count × frames_per_phoneme × TETO_BINS × int16_t
```

AP values are WORLD's aperiodicity output (range 0.0–1.0), scaled:

```
i16 = round(ap_value * 32767.0)
```

To recover: `ap_value = i16 / 32767.0`

---

## Frame Selection

The processor selects up to `TETO_MAX_FRAMES` (10) frames from the stable region of each phoneme's audio, evenly spaced. If fewer frames are available, all are used and `frame_count` reflects the actual count.

---

## Validation Checklist

A reader must reject a file if:
- `magic` ≠ "TETO"
- `version` ≠ 1
- `sample_rate` ≠ 22050
- `fft_size` ≠ 1024
- `bins` ≠ 513
- File is smaller than `24 + phoneme_count * 28` bytes
