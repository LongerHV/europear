// js/oto_parser.js

/**
 * Parse an oto.ini string into an array of phoneme entries.
 * Returns: Array of { alias, file, offsetMs, consonantMs, cutoffMs,
 *                      preutteranceMs, overlapMs }
 * Skips comment lines (starting with //) and blank lines.
 */
export function parseOto(text) {
  const entries = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('//')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const file   = line.slice(0, eq).trim();
    const parts  = line.slice(eq + 1).split(',');
    if (parts.length < 6) continue;
    const [alias, offset, consonant, cutoff, preutterance, overlap] = parts;
    entries.push({
      alias:          alias.trim(),
      file:           file,
      offsetMs:       parseFloat(offset),
      consonantMs:    parseFloat(consonant),
      cutoffMs:       parseFloat(cutoff),      /* negative = from end of file */
      preutteranceMs: parseFloat(preutterance),
      overlapMs:      parseFloat(overlap),
    });
  }
  return entries;
}

/**
 * Extract the stable vowel region for a phoneme entry, expressed as
 * [startSample, endSample] at the given sample rate.
 * We use the region from (offset + consonant) to the preutterance point,
 * which is the steady-state portion of the phoneme best suited for
 * spectral analysis.
 */
export function stableRegion(entry, sampleRate) {
  const startMs = entry.offsetMs + entry.consonantMs;
  // preutterance is measured from offset
  const endMs   = entry.offsetMs + entry.preutteranceMs;
  const clampedEnd = endMs > startMs ? endMs : startMs + 100; /* fallback 100ms */
  return [
    Math.round(startMs   * sampleRate / 1000),
    Math.round(clampedEnd * sampleRate / 1000),
  ];
}
