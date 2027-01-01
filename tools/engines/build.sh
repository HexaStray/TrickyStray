#!/bin/bash
# Builds Ethereal, Weiss and 4ku for the browser, each from the exact commit in commits.txt.
# Needs: git, python3 with "pip install ziglang". Run it in this folder; the .wasm files land here too.
set -e
Z="python3 -m ziglang"
W="-target wasm32-wasi -O3 -DNDEBUG -mcpu=generic+simd128+bulk_memory+exception_handling -I shim -D_WASI_EMULATED_PROCESS_CLOCKS -D_WASI_EMULATED_SIGNAL -D_WASI_EMULATED_MMAN -lwasi-emulated-process-clocks -lwasi-emulated-signal -Wl,-z,stack-size=8388608 -Wl,--strip-all -w -D__ENDIAN_DEFINED=1"
J="-mllvm -wasm-enable-sjlj"
S=${SOURCES:-sources}
while read -r name commit url; do
  [ -d "$S/$name" ] || { git clone -q "$url" "$S/$name"; git -C "$S/$name" checkout -q "$commit"; }
done < commits.txt
# One function is declared one way and written another. PCs shrug, browsers don't
sed -i 's/^int tablebasesProbeDTZ/void tablebasesProbeDTZ/' "$S"/ethereal/src/syzygy.h
one() { case $1 in
  ethereal) $Z cc $W $J shim/longjmp.s shim/sys-stubs.c -std=gnu11 -DUSE_NNUE=0 -o ethereal.wasm "$S"/ethereal/src/*.c "$S"/ethereal/src/pyrrhic/tbprobe.c -lm;;
  weiss) $Z cc $W $J shim/longjmp.s shim/sys-stubs.c shim/weiss-stubs.c -iquote "$S"/weiss/src -std=gnu11 -o weiss.wasm "$S"/weiss/src/*.c "$S"/weiss/src/pyrrhic/tbprobe.c -lm;;
  4ku) $Z c++ $W -std=c++20 -fno-exceptions -o 4ku.wasm "$S"/4ku/src/main.cpp;;
esac; }
for e in ${@:-ethereal weiss 4ku}; do one $e; done
