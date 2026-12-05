import { defineConfig } from 'vite';
import laravel from 'laravel-vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
    plugins: [
        laravel({
            input: ['resources/css/app.css', 'resources/js/app.js'],
            refresh: true,
        }),
        tailwindcss(),
    ],
    resolve: {
        alias: {
            // onnxruntime-web tanpa wasm tertanam: mesin dimuat dari /vendor/ort (satu salinan, sudah dipra-kompres)
            'ort-wasm-extern': fileURLToPath(new URL('./node_modules/onnxruntime-web/dist/ort.wasm.min.mjs', import.meta.url)),
        },
    },
    worker: {
        format: 'es',
    },
    build: {
        target: 'es2022',
        chunkSizeWarningLimit: 2500,
    },
    optimizeDeps: {
        exclude: ['pdfjs-dist'],
    },
});
