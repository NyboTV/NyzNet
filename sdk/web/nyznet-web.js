// Zero-install, zero-dependency Browser Web SDK for NyzNet.
// Lets websites (GoFile, PixelDrain, mod portals, cloud drives) accelerate downloads
// for 100% of visitors on Chrome, Edge, Firefox, Safari, iOS, and Android — even with
// ZERO browser extension and ZERO local agent installed.

import { createNyzNetWasm } from "../../nyznet-wasm/pkg/nyznet_wasm.js";

const DEFAULT_MULTI_CHUNK_MIN = 2 * 1024 * 1024;
const DEFAULT_CHUNK_BYTES = 1024 * 1024;

/**
 * Create a NyzNet web download client backed by pure WebAssembly.
 *
 * @param {object} [opts]
 * @param {string|URL|ArrayBuffer|Uint8Array|WebAssembly.Module} [opts.wasmSource]
 * @param {string} [opts.clientId="nyznet-web/1.0"]
 * @param {string} [opts.authHeader]
 * @param {boolean} [opts.multiChunk=true] Optional non-forced parallel Range downloads.
 * @param {number} [opts.multiChunkConns=4]
 * @param {number} [opts.multiChunkMinBytes=2097152]
 * @param {number} [opts.chunkBytes=1048576]
 */
