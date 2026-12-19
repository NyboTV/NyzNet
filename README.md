# NyzNet

**Two-layer high-throughput predictive transport protocol in pure Rust.**

> **Version:** `1.0.0` · **License:** Proprietary EULA ([`LICENSE.md`](LICENSE.md)) — free personal use & 30-day business evaluation · **Copyright (c) 2026 NYEO Digital**

NyzNet combines a **loss-tolerant, microsecond-paced UDP transport layer** with a **deterministic predictive & format-aware data layer** so that significantly more original data crosses the same physical link — **100% bit-exact (`SHA-256` verified)**.

---

## Headline Verified Results

All transfers were verified end-to-end with full `SHA-256` equality (`sha256_ok=true`) over a real direct Tailscale link between Linux (`VM 201`) and Windows (`x86_64`).

### 1. Hard `10.0 Mbit/s` Wire Cap (Identical Wire Budget vs. TCP)

| Dataset | Size | TCP Time | NyzNet Mode | NyzNet Time | Wire Sent | Effective Rate | Savings | Speedup vs. TCP |
|---|---:|---:|---|---:|---:|---:|---:|---:|
| `01_uncompressed_text_100m.bin` | `100 MiB` | `~83.91 s` | `nyznet-solid` (`zstd L9`, `64 MiB`) | **`5.43 s`** | `6.62 MB` | **`154.56 Mbit/s`** | **`15.85x`** | **`15.45x`** |
| `04_delta_binary_100m.bin` | `100 MiB` | `~83.91 s` | `nyznet-solid` | **`20.21 s`** | `24.54 MB` | **`41.51 Mbit/s`** | **`4.27x`** | **`4.15x`** |
| `05_raw_signal_100m.bin` (16-bit) | `100 MiB` | `~83.91 s` | `nyznet` (`MODE_SIGNAL_RESIDUAL_LZ`) | **`27.86 s`** | `33.26 MB` | **`30.11 Mbit/s`** | **`3.15x`** | **`3.01x`** |
| `Skylan.zip` (real 13,814-file ZIP) | `247.14 MiB` | `208.81 s` | `nyznet-zip` (`preflate-rs` + `zstd L12`) | **`157.07 s`** | `180.72 MiB` | **`13.20 Mbit/s`** | **`1.37x` (`-26.9%`)** | **`1.33x` (`-51.74 s`)** |
| `02_compressed_real_100m.zip` *(truncated)* | `100 MiB` | **`83.91 s`** | `nyznet` (auto-bypass) | `86.27 s` | `100 MiB` + UDP | `9.72 Mbit/s` | `1.00x` | `0.97x` (`+2.8%`) |

### 2. Unthrottled Real Line (~0.29% Live Packet Loss)

On a real internet link with ~0.29% loss and packet reordering, standard TCP Cubic collapses to `8.3–14.3 Mbit/s`. NyzNet Layer 1 maintains full line rate:

| Workload | Size | Standard TCP | NyzNet | Speedup |
|---|---:|---:|---:|---:|
| `01_uncompressed_text_100m.bin` | `100 MiB` | — | **`1.62 s` (`516.85 Mbit/s`)** | — |
| `04_delta_binary_100m.bin` | `100 MiB` | — | **`1.33 s` (`631.20 Mbit/s` eff / `149.77` wire)** | — |
| `05_raw_signal_100m.bin` | `100 MiB` | — | **`2.26 s` (`371.04 Mbit/s` eff / `149.90` wire)** | — |
| `Skylan.zip` (real ZIP) | `247.14 MiB` | `145.43 s` (`14.26 Mbit/s`) | **`16.71 s` (`124.07 Mbit/s`)** | **`8.7x`** |
| `encrypted_random` (incompressible) | `128 MiB` | `129.79 s` (`8.27 Mbit/s`) | **`9.60 s` (`111.87 Mbit/s`)** | **`13.5x`** |
| `telemetry_structured_2gb.bin` | `2.0 GiB` | — | **`75.18 s` (`228.51 Mbit/s`, `3.87x`)** | — |
| `update_delta_2gb.bin` | `2.0 GiB` | — | **`41.40 s` (`414.99 Mbit/s`, `4.91x`)** | — |
| `encrypted_random_2gb.bin` | `2.0 GiB` | — | **`161.73 s` (`106.22 Mbit/s`, `1.00x`)** | — |

