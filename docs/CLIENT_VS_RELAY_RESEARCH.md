# Client-Side vs. 10-Gbit/s Relay Research Report (`v1.0.0`)

> **Date:** 2026-12-26 · **Verification:** Every reported row passed end-to-end `SHA-256` verification against the canonical origin bytes. No zero-filled test files, no fabricated speedups on incompressible/encrypted streams.

## Executive Summary

We systematically tested **two fundamentally different acceleration tracks** beyond naive static multi-chunk downloading:

1. **Track A — Pure Client-Side (Zero Server Change, Zero Relay):** Adaptive AIMD concurrency (`2..12` connections), speculative tail-chunk hedging (strictly on genuine stragglers: `>= 3` samples, `age >= max(250 ms, 2.5× median)`, max 1 hedge), transparent `Accept-Encoding: gzip` negotiation, multi-IP DNS telemetry, and `.nyzpart.json` resume sidecars (`nyznet-core/src/client_accel.rs`, `nyznet-bench client-accel`).
   - **Genuine stragglers (`16 MiB` random, 3× `1.25 s` stalls):** **`0.758 s` (`176.99 Mbit/s`, `hedged=3/3`)** — **`5.96×` faster than `1x`** and **`2.79×` faster than naive `4x` static**!
   - **Real public CDN (`cdn.kernel.org/linux-6.12.1.tar.gz`, `32 MiB` range):** **`2.545 s` (`105.48 Mbit/s`, peak 8 conns, `0 B` waste)** — **`2.03×` faster than `1x`** and **`1.09×` faster than `4x` static**.
   - **Origin gzip negotiation (`4 MiB` JSON):** **`4,194,304 B -> 14,362 B` (`292.04×` smaller wire, `-99.66%`)**.
   - **Physical ceiling:** Cannot bypass a server's or ISP's hard aggregate bandwidth limit, cannot recompress already-compressed `.gz`/`.xz`/`.zip` files without a sender-side transcoder, and adds warmup overhead on tiny `< 10 MiB` healthy CDN files (`Packages.xz`: `4x` `0.816 s` vs. AIMD `1.518 s`).

2. **Track B — 10-Gbit/s-Class Relay Server (`CT 107` `DERP(ams)` vs. `VM 201` Direct):** Zero-disk cut-through `NZS1` streaming (`relay-stream`), multi-lane range relay (`relay-chunk`), whole-file bit-exact `NGZ1+zstd` / `ZIP+zstd` / `zstd` / `NZP1` transcoding (`relay-transcode`), and **Layer-1 UDP + Cauchy RS FEC relay (`nyznet-bench pull`)**.
   - **Massive uplink asymmetry confirmed live:** While the Windows PC pulled `deb.debian.org/.../Packages.gz` (`12.08 MB`) at **`65.72–74.28 Mbit/s` (`1.30–1.47 s`)**, BOTH `CT 107` (`773 Mbit/s`, `0.125 s`) and `VM 201` (`782 Mbit/s`, `0.124 s`) fetched it **~11–12× faster**.
   - **Real-world `.gz` re-prediction (`NGZ1` + `preflate-rs` + `zstd L9`, bit-exact):** Shrank Debian's already `gzip -9` compressed `Packages.gz` from **`12,084,798 B` -> `10,673,087 B` (`1.132×`, `-1.41 MB` / `-11.7%`)**, `sha256_ok=true`. Cold single-threaded `preflate` took **`~9.1 s` TTFB**; cached hits served in **`213 ms` TTFB**.
   - **Breakthrough finding — Transport beats compression on VPN/WAN hops:** Over the **exact same `VM 201` WireGuard tunnel (`193.111.249.37:41641`, `40 ms` RTT)**:
     - HTTP/TCP relay (`nyznet-edge` / `pull --mode tcp`): **`10–31 Mbit/s`** (TCP collapses on `40 ms` RTT + UDP-in-UDP jitter/loss — **slower than direct HTTP**!).
     - **NyzNet Layer-1 UDP + FEC relay (`pull --mode auto`, `ratio=1.00×`, ZERO compression!):** **`0.755 s` (`128.08 Mbit/s` eff, `154.93 Mbit/s` wire)** on live `Packages.gz` — **`4.12×` faster than relay TCP**, **`1.95×` faster than direct `1x`**, and **`1.28×` faster than direct `4x`!**
     - On incompressible `16 MiB` random (`rand16.bin`), Layer-1 UDP hit **`168.53 Mbit/s` (`12.22×` faster than `tcp` `13.79 Mbit/s`)** at `0%` loss and **`133.74 Mbit/s` (`9.70×` faster than loss-free `tcp`)** under `2.5%` simulated packet loss (`316` FEC recoveries).

