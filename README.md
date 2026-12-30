<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/charts/nyznet_banner_dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="docs/charts/nyznet_banner_light.svg">
    <img alt="NyzNet — Faster Downloads & Lower Bandwidth" src="docs/charts/nyznet_banner_dark.svg" width="860">
  </picture>
</p>

<h2 align="center">Faster downloads, less wasted bandwidth.</h2>
<p align="center">A lightweight download accelerator and bandwidth reducer built in Rust &amp; WebAssembly — works in browsers, launchers, and file hosting sites with automatic fallback to normal HTTP.</p>

<p align="center">
  <a href="https://github.com/NyboTV/NyzNet/releases/latest">
    <img src="https://img.shields.io/github/v/release/NyboTV/NyzNet?style=for-the-badge&color=2563eb&label=Release" alt="Latest Release">
  </a>
  <a href="https://github.com/NyboTV/NyzNet/releases">
    <img src="https://img.shields.io/github/downloads/NyboTV/NyzNet/total?style=for-the-badge&color=16a34a&label=Downloads" alt="Total Downloads">
  </a>
  <a href="https://discord.gg/cNv8P6ecm2">
    <img src="https://img.shields.io/badge/Discord-Community-5865F2?style=for-the-badge&logo=discord&logoColor=white" alt="Nyeo Discord">
  </a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Platforms-Win%20%7C%20Linux%20%7C%20macOS%20%7C%20Web-1e293b?style=flat-square" alt="Multi-Platform">
  <img src="https://img.shields.io/badge/made%20with-Rust%20%2B%20WebAssembly-B7410E?style=flat-square&logo=rust&logoColor=white" alt="Rust and WebAssembly">
  <img src="https://img.shields.io/badge/SHA--256%20%2B%20Reed--Solomon-bit--exact-15803d?style=flat-square" alt="SHA-256 and Reed-Solomon">
  <a href="#license--pricing">
    <img src="https://img.shields.io/badge/license-Free%20Personal%20%2F%20Commercial%20SDK-555?style=flat-square" alt="Free Personal / Commercial SDK">
  </a>
</p>

<p align="center">
  <a href="#download--install"><b>Download</b></a> ·
  <a href="#why-nyznet">Why NyzNet</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#quick-numbers">Benchmarks</a> ·
  <a href="#documentation">Docs</a> ·
  <a href="#license--pricing">License</a> ·
  <a href="PRIVACY.md">Privacy</a>
</p>

> [!NOTE]
> **Windows SmartScreen note.** GitHub Release binaries are currently unsigned, so Windows may show a SmartScreen prompt on first launch. Every release ships with verified `SHA-256` checksums in `SHA256SUMS.txt`.

<details>
<summary><b>Table of contents</b></summary>

