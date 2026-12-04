/**
 * Panggil fungsi di Web Worker dengan pesan {id, op, payload}. Worker membalas
 * {id, result} | {id, error} | {id, progress}.
 */
export function createRpc(factory) {
    let worker = null;
    let seq = 0;
    const pending = new Map();

    function ensure() {
        if (worker) return worker;
        worker = factory();
        worker.onmessage = (e) => {
            const { id, result, error, progress } = e.data || {};
            const p = pending.get(id);
            if (!p) return;
            if (progress !== undefined) {
                p.onProgress?.(progress);
                return;
            }
            pending.delete(id);
            if (error) {
                const err = new Error(error.message);
                err.name = error.name || 'Error';
                p.reject(err);
            } else p.resolve(result);
        };
        worker.onerror = (e) => {
            const err = new Error(e.message || 'Worker error');
            for (const p of pending.values()) p.reject(err);
            pending.clear();
            worker?.terminate();
            worker = null;
        };
        return worker;
    }

    return {
        call(op, payload, { transfer = [], onProgress } = {}) {
            const w = ensure();
            const id = ++seq;
            return new Promise((resolve, reject) => {
                pending.set(id, { resolve, reject, onProgress });
                w.postMessage({ id, op, payload }, transfer);
            });
        },
        terminate() {
            worker?.terminate();
            worker = null;
            for (const p of pending.values()) p.reject(new Error('Dibatalkan'));
            pending.clear();
        },
    };
}

/** Sisi worker: daftarkan handler. handler(payload, progress) => result | {result, transfer} */
export function serveRpc(handlers) {
    self.onmessage = async (e) => {
        const { id, op, payload } = e.data;
        const progress = (p) => self.postMessage({ id, progress: p });
        try {
            const fn = handlers[op];
            if (!fn) throw new Error(`Operasi tidak dikenal: ${op}`);
            const out = await fn(payload, progress);
            if (out && out.__transfer) self.postMessage({ id, result: out.result }, out.__transfer);
            else self.postMessage({ id, result: out });
        } catch (err) {
            self.postMessage({ id, error: { message: err?.message || String(err), name: err?.name } });
        }
    };
}

export function withTransfer(result, transfer) {
    return { __transfer: transfer, result };
}
