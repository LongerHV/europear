// world_bridge.cpp
#include <emscripten.h>
#include "World/src/harvest.h"
#include "World/src/cheaptrick.h"
#include "World/src/d4c.h"
#include "World/src/stonemask.h"
#include "World/src/common.h"
#include <cstdlib>
#include <cstring>

extern "C" {

/* Caller allocates all output buffers. Sizes:
 *   f0, time_axis : frame_count doubles
 *   sp            : frame_count * fft_size/2+1 doubles (flattened row-major)
 *   ap            : frame_count * fft_size/2+1 doubles (flattened row-major)
 * Returns frame_count, or -1 on error.
 */
EMSCRIPTEN_KEEPALIVE
int teto_analyse(
    const double* pcm,      /* mono, 22050 Hz */
    int           pcm_len,
    int           sample_rate,
    int           fft_size,
    double*       f0,
    double*       time_axis,
    int           max_frames,
    double*       sp_flat,
    double*       ap_flat
) {
    HarvestOption hopts;
    InitializeHarvestOption(&hopts);
    hopts.frame_period = 5.0;  /* ms — one WORLD frame every 5ms */

    int frame_count = GetSamplesForHarvest(sample_rate, pcm_len,
                                           hopts.frame_period);
    if (frame_count > max_frames) frame_count = max_frames;

    Harvest(pcm, pcm_len, sample_rate, &hopts, time_axis, f0);

    CheapTrickOption copts;
    InitializeCheapTrickOption(sample_rate, &copts);
    copts.fft_size = fft_size;

    /* Allocate the double** jagged array WORLD expects, backed by sp_flat */
    int bins = fft_size / 2 + 1;
    double** sp = (double**)malloc(frame_count * sizeof(double*));
    double** ap = (double**)malloc(frame_count * sizeof(double*));
    for (int i = 0; i < frame_count; i++) {
        sp[i] = sp_flat + i * bins;
        ap[i] = ap_flat + i * bins;
    }

    CheapTrick(pcm, pcm_len, sample_rate, time_axis, f0,
               frame_count, &copts, sp);

    D4COption dopts;
    InitializeD4COption(&dopts);
    D4C(pcm, pcm_len, sample_rate, time_axis, f0,
        frame_count, fft_size, &dopts, ap);

    free(sp);
    free(ap);
    return frame_count;
}

EMSCRIPTEN_KEEPALIVE
int teto_get_frame_count(int pcm_len, int sample_rate) {
    HarvestOption hopts;
    InitializeHarvestOption(&hopts);
    hopts.frame_period = 5.0;
    return GetSamplesForHarvest(sample_rate, pcm_len, hopts.frame_period);
}

} /* extern "C" */