- [Why NyzNet](#why-nyznet)
- [How it works](#how-it-works)
- [Where the limits are (Smart Auto-Bypass)](#where-the-limits-are-smart-auto-bypass)
- [Quick numbers](#quick-numbers)
- [Download & Install](#download--install)
- [Documentation](#documentation)
- [License & Pricing](#license--pricing)
- [Feedback & Contact](#feedback--contact)

</details>

---

## Why NyzNet

<p align="center"><b>Up to 15.8×</b> smaller text &amp; logs · <b>Up to 13.5×</b> faster on lossy links · <b>100%</b> bit-exact SHA-256 · <b>0</b> lock-in</p>

<table>
<tr>
<td width="33%" valign="top"><b>Faster on Real Connections</b><br>Avoids TCP slowdowns caused by packet loss and fetches slow web servers with smart parallel chunks and automatic retry of stalled parts.</td>
<td width="33%" valign="top"><b>Shrinks Already-Packed Files</b><br>Bit-exactly repacks real-world <code>.zip</code>, <code>.gz</code>, <code>.png</code>, and <code>.jpg</code> files smaller than standard downloads — without changing a single byte of the result.</td>
<td width="33%" valign="top"><b>Bit-Exact &amp; Self-Healing</b><br>Every file is verified with <code>SHA-256</code> on arrival, and direct transfers automatically repair dropped packets using Reed-Solomon recovery.</td>
</tr>
<tr>
<td width="33%" valign="top"><b>Invisible for End-Users</b><br>Runs quietly via a browser extension or a zero-window background agent. If stopped or unsupported, normal downloads continue without interruption.</td>
<td width="33%" valign="top"><b>Drop-In for Websites &amp; Launchers</b><br>Put the lightweight edge proxy in front of Nginx, S3, or file storage to cut outgoing bandwidth immediately — normal browsers keep working untouched.</td>
<td width="33%" valign="top"><b>Works Without Installing Anything</b><br>The small Web SDK lets any website speed up supported downloads directly inside Chrome, Edge, Firefox, Safari, iOS, and Android.</td>
</tr>
</table>

---

## How it works

NyzNet fits into everyday downloads in **three simple ways**:

1. **For everyday users (no setup headaches)** — Install the **browser extension** (Chrome, Edge, Brave, Firefox) or the invisible **background agent**. Supported sites speed up automatically; every other site downloads normally as usual.
2. **For websites, filehosters & game launchers** — Run the drop-in **edge proxy** in front of your files (or embed our Web, Node.js, Python, Go, C#, or C SDK). You choose whether downloads are free for everyone or part of a paid speed tier, and visitors without NyzNet automatically get regular HTTP downloads.
3. **For direct server-to-client transfers** — When both sides run NyzNet (`nyznet-bench`), transfers use our fast packet-loss-resilient UDP transport plus smart file shrinking for maximum real-world speed.

> **Honest note on physics:** Properly encrypted (`AES-256`) or already maximally compressed (`.xz`) files cannot be made smaller than `1:1` in size. On those files, NyzNet passes the bytes straight through unchanged — and still speeds up direct transfers when packet loss hurts normal TCP.

---

## Where the limits are (Smart Auto-Bypass)

NyzNet beats normal CDNs and VPNs wherever data can be repacked smarter or rescued from packet loss — and **steps out of the way automatically** everywhere else:

| Category | What NyzNet Does | Why |
|---|---|---|
| **Already-compressed `.gz`, `.zip`, `.png`, `.jpg`** | **Shrinks bit-exact (`-11%` to `-30%`)** | Standard CDNs and VPNs forward these unchanged; NyzNet losslessly unwraps and repacks them with stronger models. |
| **Text, JSON, logs, APIs, source code** | **Shrinks up to `>15×`** | Massive bandwidth savings when both server and client speak NyzNet. |
| **Lossy / slow-TCP connections** | **Encrypted UDP + FEC** | Avoids TCP's 50% speed collapse on dropped packets (`4×`–`13.5×` faster in real tests). |
| **Steam, Epic, Battle.net, Xbox** | **Smart Auto-Bypass (`DIRECT`, 0 ms)** | Store depots are AES-encrypted with client-only keys — no software can shrink them. Auto-Bypass keeps gaming at 100% direct speed. |
| **Netflix, YouTube, Twitch** | **Smart Auto-Bypass (`DIRECT`, 0 ms)** | Streaming CDNs already sit close to your ISP with pre-encoded media; skipping extra hops avoids added latency. |
| **`.xz`, `.7z`, `.zst`, `.mp4`, `.mkv`, `.webp`** | **Fast-Skip (`< 1 ms` passthrough)** | Detected from file headers immediately so zero CPU is wasted trying to re-pack them. |

**Client-only vs. Server + Client:**
- **Client-only (normal websites without NyzNet):** Accelerates slow, single-connection-throttled, or stalled downloads via adaptive parallel chunks (`Accept-Ranges: bytes`), stalled-part retries, and resume (for browser extension or CLI downloads). It **cannot** shrink files, **cannot** use UDP+FEC, **does not hook** into unrelated desktop apps or launchers, and adds **0%** on CDNs that already saturate your connection or servers that block range requests (falls back cleanly to normal `1×` HTTP).
- **Both sides (End-Server / Website / Launcher + Client):** Unlocks the full NyzNet stack — bit-exact shrinking of `.gz`, `.zip`, `.png`, `.jpg`, and text/JSON/logs/code, plus encrypted UDP+FEC against packet loss.

---

## Quick numbers

Real files, real connections, **100% `SHA-256` bit-exact** verification on every row:

| Scenario | File | Normal Download | With NyzNet | Result |
|---|---|---:|---:|---:|
| **Direct Internet (no server change)** | Linux kernel `.tar.gz` (`32 MiB`) | `15.72 s` (`17.1 Mbit/s`) | **`2.23 s` (`120.3 Mbit/s`)** | **`7.05×` faster** |
| **Stalled / congested server** | Random file (`16 MiB`, 3 stalls) | `4.52 s` (`29.7 Mbit/s`) | **`0.76 s` (`177.0 Mbit/s`)** | **`5.96×` faster** |
| **Real lossy line (both sides)** | Game archive `.zip` (`247 MiB`) | `145.4 s` (`14.3 Mbit/s`) | **`16.7 s` (`124.1 Mbit/s`)** | **`8.7×` faster** |
| **Real lossy line (incompressible)** | Encrypted/random (`128 MiB`) | `129.8 s` (`8.3 Mbit/s`) | **`9.6 s` (`111.9 Mbit/s`)** | **`13.5×` faster** |
| **Strict `10 Mbit/s` limit** | Structured logs/text (`100 MiB`) | `83.9 s` | **`5.4 s` (`154.6 Mbit/s` eff.)** | **`15.8×` smaller** |
| **Strict `10 Mbit/s` limit** | Real `.zip` archive (`247 MiB`) | `208.8 s` | **`157.1 s` (`13.2 Mbit/s` eff.)** | **`26.9%` smaller** |

Real-world `.gz` (`Packages.gz`, `12.1 MB`) shrinks to **`10.7 MB` (`-11.7%`)** bit-exact; sample `.jpg` photos shrink **`14.8–16.3%`** and `.png` images **`11.0%`** losslessly. Full methodology and honest trade-offs: **[Benchmarks](docs/BENCHMARKS.md)**.

---

## Download & Install

| What you need | How to get it |
|---|---|
| **Windows x64 Release Bundle** | **[GitHub Releases](https://github.com/NyboTV/NyzNet/releases/latest)** *(CLI, Edge Proxy, Background Agent, Browser Extension & SDKs + `SHA256SUMS.txt`)* |
| **Browser Extension** | Chrome / Edge / Brave: load `browser-extension/` unpacked in `chrome://extensions` · Firefox: load `browser-extension/manifest.firefox.json` in `about:debugging` |
| **Background Agent (Zero-GUI)** | Run `nyznet-agent --install-pac` (instant normal-internet fallback when stopped; `--uninstall-pac` removes it cleanly) |
| **Websites & SDKs** | Included in the release bundle: Web SDK (`sdk/web/`), Node.js (`sdk/node/`), Python (`sdk/python/`), Go (`sdk/go/`), C# (`sdk/csharp/`), and C-ABI (`sdk/c/`) |

Quick CLI examples:

```bash
# Accelerate any normal internet download (no server setup needed):
nyznet-bench client-accel --url https://example.com/large-file.tar.gz --out file.tar.gz

# Put NyzNet in front of your own web or file server:
nyznet-edge --listen 0.0.0.0:8080 --upstream http://127.0.0.1:9000 --policy both
```

---

## Documentation

| Guide | What You Will Find Inside |
|---|---|
| **[Architecture Overview](docs/ARCHITECTURE.md)** | How the transport layer, file-aware shrinking, browser extension, background agent, and fallback logic work together. |
| **[Benchmarks & Methodology](docs/BENCHMARKS.md)** | Every measured run across capped `10 Mbit/s` links, real lossy connections, media files, WebAssembly speed, and `2 GiB` stress tests. |
| **[C / Native SDK Reference](nyznet-ffi/README_SDK.md)** | Header, ABI, and integration reference for launchers, browsers, and native apps. |
| **[Changelog](CHANGELOG.md)** | Complete release history from `v1.0.0` through `v1.2.0`. |

---

## License & Pricing

Free for personal use and small projects — **0% royalties**, **100% offline license keys** (no cloud DRM or tracking).

| Tier | Free for Your Users *(Base)* | Paid Speed Tiers *(Resale)* | Scope |
|---|---:|---:|---|
| **Personal / Community** | **€0** | *(not permitted)* | `< €50,000` annual revenue, `"Powered by NyzNet"` notice |
| **Starter** | **€290** *(€29/mo × 12)* | **€790** *(€79/mo × 12)* | `< 5` people, `< €250k` revenue, up to **3 prod servers** |
| **Growth** | **€990** *(€99/mo × 12)* | **€2,490** *(€249/mo × 12)* | `≤ 15` people, `< €1M` revenue, up to **15 prod servers** |
| **Business** | **€2,900** *(€290/mo × 12)* | **€6,900** *(€690/mo × 12)* | Up to `€10M` revenue, **unlimited servers** (1 product) |
| **Enterprise** | **from €12,000 / yr** | **from €25,000 / yr** | Unlimited products/servers, native browser embedding, SLA |

- **Nyzro Bundle:** **20% off** any tier for active Nyzro commercial license holders.
- **Fair Breakout-Hit Protection:** 100% fee credit on upgrades + 15% proactive self-report discount.

Full terms: [LICENSE.md](LICENSE.md) · [LICENSE_SDK_COMMERCIAL.md](LICENSE_SDK_COMMERCIAL.md) · [PRIVACY.md](PRIVACY.md) · [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

---

## Feedback & Contact

Found a bug, have a feature idea, or want to test NyzNet on your website or launcher? Open a [GitHub Issue](https://github.com/NyboTV/NyzNet/issues), join our [Discord](https://discord.gg/cNv8P6ecm2), or email [info@nyeo.eu](mailto:info@nyeo.eu).

---

© 2026 Nyeo, Papenburg, Germany
