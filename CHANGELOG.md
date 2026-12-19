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
- **Layer 2 — Synchronized Prediction & Format-Aware Streams**:
  - Deterministic pure-integer `SyncedPredictor` (`FRAME_SIZE = 65,536 B`, `RING_SLOTS = 256` = 16 MiB rolling context) ensuring cross-platform Windows/Linux bit-exact sync.
  - Fast 2 KiB entropy auto-bypass (`MODE_RAW = 0`), exact repeat references (`MODE_EXACT_REF = 1`), 8-anchor XOR delta + LZ77 (`MODE_DELTA_RESIDUAL = 2`), 4-way lazy LZ77 (`MODE_SELF_LZ = 3`), Order-1/2 linear signal predictor with optimal Rice coding (`MODE_SIGNAL_PREDICT = 4`), length-limited Canonical Huffman (`MODE_LZ_HUFF = 5`), adaptive lag signal mode (`MODE_SIGNAL_LAG = 7`), 16-way lazy LZ with 8-slot repeat-offset cache and 4 independent Canonical Huffman streams (`MODE_LZ_SPLIT_HUFF = 8`), and Order-2 ZigZag byte-plane residual LZ (`MODE_SIGNAL_RESIDUAL_LZ = 9`).
  - Streaming bit-exact ZIP/DEFLATE unwrapper (`zip_unwrap.rs`) powered by `preflate-rs 0.7` and a Central Directory parser (supporting Data Descriptors `gp_flag & 0x0008`).
  - Live bit-exact JPEG (`nyznet-jpeg`, `lepton_jpeg 0.5`) and PNG (`nyznet-png`, `NPNG` wire + `preflate-rs 0.7` + `zstd`) streaming transports plus `probe-media`.
  - Unified `--mode auto` format router with **Hybrid 1:1 TCP Passthrough Bypass** (`MODE_NYZNET_TCP_BYPASS`) on clean rate-capped links with incompressible data, plus automatic TCP fallback on UDP handshake timeout.
  - Dynamic runtime **Nyzro SDK FFI bridge** (`nyzro_bridge.rs`, `nyznet-nyzro`) streaming `4 MiB` chunks directly without intermediate unpacking.
  - Client-side **multi-connection HTTP/1.1 Range downloader** (`http_pull.rs`, `nyznet-bench http-pull`) with work-stealing chunk queue, single-connection fallback, and full `SHA-256` verification.
- **Commercial Licensing & Privacy (Matching Nyzro)**:
  - Offline Ed25519 `NYZLIC-1` license verifier (`nyznet-core/src/license.rs`) sharing NYEO's offline release key vault, with compile-time `NYZNET_BUILD_DATE` (`build.rs`) and `nyznet-bench license [--key ...]`.
  - Complete legal pack: `LICENSE.md`, `LICENSE_SDK_COMMERCIAL.md` (free personal, `< €50k` LTM Community, 30-day eval, Indie/Small Studio/Studio/Publisher/Enterprise tiers, Rent-to-Own, Fair Breakout-Hit protection), `PRIVACY.md` (EN + DE), and `THIRD_PARTY_NOTICES.md`.
- **CLI & Release Distribution (`nyznet-bench`)**:
  - Subcommands: `gen-files`, `gen-suite`, `probe-zip`, `probe-media`, `server`, `client`, `http-pull`, `license`.
  - Flags: `--version` / `-V` / `version`, `--help` / `-h` / `help`.
  - Windows x64 release archive (`NyzNet-v1.0.0-windows-x64.zip`) and `SHA256SUMS.txt`.
  - Dual-repository publishing and GitHub Release automation (`scripts/sync_repos.py`).
