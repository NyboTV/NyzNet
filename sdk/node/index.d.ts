export {
  CODEC_AUTO,
  CODEC_CRYPTO_BLIND,
  CODEC_GZIP_PREDICT,
  CODEC_PNG_PREDICT,
  CODEC_PREDICT,
  CODEC_RAW,
  CODEC_ZIP_PREDICT,
} from "../../nyznet-wasm/pkg/nyznet_wasm.js";
export type {
  NyzNetPolicyConfig,
  NyzNetPolicyDecision,
  NyzNetWasmClient,
} from "../../nyznet-wasm/pkg/nyznet_wasm.js";

export function loadNyzNet(wasmPath?: string): Promise<import("../../nyznet-wasm/pkg/nyznet_wasm.js").NyzNetWasmClient>;
export function nyzNetMiddleware(
  client: import("../../nyznet-wasm/pkg/nyznet_wasm.js").NyzNetWasmClient,
  policyConfig: import("../../nyznet-wasm/pkg/nyznet_wasm.js").NyzNetPolicyConfig & {
    monetizedLicenseActive?: boolean;
  },
): (req: any, res: any, next: any) => void;
