export const CODEC_RAW: 0;
export const CODEC_PREDICT: 1;
export const CODEC_ZIP_PREDICT: 2;
export const CODEC_PNG_PREDICT: 3;
export const CODEC_CRYPTO_BLIND: 4;
export const CODEC_GZIP_PREDICT: 5;
export const CODEC_AUTO: 255;

export interface NyzNetPolicyConfig {
  policy: "extension" | "custom_client" | "both";
  allowed_app_ids?: string[];
  hmac_secret?: string;
  require_monetized_license?: boolean;
}

export type NyzNetPolicyDecision =
  | { decision: "allow"; client_id: string; is_official_extension: boolean }
  | { decision: "fallback_standard"; reason: string };

export interface NyzNetWasmClient {
  version(): string;
  detectCodec(data: Uint8Array | ArrayBuffer): number;
  packBuffer(data: Uint8Array | ArrayBuffer, codec?: number): Uint8Array;
  unpackBuffer(wire: Uint8Array | ArrayBuffer): Uint8Array;
  packStream(data: Uint8Array | ArrayBuffer, chunkSize?: number, codec?: number): Uint8Array;
  unpackStream(wire: Uint8Array | ArrayBuffer): Uint8Array;
  evaluatePolicy(
    config: NyzNetPolicyConfig,
    clientHeader: string | null | undefined,
    authHeader: string | null | undefined,
    path: string,
    monetizedActive?: boolean,
  ): NyzNetPolicyDecision;
}

export function createNyzNetWasm(
  wasmSource: string | URL | ArrayBuffer | ArrayBufferView | WebAssembly.Module,
): Promise<NyzNetWasmClient>;
