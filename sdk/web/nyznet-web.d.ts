export interface NyzNetWebOptions {
  wasmSource?: string | URL | ArrayBuffer | ArrayBufferView | WebAssembly.Module;
  clientId?: string;
  authHeader?: string;
  multiChunk?: boolean;
  multiChunkConns?: number;
  multiChunkMinBytes?: number;
  chunkBytes?: number;
}

export interface NyzNetWebProgress {
  loaded: number;
  total: number;
  mode: string;
}

export interface NyzNetWebResult {
  bytes: Uint8Array;
  wireBytes: number;
  origBytes: number;
  ratio: number;
  mode: "nzp1" | "nzs1" | "multi-channel" | "standard";
  connectionsUsed: number;
  codec: string;
  contentType: string;
}

export interface NyzNetWebClient {
  version(): string;
  fetchDecoded(
    url: string,
    opts?: { signal?: AbortSignal; onProgress?: (p: NyzNetWebProgress) => void },
  ): Promise<NyzNetWebResult>;
  downloadFile(
    url: string,
    filename?: string,
    opts?: { signal?: AbortSignal; onProgress?: (p: NyzNetWebProgress) => void },
  ): Promise<NyzNetWebResult>;
}

export function createNyzNetWeb(opts?: NyzNetWebOptions): Promise<NyzNetWebClient>;