### 3. Bit-Exact Lossless Media Re-Prediction (`probe-media`)

| File | Method | Original | Re-Predicted | Savings | Ratio | Time | `SHA-256` |
|---|---|---:|---:|---:|---:|---:|:---:|
| `vwakeup.jpg` | `lepton_jpeg 0.5` | `3.75 MB` | **`3.14 MB`** | **`-16.29%`** | **`1.195x`** | `0.20 s` | `PASS` |
| `spearfishing6.jpg` | `lepton_jpeg 0.5` | `2.36 MB` | **`2.01 MB`** | **`-14.80%`** | **`1.174x`** | `0.10 s` | `PASS` |
| `deck_face.png` | `preflate-rs` + `zstd L12` | `14.75 MB` | **`13.13 MB`** | **`-10.97%`** | **`1.123x`** | `2.84 s` | `PASS` |

Full methodology, version progression, and reproduction instructions are in [`docs/BENCHMARKS.md`](docs/BENCHMARKS.md).

---

## How It Works

```mermaid
flowchart LR
    Src["Source File / Stream"] --> L2["Layer 2: Data Prediction & Unwrapping"]
    subgraph L2Box["Layer 2 (Bit-Exact, Deterministic)"]
        P1["SyncedPredictor (16 MiB Ring, Modes 0..9)"]
        P2["preflate-rs (ZIP / PNG DEFLATE Unwrap)"]
        P3["lepton_jpeg (Lossless JPEG Re-Prediction)"]
        P4["Solid zstd Backend (64-256 MiB Window)"]
        P5["MODE_RAW Auto-Bypass (2 KiB Entropy Check)"]
    end
    L2 --> L1["Layer 1: UDP Transport Engine"]
    subgraph L1Box["Layer 1 (MTU-Safe UDP, <= 1208 B)"]
        T1["14 B ShardHeader + 1184 B Payload"]
        T2["MicroScheduler (us Pacing, RTT Gradient, cwnd 16..320)"]
        T3["Cauchy RS FEC over GF(2^8) (K=16, P=0..4)"]
        T4["SACK Selective Retransmission"]
    end
    L1 --> Net["Physical Network Link"]
    Net --> Dec["Receiver Decode + SHA-256 Verify"]
```

- **Layer 1 (Transport):** Avoids TCP's aggressive multiplicative backoff on minor packet loss/reordering. Sends MTU-safe UDP shards (`14 B` header + `1,184 B` payload = `1,198 B`, fits inside `1,280 B` WireGuard/Tailscale MTU) paced in microseconds by `MicroScheduler`, emitting adaptive `GF(2^8)` Cauchy Reed-Solomon parity shards (`0` parity on clean links, up to `4` per `16` data shards under disturbance) plus `PKT_SACK` recovery.
- **Layer 2 (Data):** Eliminates redundant bytes **before** they hit the wire while keeping bit-exact reconstruction guaranteed. Supports a deterministic 16 MiB rolling state predictor (pure integer math so Windows and Linux remain 100% synchronized), solid sliding-window `zstd`, and lossless disassembly of existing ZIP/PNG (`preflate-rs`) and JPEG (`lepton_jpeg`) files.

Deep technical details are documented in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

---

## Honest Limitations

