# NyzNet Commercial SDK, Platform & Browser License

> **Copyright (c) 2026 NYEO Digital - Inh. Nico Eichhorn. All Rights Reserved.**  
> **Licensor:** NYEO Digital — Inh. Nico Eichhorn, Umländerwiek links 61, 26871 Papenburg, Germany  
> **Commercial Licensing:** `info@nyeo.eu` · **VAT ID:** `DE458572051`  
> **SPDX License Identifier:** `LicenseRef-NYEO-NyzNet-Commercial-SDK`

---

> **Binding Original Text:**  
> This English-language Commercial License is the sole, legally binding original agreement governing the commercial use, embedding, and monetization of NyzNet.

---

## 1. Scope (Covered Components)
This Commercial License governs all runtime, SDK, sidecar, agent, extension, and protocol components of **NyzNet**:
- `nyznet-core` (Layer 1 UDP transport, `MicroScheduler`, `GF(2^8)` Cauchy Reed-Solomon FEC, Layer 2 deterministic predictor, `preflate-rs` ZIP/PNG unwrapper, `NZP1` envelope, `policy`, and offline `NYZLIC-1` verification)
- `nyznet-ffi` (`nyznet_sdk.dll` / `libnyznet_sdk.so` / `libnyznet_sdk.dylib` + `include/nyznet_sdk.h`) for C/C++, custom clients, and browser engines
- `nyznet-wasm` (`@nyeo/nyznet-web`), `sdk/node/`, and `sdk/python/`
- `nyznet-edge` (website/filehoster reverse-proxy sidecar), `nyznet-agent` (fail-open end-user background service), `nyznet-bench`, and the Multi-Browser Extension (Chrome, Edge, Brave, Firefox).

## 2. Two Commercial License Tracks: Base Integration vs. Monetized / Resale
1. **Base Integration License:** Grants the right to integrate NyzNet into your website, launcher, app, or infrastructure so that end-users benefit from faster, smaller transfers **without** placing NyzNet acceleration itself behind a paid tier or paywall.
2. **Monetized / Resale License (`monetized_resale: true`):** Required whenever NyzNet acceleration, faster download speeds, or reduced transfer latency powered by NyzNet is **sold directly to end-users, gated behind a paid plan/subscription, or resold as a premium speed tier** (e.g., *"Pay for faster downloads"*). Verified offline via the `monetized_resale` claim in the issued `NYZLIC-1` key.

## 3. Free Evaluation & Community Tier (`< €50,000` LTM)
1. **30-Day Free Local Evaluation (No Key Required):** Teams may integrate and benchmark NyzNet locally for up to 30 calendar days without a key (unlicensed builds report `"mode": "evaluation"` and `"licensed": false`).
2. **Community / Hobby Free-to-Ship Tier (`€0` — Base Integration Only):** Solo developers and hobby projects strictly below **€50,000 trailing 12-month (LTM)** gross revenue & funding may use NyzNet free of charge with a visible **"Powered by NyzNet"** notice. **Monetized resale / paywalled speed tiers are never permitted under the free Community tier.**

## 4. Commercial Pricing Tiers (0% Royalties — One-Time or 12-Month Rent-to-Own)

| Tier | Base Integration *(free for end-users)* | Monetized / Resale *(paid speed tier / paywall)* | Scope & Eligibility |
|---|---:|---:|---|
| **Starter** | **€290** *(or €29/mo × 12)* | **€790** *(or €79/mo × 12)* | `< 5` people, `< €250,000` LTM, up to **3 prod servers** |
| **Growth** | **€990** *(or €99/mo × 12)* | **€2,490** *(or €249/mo × 12)* | `≤ 15` people, `< €1,000,000` LTM, up to **15 prod servers** |
| **Business** | **€2,900** *(or €290/mo × 12)* | **€6,900** *(or €690/mo × 12)* | Up to `€10M` annual revenue, **unlimited servers** (1 product) |
| **Enterprise** | **from €12,000 / year** | **from €25,000 / year** *(or custom rev-share)* | Unlimited products & servers, native browser embedding, SLA & NDA |

- **Nyzro Bundle Discount:** Active **Nyzro** commercial license holders receive **20% off** any NyzNet tier.
- **12 Months Updates & Optional 20% Annual Maintenance:** Every commercial license includes 12 months of updates (`updates_until`, verified offline against `NYZNET_BUILD_DATE`). Deployed versions run forever with zero killswitches.
- **Fair Breakout-Hit Protection:** 100% credit of prior fees toward tier upgrades + **15% proactive self-report discount** within 30 days.
- **Receiver Policy Control:** Licensees may configure `extension`, `custom_client`, or `both` (with optional `allowed_app_ids` and HMAC-SHA256 client authentication). Using `custom_client` inside a paid download tier requires a **Monetized / Resale** license (`monetized_resale: true`).

## 5. Strict Prohibitions (§§ 69c et seq. UrhG)
Without a valid Commercial License agreement, you **MUST NOT**:
- redistribute or offer NyzNet SDKs/binaries as a standalone competing SDK, VPN, or transport library;
- remove or bypass `NYZLIC-1` licensing or `monetized_resale` checks, or resell NyzNet acceleration behind a paywall on a Base/Community license;
- reverse engineer or decompile compiled binaries except as mandatorily permitted under **Sec. 69e UrhG / EU Directive 2009/24/EC**;
- remove or obscure NYEO Digital copyright or attribution notices.

## 6. Warranty, Governing Law & Exclusive Venue
For free evaluation, §§ 521 et seq. BGB apply. Commercial licenses are governed exclusively by the **laws of the Federal Republic of Germany** (excluding UN CISG). Exclusive venue is **Papenburg, Germany**.

**Contact & Licensing:** `info@nyeo.eu` · **Discord:** `https://discord.gg/cNv8P6ecm2`
