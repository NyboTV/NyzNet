# NyzNet Architecture

NyzNet `1.0.0` is organized into two strictly decoupled layers written in pure Rust (`nyznet-core`), accompanied by the `nyznet-bench` CLI, server, client, HTTP range downloader, and benchmark harness.

---

## 1. Layer 1 — Loss-Tolerant UDP Transport

### 1.1 Wire Framing (`protocol.rs`)

All packets remain strictly below the `1,280 B` WireGuard/Tailscale MTU to prevent IP fragmentation.

| Header Type | Size | Purpose |
|---|---:|---|
| Control `Header` | `24 B` | `MAGIC = "NYZN"`, `pkt_type`, `flags`, `shard_idx`, `parity_cnt`, `gen_id`, `session_id`, 48-bit `ts_us`, `payload_len` |
| Compact `ShardHeader` | `14 B` | `0xA0 \| pkt_type`, `k_in_gen`, `shard_idx`, `parity_cnt`, `session_tag` (`u16`), `gen_id` (`u32`), `ts_us_low` (`u32`) |

- **Shard Payload (`SHARD_PAYLOAD`):** `1,184 B`
- **Data/Parity UDP Packet Size:** `14 + 1,184 = 1,198 B` (`1.17%` header overhead)
- **Max Control Packet (`MAX_UDP_PACKET`):** `24 + 1,184 = 1,208 B`
- **Generation Size (`GEN_K`):** `16` data shards per generation
- **Max Adaptive Parity (`MAX_PARITY`):** `4` parity shards per generation
- **Socket Buffers (`SOCKET_BUF_BYTES`):** `4 MiB` send/receive buffers configured via `socket2`

#### Packet Types
- `PKT_START_REQ (1)` / `PKT_START_OK (2)` — Session negotiation and resolved transfer mode echoed in `flags`
- `PKT_DATA_SHARD (3)` / `PKT_PARITY_SHARD (4)` — Systematic data and Cauchy RS parity shards
- `PKT_SACK (5)` — Selective acknowledgments for targeted retransmission
- `PKT_DONE (6)` / `PKT_DONE_ACK (7)` — Clean end-of-stream completion handshake
- `PKT_ERR (8)` — Error signaling

### 1.2 Micro-Scheduler (`scheduler.rs`)

`MicroScheduler` paces UDP generations smoothly without triggering TCP-style throughput collapse on isolated packet drops or reordering:

- **Congestion Window (`cwnd_gens`):** `MIN_CWND_GENS = 16`, `INITIAL_CWND_GENS = 96` (`~1.8 MiB` in flight), `MAX_CWND_GENS = 320` (`~6.0 MiB` in flight, saturates `1+ Gbit/s` at `30 ms` RTT).
- **RTT & Gradient Tracking:** Tracks `min_rtt_us`, `smoothed_rtt_us`, and `rtt_gradient_us`.
- **Delivery-Rate Estimator:** Rolling `delivery_bps` estimate drives `shard_pacing_us()` (clamped `0..=5,000 µs`).
- **Periodicity Detector:** Collapses burst drops within `40 ms` into a single disturbance event; detects periodic interference when the last 3 inter-loss gaps (`150 ms..=3 s`) stay within `±20%` of their mean.
- **Adaptive Parity:** Emits `0` parity shards on clean links (`loss_ema < 0.005`) and scales up to `4` parity shards per `16` data shards under elevated loss.

### 1.3 Forward Error Correction (`fec.rs`)

- Pure-Rust systematic Cauchy Reed-Solomon encoder and decoder over `GF(2^8)` (irreducible polynomial `0x11D`).
- Precomputed `exp`, `log`, and `256 × 256` multiplication tables initialized once via `OnceLock`.
- Matrix coefficients computed as `gf_inv((MAX_DATA_SHARDS + r) ^ c)`.
- Gaussian-Jordan inversion recovers any combination of missing data shards up to the number of received parity shards (`<= 4` per generation).

---

## 2. Layer 2 — Predictive Data Layer & Format Unwrappers

### 2.1 Synchronized State Predictor (`predictor.rs`)

Sender and receiver maintain identical **deterministic pure-integer** state so x86_64 Windows and Linux endpoints remain bit-exact without floating-point divergence.

- **Frame Size (`FRAME_SIZE`):** `65,536 B` (`64 KiB`)
- **Rolling History (`RING_SLOTS`):** `256` slots (`16 MiB` rolling context)
- **XOR Delta Anchors:** `8` fixed offsets (`64, 8192, 16384, 24576, 32768, 40960, 49152, 57344`)
- **Fast Auto-Bypass:** Samples the first `2,048 B` of a frame to immediately bypass high-entropy / encrypted data via `MODE_RAW`.