---

## Live Topology & Baseline Uplinks (2026-12-26)

| Node | Path from Windows PC | Origin Fetch (`Packages.gz`, `12.08 MB`) | Hardware / Notes |
|---|---|---:|---|
| **Windows PC** | Direct Internet | `1.302–1.471 s` (`65.72–74.28 Mbit/s`) | End-user baseline |
| **CT 107 (`nyznet-relay`)** | Tailscale `DERP(ams)`, `28–47 ms` | `0.125 s` (**`773 Mbit/s`**) | Debian 12, 2 vCPU, 1 GiB RAM + 1 GiB swap |
| **VM 201 (`nyeo-sz-host`)** | Tailscale DIRECT `193.111.249.37:41641`, `40 ms` | `0.124 s` (**`782 Mbit/s`**) | Ubuntu, 4 vCPU, 11.8 GiB RAM (ephemeral ports only) |

---

## Experiment Matrix (All `sha256_ok=true`)

### Experiment 1 — Isolated Straggler CDN (`16 MiB` random, 3× `1.25 s` stalls on every mode)

Each mode ran against its own isolated HTTP server instance with fresh stall tracking so all three faced the exact same three `1.25 s` chunk stalls (`1.0 MiB`, `5.0 MiB`, `11.0 MiB` offsets; `25 ms` normal chunk delay).

| Mode | Peak Conns | Hedged (Won/Issued) | Wire Bytes | Time | Effective Rate | vs. `1x` | vs. `4x` |
|---|---:|---:|---:|---:|---:|---:|---:|
| `1x_baseline` | `1` | `0/0` | `16,777,216 B` | `4.520 s` | `29.70 Mbit/s` | `1.00×` | — |
| `4x_static` | `4` | `0/0` | `16,777,216 B` | `2.114 s` | `63.50 Mbit/s` | `2.14×` | `1.00×` |
| **`track_a_hedged`** (`AIMD + Hedge`) | `6` | **`3/3`** | `16,777,216 B` | **`0.758 s`** | **`176.99 Mbit/s`** | **`5.96×`** | **`2.79×`** |

*Methodological note:* Our initial combined run accidentally shared `stalled_once` state across modes and used an overly eager `|| q.is_empty()` trigger (which wasted `2.1–7.3 MB` on fast CDNs). Fixing both (isolated server per mode + `>= 3` samples + `age >= max(250 ms, 2.5× median)`, max 1 hedge) eliminated 100% of wasted bytes on Experiments 3–5 while winning `3/3` genuine stragglers above.

### Experiment 2 — Origin `Content-Encoding: gzip` Negotiation (`4 MiB` JSON)

| Mode | Plain Bytes | Wire Bytes | Ratio | Time | Effective Rate | Wire Rate |
|---|---:|---:|---:|---:|---:|---:|
| Raw (`Accept-Encoding: identity`) | `4,194,304 B` | `4,194,304 B` | `1.00×` | `0.0630 s` | `532.6 Mbit/s` | `532.6 Mbit/s` |
| **Track A (`gzip-origin`)** | `4,194,304 B` | **`14,362 B`** | **`292.04×`** | **`0.012 s`** | **`2,865.43 Mbit/s`** | `9.81 Mbit/s` |

### Experiment 3 — Live `deb.debian.org/.../Packages.gz` (`12,084,798 B`)

#### Direct (Track A — No Relay, `0 B` Hedge Waste)

| Mode | Time | Effective Rate | Wire Bytes | Peak Conns | vs. `1x` |
|---|---:|---:|---:|---:|---:|
| `1x_baseline` | `1.471 s` | `65.72 Mbit/s` | `12,084,798 B` | `1` | `1.00×` |
| `4x_static` | `0.970 s` | `99.65 Mbit/s` | `12,084,798 B` | `4` | `1.52×` |
| `track_a_full` (`AIMD + Hedge`) | `1.148 s` | `84.21 Mbit/s` | `12,084,798 B` | `6` | `1.28×` |