export async function createNyzNetWeb(opts = {}) {
  const wasmSource = opts.wasmSource ?? new URL("../../nyznet-wasm/pkg/nyznet_wasm.wasm", import.meta.url);
  const wasm = await createNyzNetWasm(wasmSource);
  const clientId = opts.clientId || "nyznet-web/1.0";
  const authHeader = opts.authHeader || "";
  const multiChunk = opts.multiChunk !== false;
  const multiChunkConns = Math.max(1, Math.min(8, Number(opts.multiChunkConns) || 4));
  const multiChunkMinBytes = Number(opts.multiChunkMinBytes) || DEFAULT_MULTI_CHUNK_MIN;
  const chunkBytes = Math.max(64 * 1024, Number(opts.chunkBytes) || DEFAULT_CHUNK_BYTES);

  function buildHeaders(extra = {}) {
    const h = { "X-NyzNet-Client": clientId, ...extra };
    if (authHeader) h["X-NyzNet-Auth"] = authHeader;
    return h;
  }

  async function tryMultiChunk(url, signal, onProgress) {
    if (!multiChunk || multiChunkConns <= 1) return null;
    let head;
    try {
      head = await fetch(url, { method: "HEAD", headers: buildHeaders(), signal });
    } catch {
      return null;
    }
    if (!head.ok) return null;
    if (head.headers.get("x-nyznet-encoded")) return null;
    const ar = (head.headers.get("accept-ranges") || "").toLowerCase();
    const totalLen = Number(head.headers.get("content-length") || 0);
    if (!ar.includes("bytes") || totalLen < multiChunkMinBytes || totalLen <= chunkBytes) {
      return null;
    }

    const ranges = [];
    for (let off = 0; off < totalLen; off += chunkBytes) {
      ranges.push([off, Math.min(totalLen - 1, off + chunkBytes - 1)]);
    }
    const parts = new Array(ranges.length);
    let next = 0;
    let loaded = 0;
    let failed = false;
    const workers = Math.min(multiChunkConns, ranges.length);

    async function worker() {
      while (!failed) {
        const i = next++;
        if (i >= ranges.length) return;
        const [start, end] = ranges[i];
        try {
          const r = await fetch(url, {
            headers: buildHeaders({ Range: `bytes=${start}-${end}` }),
            signal,
          });
          if (r.status !== 206) {
            failed = true;
            return;
          }
          const buf = new Uint8Array(await r.arrayBuffer());
          if (buf.length !== end - start + 1) {
            failed = true;
            return;
          }
          parts[i] = buf;
          loaded += buf.length;
          if (onProgress) onProgress({ loaded, total: totalLen, mode: `multi-channel(${workers}x)` });
        } catch {
          failed = true;
          return;
        }
      }
    }

    await Promise.all(Array.from({ length: workers }, () => worker()));
    if (failed || parts.some((p) => !p)) return null;

    const merged = new Uint8Array(totalLen);
    let off = 0;
    for (const p of parts) {
      merged.set(p, off);
      off += p.length;
    }
    return {
      bytes: merged,
      wireBytes: totalLen,
      origBytes: totalLen,
      ratio: 1,
      mode: "multi-channel",
      connectionsUsed: workers,
      codec: "raw",
      contentType: head.headers.get("content-type") || "application/octet-stream",
    };
  }

  return {
    version: () => wasm.version(),

    /**
     * Fetch a URL using NyzNet NZP1 / NZS1 (SHA-256 verified) or optional
     * non-forced multi-channel HTTP Range acceleration, transparently falling
     * back to a normal single-stream fetch on any error or unsupported server.
     */
    async fetchDecoded(url, callOpts = {}) {
      const { signal, onProgress } = callOpts;

      // 1. Optional non-forced multi-channel path for large non-NyzNet HTTP origins.
      const mc = await tryMultiChunk(url, signal, onProgress);
      if (mc) return mc;

      // 2. Standard negotiated GET (NZP1 / NZS1 / CryptoBlind or raw fallback).
      const resp = await fetch(url, { headers: buildHeaders(), signal });
      if (!resp.ok) {
        throw new Error(`HTTP_${resp.status}`);
      }
      const encoded = (resp.headers.get("x-nyznet-encoded") || "").toLowerCase();
      const codec = resp.headers.get("x-nyznet-codec") || (encoded ? encoded : "raw");
      const contentType = resp.headers.get("content-type") || "application/octet-stream";
      const wire = new Uint8Array(await resp.arrayBuffer());

      if (encoded === "nzp1") {
        const plain = wasm.unpackBuffer(wire);
        if (onProgress) onProgress({ loaded: plain.length, total: plain.length, mode: "nzp1" });
        return {
          bytes: plain,
          wireBytes: wire.length,
          origBytes: plain.length,
          ratio: plain.length / Math.max(1, wire.length),
          mode: "nzp1",
          connectionsUsed: 1,
          codec,
          contentType: "application/octet-stream",
        };
      }

      if (encoded === "nzs1") {
        const plain = wasm.unpackStream(wire);
        if (onProgress) onProgress({ loaded: plain.length, total: plain.length, mode: "nzs1" });
        return {
          bytes: plain,
          wireBytes: wire.length,
          origBytes: plain.length,
          ratio: plain.length / Math.max(1, wire.length),
          mode: "nzs1",
          connectionsUsed: 1,
          codec,
          contentType: "application/octet-stream",
        };
      }

      if (onProgress) onProgress({ loaded: wire.length, total: wire.length, mode: "standard" });
      return {
        bytes: wire,
        wireBytes: wire.length,
        origBytes: wire.length,
        ratio: 1,
        mode: "standard",
        connectionsUsed: 1,
        codec: "raw",
        contentType,
      };
    },

    /**
     * Download a URL directly into the visitor's browser Downloads folder
     * using a temporary Blob URL (automatically revoked).
     */
    async downloadFile(url, filename, callOpts = {}) {
      const res = await this.fetchDecoded(url, callOpts);
      const blob = new Blob([res.bytes], { type: res.contentType });
      const objUrl = URL.createObjectURL(blob);
      try {
        const a = document.createElement("a");
        a.href = objUrl;
        a.download = filename || "download.bin";
        a.style.display = "none";
        document.body.appendChild(a);
        a.click();
        a.remove();
      } finally {
        setTimeout(() => URL.revokeObjectURL(objUrl), 60_000);
      }
      return res;
    },
  };
}
