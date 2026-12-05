# MODNet (portrait matting)

Model pemisah orang dari latar untuk alat **Ganti Background Foto** dan pilihan latar di **Pas Foto**.

- Sumber: <https://huggingface.co/Xenova/modnet> (commit `fa2fa546052fba4c08921230a26cc69a333fca12`),
  berkas `onnx/model_quantized.onnx`, ONNX dari <https://github.com/ZHKKKe/MODNet>.
- SHA-256: `92e49898c3e05a6d7a944fc67a8cb87c4aad754ffb6ebd949528c7d1105fee3a`
- Lisensi: Apache License 2.0 (lihat `LICENSE`). Tidak diubah; hanya disalin ke
  `public/vendor/modnet/modnet.bin` oleh `scripts/copy-vendor.mjs` (ekstensi `.bin` agar di-cache Cloudflare).