#### Relay (Track B — HTTP/TCP `nyznet-edge` vs. Layer-1 UDP `nyznet-bench pull`)

| Relay & Mode | Transport | TTFB | Total Time | Wire Bytes | Ratio | Effective Rate | vs. Direct `1x` |
|---|---|---:|---:|---:|---:|---:|---:|
| CT 107 `stream` (`NZS1`) | TCP (DERP) | `126.7 ms` | `7.003 s` | `12,084,955 B` | `1.000×` | `13.81 Mbit/s` | `0.21×` |
| CT 107 `multilane4` | TCP (DERP) | `1,467.7 ms` | `13.700 s` | `12,084,568 B` | `1.000×` | `7.06 Mbit/s` | `0.11×` |
| CT 107 `transcode L3` (cold) | TCP (DERP) | `9,009.0 ms` | `15.253 s` | `11,343,596 B` | `1.065×` | `6.34 Mbit/s` | `0.10×` |
| CT 107 `transcode L9` (cold) | TCP (DERP) | `9,415.5 ms` | `14.637 s` | **`10,673,087 B`** | **`1.132×`** | `6.60 Mbit/s` | `0.10×` |
| CT 107 `transcode L9` (CACHED) | TCP (DERP) | `253.1 ms` | `6.906 s` | **`10,673,087 B`** | **`1.132×`** | `14.00 Mbit/s` | `0.21×` |
| VM 201 `stream` (`NZS1`) | TCP (Direct WG) | `109.4 ms` | `9.422 s` | `12,084,955 B` | `1.000×` | `10.26 Mbit/s` | `0.16×` |
| VM 201 `multilane4` | TCP (Direct WG) | `1,080.9 ms` | `4.333 s` | `12,084,568 B` | `1.000×` | `22.31 Mbit/s` | `0.34×` |
| VM 201 `transcode L3` (cold) | TCP (Direct WG) | `8,936.4 ms` | `15.186 s` | `11,343,596 B` | `1.065×` | `6.37 Mbit/s` | `0.10×` |
| VM 201 `transcode L9` (cold) | TCP (Direct WG) | `9,192.0 ms` | `15.621 s` | **`10,673,087 B`** | **`1.132×`** | `6.19 Mbit/s` | `0.09×` |
| VM 201 `transcode L9` (CACHED) | TCP (Direct WG) | `213.3 ms` | `5.678 s` | **`10,673,087 B`** | **`1.132×`** | `17.03 Mbit/s` | `0.26×` |
| VM 201 `pull --mode tcp` | TCP (Direct WG) | — | `3.108 s` | `12,084,798 B` | `1.000×` | `31.11 Mbit/s` | `0.47×` |
| VM 201 `pull --mode nyznet-raw` | **Layer-1 UDP** | — | **`0.793 s`** | `12,084,798 B` | `1.000×` | **`121.87 Mbit/s`** | **`1.85×`** |
| **VM 201 `pull --mode auto`** | **Layer-1 UDP** | — | **`0.755 s`** | `12,084,798 B` | `1.000×` | **`128.08 Mbit/s`** | **`1.95×`** |

*(Note: `Contents-amd64.gz` returned HTTP `404` at `dists/bookworm/main/binary-amd64/Contents-amd64.gz` and was excluded. Projected — not yet measured — pairing the cached `10.67 MB` `NGZ1+zstd L9` payload with the `128 Mbit/s` UDP pipe would reduce transfer time further to roughly `~0.67 s` / `~145 Mbit/s` effective.)*

### Experiment 4 — Live `deb.debian.org/.../Packages.xz` (`8,790,396 B`, Incompressible)

