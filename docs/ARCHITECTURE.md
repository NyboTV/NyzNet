# NyzNet Architecture

NyzNet `1.0.0` is organized into two strictly decoupled layers written in pure Rust (`nyznet-core`), accompanied by the `nyznet-bench` CLI and benchmark harness.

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
- `PKT_START_REQ (1)` / `PKT_START_OK (2)` — Session negotiation and transfer mode (`MODE_NYZNET_PREDICT=1`, `MODE_NYZNET_RAW=2`, `MODE_NYZNET_ZIP_SOLID=3`, `MODE_NYZNET_SOLID=4`)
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
| `6` | `MODE_CONTEXT_MIX` | 32-bit Witten-Neal-Cleary binary arithmetic coder *(kept inactive for future persistent-model research)* |
| `7` | `MODE_SIGNAL_LAG` | Adaptive period/lag predictor (`L = 16..=256`) + Order-1/2 Rice |
| `8` | `MODE_LZ_SPLIT_HUFF` | 16-way lazy LZ + 8-slot repeat-offset cache + varint lengths + 4 independent Canonical Huffman sub-streams (`tokens`, `literals`, `dist_codes`, `dist_extra_bits`) |
| `9` | `MODE_SIGNAL_RESIDUAL_LZ` | Order-2 ZigZag residual -> byte-plane split (`[lo][hi]`) -> `MODE_LZ_SPLIT_HUFF` |

### 2.2 Bit-Exact ZIP/DEFLATE Unwrapper (`zip_unwrap.rs`)

- Parses the ZIP Central Directory (`PK\x05\x06` / `PK\x01\x02`), correctly handling entries with Data Descriptors (`gp_flag & 0x0008`).
- Disassembles DEFLATE streams (Info-ZIP, zlib, WinRAR, 7-Zip) using pure-Rust `preflate-rs 0.7` into:
  - Plaintext uncompressed bytes
  - Compact CABAC reconstruction corrections
- **Mandatory Verification:** Every candidate entry is verified (`verify_compression: true`, max `128 MiB` per entry, correction overhead capped at `50%` of original compressed size) before emitting `REC_PREFLATE`. Any non-matching or non-DEFLATE bytes pass through verbatim via `REC_LITERAL`.
- **Solid Streaming Backend:** In `nyznet-zip` mode, the unwrapped stream is piped directly into a solid `zstd` encoder (`window_log` up to `28` / `256 MiB`) with zero temporary files on disk, and reconstructed bit-exacly on the receiver.

### 2.3 Lossless Media Re-Prediction (`media_probe.rs`)

- **JPEG (`probe_jpeg_lepton`):** Losslessly re-encodes JPEGs via `lepton_jpeg 0.5` (`encode_lepton_verify`) and performs full decode equality check against the original byte buffer.
- **PNG (`probe_png_preflate`):** Extracts concatenated `IDAT` chunks, strips the 2-byte zlib header and 4-byte Adler-32 trailer, unwraps raw DEFLATE via `preflate-rs 0.7`, compresses raw scanlines + CABAC corrections with `zstd`, and verifies exact byte-for-byte PNG reconstruction.

---

## 3. Transport Modes (`nyznet-bench`)

| CLI `--mode` | Wire Mode | Layer 2 Pipeline | Best Suited For |
|---|---|---|---|
| `tcp` | TCP Baseline | None | 1:1 comparison baseline |
| `nyznet` | `MODE_NYZNET_PREDICT (1)` | `SyncedPredictor` (16 MiB ring, Modes `0..9`) | General files, 16-bit waveforms, mixed streams |
| `nyznet-raw` | `MODE_NYZNET_RAW (2)` | None (Layer 1 only) | Encrypted/random data, isolating Layer 1 performance |
| `nyznet-zip` | `MODE_NYZNET_ZIP_SOLID (3)` | `preflate-rs` + solid `zstd` | `.zip` archives with valid Central Directory |
| `nyznet-solid` | `MODE_NYZNET_SOLID (4)` | Solid `zstd` sliding window | Uncompressed text, JSON, logs, binary deltas |

---

## 4. End-to-End Integrity Handling

- Trailing zero-padding in the final UDP shard of a stream is handled cleanly:
  - `FrameStreamDecoder` treats `wire_len == 0` as end-of-stream padding.
  - `zstd::stream::read::Decoder` uses `.single_frame()` so trailing zeros never trigger frame-descriptor errors.
- Client receive loop pushes shards into an unbounded `mpsc::channel()` so heavy `preflate-rs` reconstruction never blocks `PKT_SACK` generation.
- Every transfer compares the full reconstructed `SHA-256` digest against the server's digest (`sha256_ok=true`).
