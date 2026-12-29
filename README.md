# Login Barcode Generator

Tired of typing in the same username and password on your Zebra/TC all day long? Put them in a barcode and just scan it instead!

Barcode scanner can often be configured to accept Tab and Enter keys from barcodes, which lets you create small scripts as barcodes, perfect for logins.

It's run 100% in the browser and is available here: https://mikaeldui.github.io/login-barcodes/

![image](https://github.com/user-attachments/assets/05c2a5ae-abef-4b6b-9d1c-06e2bc0a3582)

## WebAssembly

Barcode matrices (Aztec, QR) are rasterised by a small hand-assembled WebAssembly module, [`wasm/raster.wasm`](wasm/raster.wasm), with an automatic JavaScript fallback. Rebuild it with `node tools/build-wasm.js`. Encoding is still done by `barcode.js` (Aztec, QR) and `bwip-js` (DotCode, Han Xin).