| Path & Mode | Time | Wire Bytes | Ratio | Effective Rate |
|---|---:|---:|---:|---:|
| Direct `1x_baseline` | `1.176 s` | `8,790,396 B` | `1.000×` | `59.80 Mbit/s` |
| Direct `4x_static` | `0.816 s` | `8,790,396 B` | `1.000×` | `86.22 Mbit/s` |
| Direct `track_a_full` (`hedged=0/0`) | `1.518 s` | `8,790,396 B` | `1.000×` | `46.31 Mbit/s` |
| CT 107 HTTP/TCP `stream` | `5.781 s` | `8,790,668 B` | `1.000×` | `12.16 Mbit/s` |
| CT 107 HTTP/TCP `transcode` (`raw-incompressible`) | `7.053 s` | `8,790,396 B` | `1.000×` | `9.97 Mbit/s` |
| VM 201 HTTP/TCP `stream` | `4.262 s` | `8,790,668 B` | `1.000×` | `16.50 Mbit/s` |
| VM 201 HTTP/TCP `transcode` (`raw-incompressible`) | `3.415 s` | `8,790,396 B` | `1.000×` | `20.59 Mbit/s` |

### Experiment 5 — Live `cdn.kernel.org/.../linux-6.12.1.tar.gz` (`32 MiB` Range, Pure Client-Side)

| Mode | Peak Conns | Hedged | Wire Bytes | Time | Effective Rate | vs. `1x` | vs. `4x` |
|---|---:|---:|---:|---:|---:|---:|---:|
| `1x_baseline` | `1` | `0/0` | `33,554,432 B` | `5.161 s` | `52.01 Mbit/s` | `1.00×` | — |
| `4x_static` | `4` | `0/0` | `33,554,432 B` | `2.769 s` | `96.94 Mbit/s` | `1.86×` | `1.00×` |
| **`track_a_full`** (`AIMD + Hedge`) | **`8`** | `0/0` | `33,554,432 B` | **`2.545 s`** | **`105.48 Mbit/s`** | **`2.03×`** | **`1.09×`** |

### Experiment 6 — VM 201 Layer-1 UDP + Cauchy RS FEC (`16 MiB`, Direct WireGuard Path)

*(Note: `--sim-loss-bps 250` injects artificial `2.5%` packet drops strictly on UDP shards inside `nyznet-bench`; TCP baselines are loss-free `0%`.)*

| Dataset | Mode | Sim Loss | Time | Wire Bytes | Ratio | Effective Rate | Wire Rate | FEC Recov. |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| `text16.bin` | `tcp` | `0%` | `8.455 s` | `16,777,216 B` | `1.000×` | `15.87 Mbit/s` | `15.87 Mbit/s` | `0` |
| `text16.bin` | `auto` (`nyznet-solid`) | `0%` | `0.155 s` | `3,338 B` | **`5,026.13×`** | `867.01 Mbit/s` | `0.19 Mbit/s` | `0` |
| `text16.bin` | `auto` (`nyznet-solid`) | `2.5%` | **`0.130 s`** | `3,338 B` | **`5,026.13×`** | **`1,034.30 Mbit/s`** | `0.22 Mbit/s` | `0` |
| `rand16.bin` | `tcp` | `0%` | `9.731 s` | `16,777,216 B` | `1.000×` | `13.79 Mbit/s` | `13.79 Mbit/s` | `0` |
| `rand16.bin` | `nyznet-raw` | `0%` | **`0.796 s`** | `16,777,216 B` | `1.000×` | **`168.53 Mbit/s`** | `190.79 Mbit/s` | `6` |
| `rand16.bin` | `nyznet-raw` | `2.5%` | **`1.004 s`** | `16,777,216 B` | `1.000×` | **`133.74 Mbit/s`** | `156.98 Mbit/s` | **`316`** |

---

## Honest Limits & Architectural Recommendation

### What Cannot Be Beaten (Physics & Math)
1. **Already-XZ / Zstd / AES-256 CSPRNG bytes** cannot be shrunk further (`Packages.xz`: `1.000×` raw passthrough).
2. **Cold single-threaded `preflate-rs` latency** on `12 MiB` `.gz` is **`~9.1 s`** on a 2–4 vCPU relay — faster only when **pre-transcoded / cached** (`213 ms` TTFB) or parallelized per gzip member / across files.
3. **DERP-relayed relays (`CT 107`)** cap TCP throughput around `7–14 Mbit/s`; direct UDP paths (`VM 201`) are essential for fast relay delivery.
4. **AIMD warmup on tiny healthy files (`< 10 MiB`)**: starting at `2` connections trails static `4x` slightly (`Packages.xz` `1.52 s` vs `0.82 s`).

