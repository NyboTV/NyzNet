import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CODEC_AUTO,
  CODEC_CRYPTO_BLIND,
  CODEC_GZIP_PREDICT,
  CODEC_PNG_PREDICT,
  CODEC_PREDICT,
  CODEC_RAW,
  CODEC_ZIP_PREDICT,
  createNyzNetWasm,
} from "../../nyznet-wasm/pkg/nyznet_wasm.js";

export {
  CODEC_AUTO,
  CODEC_CRYPTO_BLIND,
  CODEC_GZIP_PREDICT,
  CODEC_PNG_PREDICT,
  CODEC_PREDICT,
  CODEC_RAW,
  CODEC_ZIP_PREDICT,
};

const __dirname = dirname(fileURLToPath(import.meta.url));
const DEFAULT_WASM_PATH = join(__dirname, "..", "..", "nyznet-wasm", "pkg", "nyznet_wasm.wasm");

/**
 * Load the NyzNet WebAssembly SDK in Node.js (zero native compilation needed).
 * @param {string} [wasmPath]
 */
export async function loadNyzNet(wasmPath = DEFAULT_WASM_PATH) {
  const bytes = await readFile(wasmPath);
  return createNyzNetWasm(bytes);
}

/**
 * Express/Connect middleware helper that transparently packs responses for
 * authorized NyzNet clients (`X-NyzNet-Client`) and falls back for normal browsers.
 */
export function nyzNetMiddleware(client, policyConfig) {
  return (req, res, next) => {
    res.setHeader("X-NyzNet-Supported", "1");
    res.setHeader("X-NyzNet-Policy", policyConfig.policy || "both");
    res.sendNyzNet = (rawBuffer, contentType = "application/octet-stream") => {
      const buf = rawBuffer instanceof Uint8Array ? rawBuffer : new Uint8Array(rawBuffer);
      const decision = client.evaluatePolicy(
        policyConfig,
        req.headers["x-nyznet-client"],
        req.headers["x-nyznet-auth"],
        req.path || "/",
        Boolean(policyConfig.monetizedLicenseActive),
      );
      if (decision.decision === "allow") {
        const wire = client.packBuffer(buf, CODEC_AUTO);
        if (wire.length < buf.length) {
          res.setHeader("X-NyzNet-Encoded", "nzp1");
          res.setHeader("X-NyzNet-Orig-Len", String(buf.length));
          res.setHeader("X-NyzNet-Wire-Len", String(wire.length));
          res.setHeader("Content-Type", "application/vnd.nyznet.nzp1");
          return res.end(Buffer.from(wire));
        }
      }
      res.setHeader("Content-Type", contentType);
      return res.end(Buffer.from(buf));
    };
    next();
  };
}
