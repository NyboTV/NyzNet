// Zero-dependency ESM loader for NyzNet WebAssembly (`nyznet_wasm.wasm`).
// Works identically in Chrome, Edge, Brave, Firefox, and Node.js.

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export const CODEC_RAW = 0;
export const CODEC_PREDICT = 1;
export const CODEC_ZIP_PREDICT = 2;
export const CODEC_PNG_PREDICT = 3;
export const CODEC_CRYPTO_BLIND = 4;
export const CODEC_GZIP_PREDICT = 5;
export const CODEC_AUTO = 255;

function readLenPrefixed(exports, ptr) {
  if (!ptr) {
    return null;
  }
  const view = new DataView(exports.memory.buffer);
  const len = view.getUint32(ptr, true);
  const out = new Uint8Array(exports.memory.buffer, ptr + 4, len).slice();
  exports.nyznet_wasm_free(ptr, 4 + len);
  return out;
}

function writeBytes(exports, bytes) {
  if (!bytes || bytes.length === 0) {
    return { ptr: 0, len: 0 };
  }
  const ptr = exports.nyznet_wasm_alloc(bytes.length);
  if (!ptr) {
    throw new Error("NYZNET_WASM_OOM");
  }
  new Uint8Array(exports.memory.buffer, ptr, bytes.length).set(bytes);
  return { ptr, len: bytes.length };
}

export async function createNyzNetWasm(wasmSource) {
  let instance;
  if (wasmSource instanceof WebAssembly.Module) {
    instance = await WebAssembly.instantiate(wasmSource, {});
  } else if (wasmSource instanceof ArrayBuffer || ArrayBuffer.isView(wasmSource)) {
    const res = await WebAssembly.instantiate(wasmSource, {});
    instance = res.instance;
  } else if (typeof wasmSource === "string" || wasmSource instanceof URL) {
    const resp = await fetch(wasmSource);
    if (!resp.ok) {
      throw new Error(`Failed to fetch NyzNet WASM: HTTP ${resp.status}`);
    }
    const buf = await resp.arrayBuffer();
    const res = await WebAssembly.instantiate(buf, {});
    instance = res.instance;
  } else {
    throw new Error("Unsupported wasmSource (expected URL, ArrayBuffer, Uint8Array, or WebAssembly.Module)");
  }

  const exports = instance.exports;

  return {
    version() {
      const ptr = exports.nyznet_wasm_version_ptr();
      const len = exports.nyznet_wasm_version_len();
      return decoder.decode(new Uint8Array(exports.memory.buffer, ptr, len));
    },

    detectCodec(data) {
      const u8 = data instanceof Uint8Array ? data : new Uint8Array(data);
      const { ptr, len } = writeBytes(exports, u8);
      try {
        return exports.nyznet_wasm_detect_codec(ptr, len);
      } finally {
        if (ptr) exports.nyznet_wasm_free(ptr, len);
      }
    },

    packBuffer(data, codec = CODEC_AUTO) {
      const u8 = data instanceof Uint8Array ? data : new Uint8Array(data);
      const { ptr, len } = writeBytes(exports, u8);
      try {
        const outPtr = exports.nyznet_wasm_pack_buffer(ptr, len, codec);
        const out = readLenPrefixed(exports, outPtr);
        if (!out) {
          throw new Error("NYZNET_WASM_PACK_FAILED");
        }
        return out;
      } finally {
        if (ptr) exports.nyznet_wasm_free(ptr, len);
      }
    },

    unpackBuffer(wire) {
      const u8 = wire instanceof Uint8Array ? wire : new Uint8Array(wire);
      const { ptr, len } = writeBytes(exports, u8);
      try {
        const outPtr = exports.nyznet_wasm_unpack_buffer(ptr, len);
        const out = readLenPrefixed(exports, outPtr);
        if (!out) {
          throw new Error("NYZNET_WASM_UNPACK_OR_SHA256_FAILED");
        }
        return out;
      } finally {
        if (ptr) exports.nyznet_wasm_free(ptr, len);
      }
    },

    packStream(data, chunkSize = 4 * 1024 * 1024, codec = CODEC_AUTO) {
      const u8 = data instanceof Uint8Array ? data : new Uint8Array(data);
      const { ptr, len } = writeBytes(exports, u8);
      try {
        const outPtr = exports.nyznet_wasm_pack_stream(ptr, len, chunkSize >>> 0, codec);
        const out = readLenPrefixed(exports, outPtr);
        if (!out) {
          throw new Error("NYZNET_WASM_PACK_STREAM_FAILED");
        }
        return out;
      } finally {
        if (ptr) exports.nyznet_wasm_free(ptr, len);
      }
    },

    unpackStream(wire) {
      const u8 = wire instanceof Uint8Array ? wire : new Uint8Array(wire);
      const { ptr, len } = writeBytes(exports, u8);
      try {
        const outPtr = exports.nyznet_wasm_unpack_stream(ptr, len);
        const out = readLenPrefixed(exports, outPtr);
        if (!out) {
          throw new Error("NYZNET_WASM_UNPACK_STREAM_FAILED");
        }
        return out;
      } finally {
        if (ptr) exports.nyznet_wasm_free(ptr, len);
      }
    },

    evaluatePolicy(config, clientHeader, authHeader, path, monetizedActive = false) {
      const cBuf = writeBytes(exports, encoder.encode(JSON.stringify(config)));
      const cliBuf = writeBytes(exports, encoder.encode(clientHeader || ""));
      const authBuf = writeBytes(exports, encoder.encode(authHeader || ""));
      const pBuf = writeBytes(exports, encoder.encode(path || "/"));
      try {
        const outPtr = exports.nyznet_wasm_evaluate_policy(
          cBuf.ptr,
          cBuf.len,
          cliBuf.ptr,
          cliBuf.len,
          authBuf.ptr,
          authBuf.len,
          pBuf.ptr,
          pBuf.len,
          monetizedActive ? 1 : 0,
        );
        const out = readLenPrefixed(exports, outPtr);
        if (!out) {
          throw new Error("NYZNET_WASM_POLICY_FAILED");
        }
        return JSON.parse(decoder.decode(out));
      } finally {
        if (cBuf.ptr) exports.nyznet_wasm_free(cBuf.ptr, cBuf.len);
        if (cliBuf.ptr) exports.nyznet_wasm_free(cliBuf.ptr, cliBuf.len);
        if (authBuf.ptr) exports.nyznet_wasm_free(authBuf.ptr, authBuf.len);
        if (pBuf.ptr) exports.nyznet_wasm_free(pBuf.ptr, pBuf.len);
      }
    },
  };
}
