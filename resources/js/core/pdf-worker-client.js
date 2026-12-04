import { createRpc } from './rpc.js';

let rpc = null;

export function pdfTools() {
    if (!rpc) {
        rpc = createRpc(
            () => new Worker(new URL('../workers/pdf-tools.worker.js', import.meta.url), { type: 'module' }),
        );
    }
    return rpc;
}

/** Salin Uint8Array menjadi ArrayBuffer baru agar aman dipindahkan ke worker. */
export function toBuffer(bytes) {
    return bytes.slice().buffer;
}
