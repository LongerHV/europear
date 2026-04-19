/* bin_format.h */
#pragma once
#include <stdint.h>

#define TETO_MAGIC        "TETO"
#define TETO_VERSION      1
#define TETO_FFT_SIZE     1024
#define TETO_BINS         513        /* FFT_SIZE/2 + 1 */
#define TETO_MAX_FRAMES   10         /* median frames stored per phoneme */
#define TETO_SAMPLE_RATE  22050

#define VB_TYPE_CV        0          /* tandokuon  ~100 phonemes */
#define VB_TYPE_VCV       1          /* renzokuon  ~450 phonemes */

typedef struct __attribute__((packed)) {
    char     magic[4];               /* "TETO"                          */
    uint8_t  version;                /* 1                               */
    uint8_t  voicebank_type;         /* VB_TYPE_CV or VB_TYPE_VCV       */
    uint16_t phoneme_count;
    uint32_t sample_rate;            /* 22050                           */
    uint16_t fft_size;               /* 1024                            */
    uint16_t bins;                   /* 513                             */
    uint8_t  frames_per_phoneme;     /* 10                              */
    uint8_t  reserved[7];
} TetoHeader;                        /* 24 bytes total */

typedef struct __attribute__((packed)) {
    char     name[16];               /* null-terminated, e.g. "a", "ka" */
    uint32_t sp_offset;              /* byte offset into data section   */
    uint32_t ap_offset;              /* byte offset into data section   */
    uint8_t  frame_count;            /* actual frames stored (≤ 10)     */
    uint8_t  reserved[7];
} TetoPhonemeEntry;                  /* 28 bytes total */

/*
 * Data section layout (immediately after the directory):
 *   SP block: phoneme_count × frames_per_phoneme × TETO_BINS × int16_t
 *   AP block: phoneme_count × frames_per_phoneme × TETO_BINS × int16_t
 *
 * SP values: log spectral envelope, scaled so that
 *   i16 = (float)sp_db * 100.0f   (range ≈ ±3276 dB — well within i16)
 * AP values: aperiodicity 0.0–1.0, scaled:
 *   i16 = (float)ap * 32767.0f
 *
 * sp_offset and ap_offset in each PhonemeEntry are offsets from the
 * start of the data section (i.e. add sizeof(TetoHeader) +
 * phoneme_count * sizeof(TetoPhonemeEntry) to get the file offset).
 */