- **AES-256, ChaCha20, and TLS Ciphertext:** Properly encrypted data is computationally indistinguishable from uniform random noise. No lossless software codec can compress it below `1.00x`. On high-entropy streams, Layer 2 detects high entropy in the first `2 KiB` and cleanly switches to `MODE_RAW` (`1.00x`) — while Layer 1 still prevents TCP Cubic collapse on lossy links (up to `13.5x` faster in live unthrottled tests).
- **Truncated / Headerless Archives:** `zip_unwrap` requires a valid ZIP Central Directory (`PK\x05\x06` / `PK\x01\x02`). A truncated prefix without a Central Directory falls back cleanly to standard transport (`+2.8%` UDP framing overhead at a clean `10 Mbit/s` cap).
- **Both Endpoints Required:** Layer 1 and Layer 2 operate between NyzNet-compatible sender and receiver endpoints.

---

## Quickstart

### Build (Requires Rust 1.75+)

```sh
cargo build --release
cargo test --release
```

### Start Server

```sh
./target/release/nyznet-bench server --bind 0.0.0.0:19400 --data-dir /path/to/files
```

Optional hard wire-rate cap (includes headers, parity, and retransmits):

```sh
./target/release/nyznet-bench server --bind 0.0.0.0:19400 --data-dir /path/to/files --max-mbps 10
```

### Run Client Transfer

```sh
# TCP baseline
./target/release/nyznet-bench client --server 127.0.0.1:19400 --file sample.bin --mode tcp

# NyzNet Layer 2 synchronized predictor + Layer 1 transport
./target/release/nyznet-bench client --server 127.0.0.1:19400 --file sample.bin --mode nyznet

# NyzNet solid sliding-window backend (text, JSON, logs, deltas)
./target/release/nyznet-bench client --server 127.0.0.1:19400 --file sample.bin --mode nyznet-solid

# NyzNet bit-exact ZIP/DEFLATE unwrapper + solid backend
./target/release/nyznet-bench client --server 127.0.0.1:19400 --file archive.zip --mode nyznet-zip

# NyzNet Layer 1 only (raw bypass) with simulated 2.5% extra loss (250 bps)
./target/release/nyznet-bench client --server 127.0.0.1:19400 --file sample.bin --mode nyznet-raw --sim-loss-bps 250
```

### Generate Test Suites & Probe Media

```sh
./target/release/nyznet-bench gen-suite --dir ./suite --size-mb 100 --zip-source /path/to/archive.zip
./target/release/nyznet-bench probe-zip --file /path/to/archive.zip --zstd-level 12 --window-log 28 --verify 1
./target/release/nyznet-bench probe-media --file /path/to/image.jpg
./target/release/nyznet-bench --version
```

---

## Documentation & Legal

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — Layer 1 wire protocol, `MicroScheduler`, Cauchy RS FEC, Layer 2 prediction modes, and format unwrappers
- [`docs/BENCHMARKS.md`](docs/BENCHMARKS.md) — Complete verified benchmark tables, environment specs, and reproduction steps
- [`CHANGELOG.md`](CHANGELOG.md) — Release history
- [`LICENSE.md`](LICENSE.md) — End-User License Agreement (NYEO Digital)
- [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) — Permissive third-party dependency inventory (zero copyleft)

---

## Roadmap

Planned next milestones (not yet integrated into `1.0.0`):

1. **Unified `--mode auto` Format Router:** Automatic detection and dispatch for `.zip`, `.jpg`, `.png`, raw signal, solid, and incompressible payloads.
2. **Hybrid 1:1 TCP Passthrough Bypass:** Automatically fall back to raw TCP on clean rate-capped links when payload entropy makes UDP framing disadvantageous.
3. **Client-Side Multi-Connection HTTP-Range Downloader:** Work-stealing parallel range requests for compatibility with standard HTTP/HTTPS origin servers.
4. **Nyzro SDK Live-Stream Integration:** Direct Layer 2 streaming bridge without intermediate unpacking.

---

**Contact & Commercial Licensing:** `info@nyeo.eu` · **NYEO Digital — Inh. Nico Eichhorn**, Papenburg, Germany
