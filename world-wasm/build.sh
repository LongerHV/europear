#!/usr/bin/env bash
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BUILD_DIR="$SCRIPT_DIR/build"
mkdir -p "$BUILD_DIR"
cd "$BUILD_DIR"
emcmake cmake .. -DCMAKE_BUILD_TYPE=Release
emmake make -j"$(nproc)"
# Copy outputs to processor/ so index.html can load them
cp world_wasm.js world_wasm.wasm "$SCRIPT_DIR/../"
echo "Done. world_wasm.js and world_wasm.wasm written to processor/"