### Clear Next Architecture Step
```text
Public Origin (782 Mbit/s)
   └──► Direct-UDP Relay Node (VM 201 class, cached NGZ1/ZIP+zstd + cut-through)
          └──► NyzNet Layer-1 UDP + Cauchy RS FEC (128–168 Mbit/s raw, 1,000+ Mbit/s compressible)
                 └──► Client / Browser Agent (zero-GUI fallback to HTTP/TCP)
```
1. **Use Track A (`client-accel`) directly** for unmodified public CDNs — tune `initial_conns=4` (instead of `2`) for files `>= 4 MiB` so healthy small CDN downloads never lose to warmup.
2. **Never route a relay hop over plain HTTP/TCP through a VPN tunnel** — run Track B's relay payload **over NyzNet's own Layer-1 UDP + FEC** (`4.12×` faster on live `Packages.gz`, `12.22×` faster on raw `rand16.bin`).
3. **Wire `NGZ1+zstd` / `ZIP+zstd` caching into the UDP relay server** — implemented in `v1.1.0` (`MODE_NYZNET_GZIP_SOLID = 9` / `nyznet-gzip`).

---

## `v1.1.0` Implementation & Live Verification (2026-12-27)

### Tuned Track A (`initial_conns` floor `4` for files `>= 2 MiB`, `0 B` Hedge Waste)

| Live Public File | `1x` Baseline | `4x` Static | Track A (`AIMD + Hedge`) | Peak Conns | vs. `1x` | vs. `4x` |
|---|---:|---:|---:|---:|---:|---:|
| `deb.debian.org/Packages.gz` (`12.08 MB`) | `3.774 s` (`25.62 Mbit/s`) | `1.400 s` (`69.04 Mbit/s`) | **`1.142 s` (`84.65 Mbit/s`)** | `8` | **`3.30×`** | **`1.23×`** |
| `deb.debian.org/Packages.xz` (`8.79 MB`) | `2.287 s` (`30.75 Mbit/s`) | `0.909 s` (`77.39 Mbit/s`) | `1.201 s` (`58.57 Mbit/s`) | `8` | `1.90×` | `0.76×` |
| `cdn.kernel.org/linux-6.12.1.tar.gz` (`32 MiB` range) | `15.722 s` (`17.07 Mbit/s`) | `2.329 s` (`115.23 Mbit/s`) | **`2.231 s` (`120.31 Mbit/s`)** | `12` | **`7.05×`** | **`1.04×`** |

### Cached Layer-1 UDP GZIP Relay (`VM 201`, `deb.debian.org/Packages.gz`, `12,084,798 B`, `sha256_ok=true`)

| Run | Resolved Mode | Wire Bytes | Ratio | Total Time | Wire Rate | Notes |
|---|---|---:|---:|---:|---:|---|
| Run 1 (`auto`, cold) | `nyznet-raw` | `12,084,798 B` | `1.00×` | **`1.151 s`** (`84.02 Mbit/s` eff) | **`133.51 Mbit/s`** | Immediate delivery; warms cache in background |
| Run 2 (`nyznet-gzip`, explicit) | `nyznet-gzip` | **`10,673,092 B`** | **`1.13×`** | `6.776 s` (`14.27 Mbit/s` eff) | `17.41 Mbit/s` | Includes cold pre-warm + client `preflate` rebuild |
| Run 3 (`auto`, warm cache) | **`nyznet-gzip`** | **`10,673,092 B`** | **`1.13×`** | `2.126 s` (`45.46 Mbit/s` eff) | **`99.30 Mbit/s`** | Auto-switched from cache (`~1.06 s` wire + `~1.07 s` client rebuild) |

*Honest tradeoff:* On fast unthrottled lines (`> 100 Mbit/s`), client-side `preflate-rs` reconstruction (`~1.07 s` for `12 MB`) takes longer than saving `1.41 MB` on the wire (`~0.11 s`), so `nyznet-raw` wins on wall-clock latency while `nyznet-gzip` saves **`11.7%` wire bytes** (worthwhile on metered, mobile, or bandwidth-capped links).
