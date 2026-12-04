/*
 * Web Worker Ghostscript (WebAssembly). File diproses sepenuhnya di browser.
 * Ghostscript berlisensi AGPL-3.0 — lihat README bagian lisensi.
 */
/* global importScripts, WebAssembly */
importScripts('../vendor/gs/browser.js', '../vendor/gs/gs.js');

var createGs = self.exports && self.exports.Module;
var wasmUrl = new URL('../vendor/gs/gs.wasm', self.location.href).href;
var compiled = null;

function compile() {
    if (compiled) return compiled;
    compiled = (WebAssembly.compileStreaming
        ? WebAssembly.compileStreaming(fetch(wasmUrl)).catch(function () {
              // MIME .wasm salah di server: tetap jalan lewat ArrayBuffer
              return fetch(wasmUrl).then(function (r) { return r.arrayBuffer(); }).then(WebAssembly.compile);
          })
        : fetch(wasmUrl).then(function (r) {
              if (!r.ok) throw new Error('Gagal memuat gs.wasm (' + r.status + ')');
              return r.arrayBuffer();
          }).then(WebAssembly.compile)
    ).catch(function (e) {
        compiled = null;
        throw e;
    });
    return compiled;
}

self.onmessage = function (e) {
    var msg = e.data;
    var id = msg.id;
    var logs = [];
    var pages = 0;

    function onLine(t) {
        logs.push(t);
        if (logs.length > 200) logs.shift();
        var m = /^Page (\d+)/.exec(t);
        if (m) {
            pages = Number(m[1]);
            self.postMessage({ id: id, progress: { page: pages } });
        }
    }

    compile()
        .then(function (mod) {
            return createGs({
                noInitialRun: true,
                print: onLine,
                printErr: onLine,
                instantiateWasm: function (imports, done) {
                    WebAssembly.instantiate(mod, imports).then(function (inst) { done(inst); });
                    return {};
                },
            });
        })
        .then(function (gs) {
            gs.FS.writeFile('/in.pdf', new Uint8Array(msg.input));
            var code = gs.callMain(msg.args);
            var out = null;
            try {
                out = gs.FS.readFile('/out.pdf');
            } catch (err) {
                out = null;
            }
            if (code !== 0 || !out || out.length === 0) {
                var text = logs.join('\n');
                var err = new Error(text || 'Ghostscript gagal (kode ' + code + ')');
                if (/password|encrypt/i.test(text)) err.name = 'PasswordException';
                else if (/Unrecoverable|cannot find|No pages|syntax error|is not a PDF|Error:/i.test(text)) err.name = 'InvalidPDFException';
                throw err;
            }
            var buf = out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength);
            self.postMessage({ id: id, result: { bytes: buf, log: logs.slice(-20) } }, [buf]);
        })
        .catch(function (err) {
            var message = (err && err.message) || String(err);
            var name = (err && err.name) || 'Error';
            if (/memory|Cannot enlarge|allocation/i.test(message)) name = 'RangeError';
            self.postMessage({ id: id, error: { message: message, name: name } });
        });
};