| Mode ID | Name | Technique |
|---:|---|---|
| `0` | `MODE_RAW` | Unmodified passthrough for incompressible or encrypted frames |
| `1` | `MODE_EXACT_REF` | 6-byte reference to an identical `64 KiB` frame inside the `16 MiB` ring |
| `2` | `MODE_DELTA_RESIDUAL` | 8-anchor XOR delta against ring slot + LZ77 residual coding |
| `3` | `MODE_SELF_LZ` | 8,192-entry 4-way lazy LZ77 + zero-run opcodes |
| `4` | `MODE_SIGNAL_PREDICT` | Order-1/2 linear predictor + ZigZag + optimal Rice coding (`k = 0..=10`, `SIG_ESC_Q = 10`) |
| `5` | `MODE_LZ_HUFF` | LZ77 + length-limited (`<= 15`-bit) Canonical Huffman |
| `6` | `MODE_CONTEXT_MIX` | 32-bit Witten-Neal-Cleary binary arithmetic coder *(kept inactive in favor of faster `MODE_LZ_SPLIT_HUFF`)* |
| `7` | `MODE_SIGNAL_LAG` | Adaptive period/lag predictor (`L = 16..=256`) + Order-1/2 Rice |
| `8` | `MODE_LZ_SPLIT_HUFF` | 16-way lazy LZ + 8-slot repeat-offset cache + varint lengths + 4 independent Canonical Huffman sub-streams (`tokens`, `literals`, `dist_codes`, `dist_extra_bits`) |
| `9` | `MODE_SIGNAL_RESIDUAL_LZ` | Order-2 ZigZag residual -> byte-plane split (`[lo][hi]`) -> `MODE_LZ_SPLIT_HUFF` |

### 2.2 Bit-Exact ZIP/DEFLATE Unwrapper (`zip_unwrap.rs`)

- Parses the ZIP Central Directory (`PK\x05\x06` / `PK\x01\x02`), correctly handling entries with Data Descriptors (`gp_flag & 0x0008`).
- Disassembles DEFLATE streams (Info-ZIP, zlib, WinRAR, 7-Zip) using pure-Rust `preflate-rs 0.7` into plaintext + compact CABAC reconstruction corrections.
- Verifies every candidate entry (`verify_compression: true`, max `128 MiB`, correction cap `50%`) before emitting `REC_PREFLATE`.
- Pipes directly into a solid `zstd` encoder (`window_log = 28` / `256 MiB`) with zero temporary files on disk.

### 2.3 Lossless Media Streaming (`media_probe.rs`)

- **JPEG (`probe_jpeg_lepton` / `decode_jpeg_lepton`):** Losslessly re-encodes JPEGs via `lepton_jpeg 0.5` (`encode_lepton_verify`) and frames `[u32 LE lep_len][lepton_bytes]` (with `0u32` raw fallback if expansion occurs).
- **PNG (`encode_png_wire` / `decode_png_wire`):** Preserves every non-`IDAT` byte and original CRC verbatim using the `NPNG` wire format (`orig_len`, `idat_spans`, `non_idat_bytes`, `zlib_hdr`, `adler_trl`, `preflate-rs` corrections, and unwrapped raw scanlines), compressed with `zstd L12`.

### 2.4 Dynamic Nyzro SDK Bridge (`nyzro_bridge.rs`)

- Runtime FFI loader via `libloading` (`nyzro_sdk.dll` / `libnyzro_sdk.so` / `libnyzro_sdk.dylib`).
- Search order: `NYZRO_SDK_PATH`, executable directory, monorepo sibling `target/release/`, OS library path.
- Streams `4 MiB` chunks framed as `[u32 LE comp_len][comp_bytes]` terminated by `0u32`.

### 2.5 Client-Side HTTP/1.1 Range Downloader (`http_pull.rs`)

- Probes origin with `HEAD` for `Content-Length` and `Accept-Ranges: bytes`.
- Spawns worker threads pulling `(start, end)` byte ranges from a synchronized work-stealing queue (`Mutex<VecDeque>`), retrying transient chunk failures up to 2 times, writing directly to exact file offsets.
- Falls back cleanly to single-connection `GET` when ranges are unsupported, and verifies full `SHA-256`.

### 2.6 Offline Commercial Licensing (`license.rs`)

- Verifies `NYZLIC-1.<payload_b64url>.<sig_b64url>` tokens strictly offline against embedded Ed25519 public keys (`PRODUCTION_PUBLIC_KEY` and `BACKUP_PUBLIC_KEY`, identical to Nyzro).
- Checks `REVOKED_LICENSE_IDS`, `expires_at` (UTC date), and `updates_until` (against compile-time `NYZNET_BUILD_DATE`).
- Exposes JSON status via `nyznet-bench license [--key <token>]` (or `NYZNET_LICENSE_KEY`).

