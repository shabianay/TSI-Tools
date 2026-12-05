/*
 * Salin berkas WebAssembly & data bahasa ke public/vendor agar semua pemrosesan
 * berjalan dari server sendiri (tanpa CDN). Dijalankan otomatis sebelum build.
 */
import { cpSync, mkdirSync, existsSync, rmSync, readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { gzipSync, constants } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const nm = join(root, 'node_modules');
const out = join(root, 'public', 'vendor');

function copy(from, to) {
    const src = join(nm, from);
    if (!existsSync(src)) throw new Error(`Tidak ditemukan: ${src} — jalankan "npm install" dulu.`);
    mkdirSync(dirname(join(out, to)), { recursive: true });
    cpSync(src, join(out, to), { recursive: true });
}

rmSync(out, { recursive: true, force: true });

// Ghostscript (kompresi & kunci PDF) — AGPL-3.0
copy('@jspawn/ghostscript-wasm/browser.js', 'gs/browser.js');
copy('@jspawn/ghostscript-wasm/gs.js', 'gs/gs.js');
copy('@jspawn/ghostscript-wasm/gs.wasm', 'gs/gs.wasm');
copy('@jspawn/ghostscript-wasm/LICENSE', 'gs/LICENSE');

// Tesseract (OCR)
copy('tesseract.js/dist/worker.min.js', 'tesseract/worker.min.js');
for (const f of readdirSync(join(nm, 'tesseract.js-core'))) {
    if (/^tesseract-core.*\.(wasm\.js|wasm|js)$/.test(f)) copy(`tesseract.js-core/${f}`, `tesseract/core/${f}`);
}
// Data bahasa Indonesia & Inggris (model "best_int": akurasi tinggi)
copy('@tesseract.js-data/ind/4.0.0_best_int/ind.traineddata.gz', 'tesseract/lang/ind.traineddata.gz');
copy('@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', 'tesseract/lang/eng.traineddata.gz');

// Pemisah latar foto: onnxruntime-web (MIT) + model MODNet (Apache-2.0, lihat resources/models/modnet)
copy('onnxruntime-web/dist/ort-wasm-simd-threaded.wasm', 'ort/ort-wasm-simd-threaded.wasm');
copy('onnxruntime-web/dist/ort-wasm-simd-threaded.mjs', 'ort/ort-wasm-simd-threaded.mjs');
cpSync(join(root, 'resources/models/onnxruntime-web/LICENSE'), join(out, 'ort/LICENSE'));
mkdirSync(join(out, 'modnet'), { recursive: true });
// Ekstensi .bin: ikut di-cache Cloudflare (.onnx tidak), jadi hosting tidak mengirim 6,6 MB berulang kali
cpSync(join(root, 'resources/models/modnet/modnet-quantized.onnx'), join(out, 'modnet/modnet.bin'));
cpSync(join(root, 'resources/models/modnet/LICENSE'), join(out, 'modnet/LICENSE'));

// Versi .gz siap pakai untuk file besar: Apache mengirimnya langsung (lihat public/.htaccess),
// jadi hosting tidak memakai CPU untuk mengompres ±15 MB setiap kali ada pengunjung baru.
let saved = 0;
function precompress(dir) {
    for (const f of readdirSync(dir, { withFileTypes: true })) {
        const path = join(dir, f.name);
        if (f.isDirectory()) {
            if (f.name !== 'lang') precompress(path); // data bahasa sudah berupa .gz
        } else if (/\.(wasm|js)$/.test(f.name) && statSync(path).size > 200 * 1024) {
            const raw = readFileSync(path);
            const gz = gzipSync(raw, { level: constants.Z_BEST_COMPRESSION });
            writeFileSync(path + '.gz', gz);
            saved += raw.length - gz.length;
        }
    }
}
precompress(out);

console.log(`Vendor disalin ke public/vendor (pra-kompres hemat ${(saved / 1048576).toFixed(1)} MB per set unduhan)`);
