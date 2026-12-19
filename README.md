# NyzNet

**Two-layer high-throughput predictive transport protocol in pure Rust.**

> **Version:** `1.0.0` · **License:** Proprietary EULA ([`LICENSE.md`](LICENSE.md)) + Commercial SDK/Server License ([`LICENSE_SDK_COMMERCIAL.md`](LICENSE_SDK_COMMERCIAL.md)) · **Copyright (c) 2026 NYEO Digital**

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
| `02_compressed_real_100m.zip` *(truncated)* | `100 MiB` | **`83.91 s`** | `auto` -> `tcp-bypass` | **`83.91 s`** | `100 MiB` | `10.00 Mbit/s` | `1.00x` | **`1.00x` (zero penalty)** |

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

### 3. Bit-Exact Lossless Media Re-Prediction (`nyznet-jpeg`, `nyznet-png`, `probe-media`)

| File | Method | Original | Re-Predicted | Savings | Ratio | Time | `SHA-256` |
|---|---|---:|---:|---:|---:|---:|:---:|
| `vwakeup.jpg` | `lepton_jpeg 0.5` | `3.75 MB` | **`3.14 MB`** | **`-16.29%`** | **`1.195x`** | `0.20 s` | `PASS` |
| `spearfishing6.jpg` | `lepton_jpeg 0.5` | `2.36 MB` | **`2.01 MB`** | **`-14.80%`** | **`1.174x`** | `0.10 s` | `PASS` |
| `deck_face.png` | `preflate-rs` + `zstd L12` | `14.75 MB` | **`13.13 MB`** | **`-10.97%`** | **`1.123x`** | `2.84 s` | `PASS` |

Full methodology and reproduction commands are in [`docs/BENCHMARKS.md`](docs/BENCHMARKS.md).

---

## Key Features Included in `1.0.0`

- **Layer 1 — Loss-Tolerant UDP Transport:** `14 B` compact `ShardHeader`, `1,184 B` MTU-safe payload (`1,198 B < 1,280 B` WireGuard/Tailscale MTU), microsecond pacing via `MicroScheduler`, adaptive `GF(2^8)` Cauchy Reed-Solomon FEC (`K=16, P=0..4`), periodic disturbance detection, `PKT_SACK` selective recovery, and `4 MiB` socket buffers.
- **Layer 2 — Predictive & Format-Aware Data Layer:** Deterministic pure-integer `SyncedPredictor` (`16 MiB` rolling context, Modes `0..9`), solid `zstd` sliding window (`64–256 MiB`), bit-exact ZIP/DEFLATE unwrapper (`preflate-rs`), lossless JPEG (`lepton_jpeg`) and PNG (`NPNG` wire + `preflate-rs` + `zstd`) streaming transports.
- **Unified `--mode auto` Router:** Automatically detects valid `.zip`, `.jpg`, `.png`, smooth 16-bit waveforms, compressible data (`nyznet-solid`), and incompressible data.
- **Hybrid 1:1 TCP Passthrough Bypass & Fallback:** On clean rate-capped links with incompressible data, `auto` seamlessly switches to raw TCP (`MODE_NYZNET_TCP_BYPASS`); if UDP is blocked by a firewall/NAT, `auto` falls back to TCP automatically.
- **Multi-Connection HTTP/1.1 Range Downloader (`http-pull`):** Client-side work-stealing range downloader compatible with any standard HTTP/1.1 origin supporting `Accept-Ranges: bytes`, with automatic single-connection fallback and end-to-end `SHA-256` verification.
- **Dynamic Nyzro SDK Live-Stream Bridge (`nyznet-nyzro`):** Runtime-loaded FFI bridge (`nyzro_sdk.dll` / `libnyzro_sdk.so` / `libnyzro_sdk.dylib`) streaming `4 MiB` chunks directly through Nyzro with zero intermediate unpacking.
- **100% Offline Ed25519 Commercial Licensing (`NYZLIC-1`):** Zero license server calls, zero telemetry, zero online DRM — identical cryptographic vault and licensing model as Nyzro.

---

## How It Works

```mermaid
flowchart LR
    Src["Source File / Stream"] --> Auto["--mode auto Router"]
    Auto -->|".zip (valid CD)"| Zip["preflate-rs + zstd L12"]
    Auto -->|".jpg"| Jpg["lepton_jpeg (lossless)"]
    Auto -->|".png"| Png["NPNG + preflate-rs + zstd"]
    Auto -->|"16-bit waveform"| Pred["SyncedPredictor (16 MiB Ring)"]
    Auto -->|"text / logs / delta"| Solid["Solid zstd (64 MiB)"]
    Auto -->|"high entropy + capped"| Tcp["Hybrid 1:1 TCP Bypass"]
    Auto -->|"Nyzro SDK stream"| Nyzro["nyzro_bridge (4 MiB FFI)"]
    Zip & Jpg & Png & Pred & Solid & Nyzro --> L1["Layer 1: UDP (14B Hdr, us Pacing, Cauchy RS FEC, SACK)"]
    L1 --> Net["Physical Network Link"]
    Tcp --> Net
    Net --> Dec["Receiver Decode + SHA-256 Verify"]
```

Deep technical details are documented in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

---

## Honest Limitations

- **AES-256, ChaCha20, and TLS Ciphertext:** Properly encrypted data is computationally indistinguishable from uniform random noise. No lossless software codec can compress it below `1.00x`. In `--mode auto`, high-entropy streams cleanly switch to `tcp-bypass` on clean rate-capped links (zero overhead vs. TCP) or `nyznet-raw` on unthrottled/lossy links (up to `13.5x` faster than TCP Cubic).
- **Truncated / Headerless Archives:** `zip_unwrap` requires a valid ZIP Central Directory (`PK\x05\x06` / `PK\x01\x02`). Truncated prefixes are routed cleanly without errors.
- **HTTP Range Pull (`http-pull`):** Supports `http://` origins (for `https://`, terminate TLS via local proxy or use direct NyzNet endpoints).

