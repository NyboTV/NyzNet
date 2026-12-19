# Changelog

All notable changes to **NyzNet** are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-12-19

### Added
- **Layer 1 — Transport Engine (`nyznet-core`)**:
  - Compact 14-byte `ShardHeader` (`SHARD_PAYLOAD = 1184 B`, MTU-safe inside Tailscale/WireGuard 1,280 B MTU) and 24-byte control `Header`.
  - Pure-Rust systematic `GF(2^8)` Cauchy Reed-Solomon FEC (`K <= 16`, `P <= 4`) with Gauss-Jordan matrix inversion.
  - `MicroScheduler` with microsecond RTT gradient tracking, rolling delivery-rate estimation, per-shard microsecond pacing, periodic disturbance detection, adaptive parity (`0..=4`), and congestion window scaling (`16..=320` generations).
  - Selective Acknowledgment (`PKT_SACK`) recovery loop and 4 MiB socket buffers via `socket2`.
- **Layer 2 — Synchronized Prediction & Bit-Exact Format Unwrappers**:
  - Deterministic pure-integer `SyncedPredictor` (`FRAME_SIZE = 65,536 B`, `RING_SLOTS = 256` = 16 MiB rolling context) ensuring cross-platform Windows/Linux bit-exact sync.
  - Fast 2 KiB entropy auto-bypass (`MODE_RAW = 0`), exact repeat references (`MODE_EXACT_REF = 1`), 8-anchor XOR delta + LZ77 (`MODE_DELTA_RESIDUAL = 2`), 4-way lazy LZ77 (`MODE_SELF_LZ = 3`), Order-1/2 linear signal predictor with optimal Rice coding (`MODE_SIGNAL_PREDICT = 4`), length-limited Canonical Huffman (`MODE_LZ_HUFF = 5`), adaptive lag signal mode (`MODE_SIGNAL_LAG = 7`), 16-way lazy LZ with 8-slot repeat-offset cache and 4 independent Canonical Huffman streams (`MODE_LZ_SPLIT_HUFF = 8`), and Order-2 ZigZag byte-plane residual LZ (`MODE_SIGNAL_RESIDUAL_LZ = 9`).
  - Streaming bit-exact ZIP/DEFLATE unwrapper (`zip_unwrap.rs`) powered by `preflate-rs 0.7` and a Central Directory parser (supporting Data Descriptors `gp_flag & 0x0008`).
  - Lossless bit-exact JPEG (`lepton_jpeg 0.5`) and PNG `IDAT` (`preflate-rs 0.7` + `zstd`) media verification (`media_probe.rs`).
- **CLI & Benchmark Suite (`nyznet-bench`)**:
  - Subcommands: `gen-files`, `gen-suite`, `probe-zip`, `probe-media`, `server`, `client`.
  - Transport modes: `tcp`, `nyznet`, `nyznet-raw`, `nyznet-zip`, `nyznet-solid`.
  - Optional server-side wire rate limiter (`--max-mbps`) and client-side simulated loss (`--sim-loss-bps`).
  - Added `--version` / `-V` / `version` and `--help` / `-h` / `help` flags.
- **Release & Dual-Repository Tooling**:
  - Complete documentation: `README.md`, `docs/ARCHITECTURE.md`, `docs/BENCHMARKS.md`, `LICENSE.md`, `THIRD_PARTY_NOTICES.md`.
  - Dual-repository publishing script (`scripts/sync_repos.py`) with strict public allowlist enforcement.

### Verified Highlights
- `6/6` unit tests in `nyznet-core` passing with zero warnings (`cargo test --release`).
- Hard `10.0 Mbit/s` live wire cap (VM 201 <-> Windows PC, all `sha256_ok=true`):
  - `01_uncompressed_text_100m.bin`: `5.43 s` (`154.56 Mbit/s` eff, `15.85x` savings, `15.45x` faster than TCP).
  - `04_delta_binary_100m.bin`: `20.21 s` (`41.51 Mbit/s` eff, `4.27x` savings, `4.15x` faster than TCP).
  - `05_raw_signal_100m.bin`: `27.86 s` (`30.11 Mbit/s` eff, `3.15x` savings, `3.01x` faster than TCP).
  - `Skylan.zip` (`247.14 MiB` real archive): `157.07 s` vs. TCP `208.81 s` (`-26.9%` wire payload, `51.74 s` faster).
- Unthrottled direct Tailscale link (with real ~0.29% loss):
  - `Skylan.zip`: `16.71 s` (`124.07 Mbit/s`) vs. TCP Cubic `145.43 s` (`14.26 Mbit/s`, `8.7x` faster).
  - `128 MiB` incompressible random: `9.60 s` (`111.87 Mbit/s`) vs. TCP Cubic `129.79 s` (`8.27 Mbit/s`, `13.5x` faster).
  - `3 x 2 GiB` (`6.0 GiB` total) stress transfers completed bit-exacly (`sha256_ok=true`).
