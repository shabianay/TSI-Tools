import { defineConfig } from 'vite';
import laravel from 'laravel-vite-plugin';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
    plugins: [
        laravel({
            input: ['resources/css/app.css', 'resources/js/app.js'],
            refresh: true,
        }),
        tailwindcss(),
    ],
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