---

## 3. Transport Modes (`nyznet-bench`)

| CLI `--mode` | Wire Mode | Layer 2 Pipeline | Auto-Router Trigger |
|---|---|---|---|
| `auto` | `0` *(resolved)* | Negotiates optimal concrete mode + TCP fallback | Default |
| `tcp` | TCP Baseline | None | Explicit or fallback |
| `nyznet` | `1` | `SyncedPredictor` (16 MiB ring, Modes `0..9`) | Smooth 16-bit waveforms |
| `nyznet-raw` | `2` | None (Layer 1 only) | High entropy on unthrottled links |
| `nyznet-zip` | `3` | `preflate-rs` + solid `zstd` (`L12`, `wlog=28`) | Valid ZIP (magic + EOCD) |
| `nyznet-solid` | `4` | Solid `zstd` (`L9`, `wlog=26`) | General compressible data |
| `nyznet-jpeg` | `5` | `lepton_jpeg` lossless stream | JPEG (`<= 64 MiB`) |
| `nyznet-png` | `6` | `NPNG` + `preflate-rs` + solid `zstd` (`L12`) | PNG (`<= 64 MiB`) |
| `nyznet-nyzro` | `7` | Dynamic `nyzro_sdk` `4 MiB` chunk stream | Explicit |
- **Mode `nyznet-nyzro` / `7`:** Dynamic `nyzro_sdk` `4 MiB` chunk stream.
- **Auto-only `tcp-bypass` / `8`:** Hybrid 1:1 TCP passthrough on high-entropy rate-capped links.

---

## 4. Website, Browser & Agent Ecosystem (`NZP1` / `NZS1` / `CryptoBlind`)

### 4.1 Canonical `NZP1` & Streaming `NZS1` Envelopes (`envelope.rs`)
- **`NZP1` (48-byte header):** `b"NZP1"`, `codec` (`0=RAW`, `1=PREDICT`, `2=ZIP_PREDICT`, `3=PNG_PREDICT`, `4=CRYPTO_BLIND`), `orig_len`, full `SHA-256`, and payload. Identical across Native and WebAssembly.
- **`NZS1` (streaming multi-chunk):** `b"NZS1"` + `chunk_size` (`u32 LE`, default `4 MiB`) + sequence of `[u32 LE wire_len][NZP1 frame]` terminated by `0u32`. Constant `O(chunk_size)` RAM for multi-GB files.
- **Key-Blind `CryptoBlind` (`crypto_blind.rs`, `NCB1` Modes `1..=7`):** 100% pure Safe Rust (no `zstd`, no `unsafe`, WASM-safe). Automatically evaluated under `CODEC_AUTO` when `sample_entropy >= 5.5 bit/byte` (0 ms cost on plain text) using a two-family pre-scorer (periodic `1/2/5` vs. structural `3/4` choosing the smallest fundamental keystream period) plus sparse Modes `6`/`7`. All `preflate-rs` calls in `zip_unwrap.rs` and `media_probe.rs` are wrapped in `std::panic::catch_unwind`.

### 4.2 Reverse Proxy Sidecar (`nyznet-edge`) & Background Agent (`nyznet-agent`)
- **`nyznet-edge`:** Shared `ureq::Agent` keep-alive pool, bounded ETag/SHA-256 LRU packed-response cache (`--cache-mb 64`, `X-NyzNet-Cache: HIT|MISS`), full `HEAD` + `Range`/`206 Partial Content` forwarding, transparent streaming passthrough above `--max-pack-mb` (zero `413` errors), `--cors-origin`, `--min-pack-bytes`, and `/_nyznet/status` telemetry.
- **`nyznet-agent`:** Zero-GUI user-space proxy serving `proxy.pac` (`PROXY 127.0.0.1:19402; DIRECT`, optional `--bypass-hosts`) for instant crash-safe fail-open. Includes optional non-forced Multi-Chunk HTTP Range work-stealing with per-worker keep-alive (`http_pull_bytes`), `NZP1` + `NZS1` decoding, live `POST /config`, `--self-test`, and `udp_upgrade_hints_seen`.
- **`browser-extension/` (MV3):** Chrome/Edge/Brave Offscreen Blob document (`offscreen.html`/`offscreen.js`) + native Firefox `URL.createObjectURL` for large downloads, optional non-forced Multi-Channel toggle, dynamic `declarativeNetRequest` header rules for known NyzNet origins, and Reset Stats control.
