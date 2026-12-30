# Login Barcode Generator

Tired of typing in the same username and password on your Zebra/TC all day long? Put them in a barcode and just scan it instead!

Barcode scanner can often be configured to accept Tab and Enter keys from barcodes, which lets you create small scripts as barcodes, perfect for logins.

It's run 100% in the browser and is available here: https://mikaeldui.github.io/login-barcodes/

![image](https://github.com/user-attachments/assets/05c2a5ae-abef-4b6b-9d1c-06e2bc0a3582)

## WebAssembly

All barcode encoding (Aztec, QR, DotCode, Han Xin) and PNG rendering runs in [`wasm/barcodes.wasm`](wasm/barcodes.wasm), a small Rust crate in [`barcodes/`](barcodes) built on [`bwipp-rs`](https://crates.io/crates/bwipp-rs). Rebuild it with:

```sh
rustup target add wasm32-unknown-unknown
cd barcodes && cargo build --release --target wasm32-unknown-unknown
cp target/wasm32-unknown-unknown/release/barcodes.wasm ../wasm/
```

Note: DotCode can't encode non-ASCII characters (the page shows the encoder's message).