---

## Quickstart

### Build (Requires Rust 1.75+)

```sh
cargo build --release
cargo test --release
```

### Start Server

```sh
./nyznet-bench server --bind 0.0.0.0:19400 --data-dir /path/to/files
```

Optional hard wire-rate cap (includes headers, parity, and retransmits):

```sh
./nyznet-bench server --bind 0.0.0.0:19400 --data-dir /path/to/files --max-mbps 10
```

### Client Transfers

```sh
# Automatic format routing + hybrid TCP bypass & fallback (default)
./nyznet-bench client --server 127.0.0.1:19400 --file sample.bin --mode auto

# Explicit modes
./nyznet-bench client --server 127.0.0.1:19400 --file sample.bin --mode tcp
./nyznet-bench client --server 127.0.0.1:19400 --file sample.bin --mode nyznet
./nyznet-bench client --server 127.0.0.1:19400 --file sample.bin --mode nyznet-solid
./nyznet-bench client --server 127.0.0.1:19400 --file archive.zip --mode nyznet-zip
./nyznet-bench client --server 127.0.0.1:19400 --file photo.jpg --mode nyznet-jpeg
./nyznet-bench client --server 127.0.0.1:19400 --file image.png --mode nyznet-png
./nyznet-bench client --server 127.0.0.1:19400 --file asset.bin --mode nyznet-nyzro
./nyznet-bench client --server 127.0.0.1:19400 --file data.bin --mode nyznet-raw --sim-loss-bps 250
```

### Multi-Connection HTTP Range Downloader

```sh
./nyznet-bench http-pull --url http://example.com/large.bin --out ./large.bin --connections 8 --chunk-kb 1024
```

### Check Offline License Status

```sh
./nyznet-bench license
./nyznet-bench license --key NYZLIC-1.<payload>.<signature>
```

### Test Suites & Media Probes

```sh
./nyznet-bench gen-suite --dir ./suite --size-mb 100 --zip-source /path/to/archive.zip
./nyznet-bench probe-zip --file /path/to/archive.zip --zstd-level 12 --window-log 28 --verify 1
./nyznet-bench probe-media --file /path/to/image.jpg
./nyznet-bench --version
```

---

## Commercial Licensing & Pricing

Full terms: [`LICENSE.md`](LICENSE.md) & [`LICENSE_SDK_COMMERCIAL.md`](LICENSE_SDK_COMMERCIAL.md).

| Tier | Price | Eligibility / Scope |
|---|---|---|
| **Personal / Non-Commercial** | **€0** *(free forever)* | Unmodified binaries for personal non-commercial use (no key, no nag screens) |
| **Community / Hobby** | **€0** *(free to ship)* | Teams/individuals strictly `< €50,000` LTM gross revenue & funding (`"Powered by NyzNet"` credit) |
| **30-Day Evaluation** | **€0** *(30 days)* | Internal commercial evaluation & benchmarking (no key required) |
| **Indie** | **€390** one-time *(or €39/mo × 12)* | `< 5` people, `< €250,000` LTM · 0% royalties · 12 mo updates |
| **Small Studio** | **€1,490** one-time *(or €149/mo × 12)* | `≤ 15` people, `< €1,000,000` LTM · 0% royalties · 12 mo updates |
| **Studio / AA** | **€4,900** one-time *(or €490/mo × 12)* | Up to `€10M` studio / `€5M` product LTM · 0% royalties · 12 mo updates |
| **Publisher / Studio-Flat** | **€15,000 / year** | Unlimited products shipped during active subscription |
| **Enterprise / Server / Cloud** | **from €15,000 / year** | Data-center relays, patch servers, AAA (`> €5M` LTM), custom SLA & NDA |

- **100% Offline Verification:** `NYZLIC-1` Ed25519 keys — zero online DRM or phone-home servers.
- **Fair Breakout-Hit Protection:** 100% credit of prior license fees on upgrades + 15% self-report discount.
- **Optional Zero-Upfront Revenue Share:** `€0` upfront / `0.5%` above `€50,000` capped at `2×` tier fee (on request).
- **Optional Maintenance:** `20%/year` after month 12 to receive newer builds (already-shipped builds run forever).

**Contact & Purchasing:** `info@nyeo.eu` · **Discord:** `https://discord.gg/cNv8P6ecm2` · **NYEO Digital — Inh. Nico Eichhorn**, Papenburg, Germany

---

## Documentation & Legal

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — Layer 1 wire protocol, `MicroScheduler`, Cauchy RS FEC, Layer 2 prediction modes, unwrappers, `http_pull`, `nyzro_bridge`, and `license`
- [`docs/BENCHMARKS.md`](docs/BENCHMARKS.md) — Complete verified benchmark tables, environment specs, and reproduction steps
- [`CHANGELOG.md`](CHANGELOG.md) — Release notes
- [`LICENSE.md`](LICENSE.md) — End-User License Agreement (NYEO Digital)
- [`LICENSE_SDK_COMMERCIAL.md`](LICENSE_SDK_COMMERCIAL.md) — Commercial SDK & Server License
- [`PRIVACY.md`](PRIVACY.md) — Privacy Policy / Datenschutzerklärung (EN + DE)
- [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) — Permissive third-party dependency inventory (zero copyleft)
