#!/bin/sh
set -eu
cd "$(dirname "$0")"
for target in ornata-grid ornata-matrix; do
  xcrun clang -O2 -I source/librazermacos/include "source/$target.c" source/librazermacos/razercommon.c source/librazermacos/razerchromacommon.c -framework IOKit -framework CoreFoundation -o "$target"
done
