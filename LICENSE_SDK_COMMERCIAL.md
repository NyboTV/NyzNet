# NyzNet Commercial SDK & Server License — Studios, Apps & Enterprise

> **Copyright (c) 2026 NYEO Digital - Inh. Nico Eichhorn. All Rights Reserved.**  
> **Licensor:** NYEO Digital — Inh. Nico Eichhorn, Umländerwiek links 61, 26871 Papenburg, Germany  
> **Commercial Licensing:** `info@nyeo.eu` · **VAT ID:** `DE458572051`  
> **SPDX License Identifier:** `LicenseRef-NYEO-NyzNet-Commercial-SDK`

---

> **Binding Original Text:**  
> This English-language Commercial SDK & Server License is the sole, legally binding original agreement governing the commercial use and distribution of NyzNet.

---

## 1. Scope (Covered Components)
This Commercial License governs all developer, runtime, and transport components of **NyzNet**, specifically:
- `nyznet-core` (Layer 1 UDP transport, `MicroScheduler`, `GF(2^8)` Cauchy Reed-Solomon FEC, Layer 2 deterministic predictor, `preflate-rs` ZIP/PNG unwrapper, `lepton_jpeg` JPEG re-predictor, `http_pull`, `nyzro_bridge`, and offline `NYZLIC-1` license verification)
- `nyznet-bench` (standalone CLI, server, client, HTTP range downloader, media probe, and benchmark harness)
- All transport modes (`auto`, `nyznet`, `nyznet-raw`, `nyznet-solid`, `nyznet-zip`, `nyznet-jpeg`, `nyznet-png`, `nyznet-nyzro`, `tcp-bypass`) and documentation.

## 2. 30-Day Free Local Evaluation & Community Free-to-Ship Tier (`< €50,000` LTM)
1. **30-Day Free Local Evaluation (No License Key Required):** Natural persons, studios, and development teams may download, integrate, and test NyzNet **free of charge for up to 30 calendar days without requesting a license key** on local development machines strictly for **internal evaluation, benchmarking, functional verification, and local prototyping** (zero cloud DRM, zero telemetry; unlicensed builds report `"mode": "evaluation"` and `"licensed": false`).
2. **Community / Hobby Free-to-Ship Tier (`€0` — Public Releases Permitted under €50,000 LTM):** Solo developers and hobby teams whose **combined trailing 12-month (LTM) gross revenue and project funding remain strictly below €50,000** (for both the studio/individual and the shipped title/product) may publicly distribute builds containing NyzNet **free of charge**, provided that:
   - a clearly visible **"Powered by NyzNet"** credit is included in the credits, about screen, or distribution README (and NYEO attribution notices remain intact);
   - the product is not an enterprise/server/cloud hosting product, commercial VPN/tunnel, or competing transport SDK; and
   - if trailing 12-month gross revenue or funding exceeds **€50,000**, the licensee upgrades to the applicable commercial tier within 30 days (see Section 3).

To extend a local evaluation without attribution (e.g., complimentary 60-day studio pilot) or obtain a Commercial License, contact **`info@nyeo.eu`** or open a ticket on our Discord (`https://discord.gg/cNv8P6ecm2`).

## 3. Commercial Licenses, Optional Maintenance & Fair Breakout Upgrades
Commercial distribution above the Community threshold (`€50,000` LTM), shipping without attribution requirements, or operating NyzNet in commercial software, game patchers, AI production pipelines, or server/enterprise environments requires a **paid NyzNet Commercial License** obtained in writing from **NYEO Digital (`info@nyeo.eu`)**.

1. **Per-Product Perpetual Tiers (0% Royalties — One-Time or 12-Month Rent-to-Own):**
   - **Indie (`€390` one-time / product, or `€39/mo × 12` Rent-to-Own):** Teams `< 5` people and `< €250,000` trailing 12-month (LTM) company & product gross revenue/funding.
   - **Small Studio (`€1,490` one-time / product, or `€149/mo × 12` Rent-to-Own):** Teams `≤ 15` people and `< €1,000,000` LTM company & product gross revenue/funding.
   - **Studio / AA (`€4,900` one-time / product, or `€490/mo × 12` Rent-to-Own):** Up to `€10,000,000` annual company revenue / `€5,000,000` LTM product gross revenue.
   - *Rent-to-Own terms:* During the 12-month installment plan, time-limited keys are issued; upon full payment of the 12th monthly installment, the license converts into a permanent perpetual product license.
2. **Annual Subscription Tiers (No Rent-to-Own):**
   - **Publisher / Studio-Flat (`€15,000 / year`):** Unlimited new products shipped during the active subscription year (products released during the term retain perpetual distribution rights).
   - **Enterprise / Server / Cloud / Consoles (from `€15,000 / year`, custom scope):** Production cloud/data-center backends, CDN/relay deployments, high-volume patch servers, AAA titles (`> €5,000,000` LTM), custom SLAs, or console builds under NDA.
3. **12 Months Updates & Optional 20% Annual Maintenance:**
   - Every commercial license includes **12 months of updates** (`updates_until`, verified strictly offline against the binary's embedded `NYZNET_BUILD_DATE`).
   - Shipped applications built with any NyzNet release published on or before `updates_until` run **forever with zero killswitches or renewals required**.
   - To adopt newer releases after month 12, licensees may optionally renew maintenance for **20% of the license tier per year** (`€78` Indie · `€298` Small Studio · `€980` Studio).
4. **Fair Breakout-Hit Upgrade Window & 15% Proactive Self-Report Discount:**
   - The revenue-tier upgrade obligation applies during the **active 12-month update period plus 12 months thereafter** (renewing by 12 months whenever optional update maintenance is extended; shipping regular patches with an unchanged NyzNet binary does **not** extend the window). Licensees review thresholds once per year.
   - If a licensed product crosses into a higher LTM tier during this window, **100% of previously paid license fees are credited** toward the upgrade (0% royalties remain unchanged). Licensees who **proactively self-report within 30 days** receive an additional **15% Self-Report Discount** on the remaining upgrade difference.
5. **Optional Zero-Upfront Revenue-Share (Available on Request):**
   - For pre-launch indie teams with tight upfront budgets, NYEO optionally offers a **€0 upfront / 0.5% gross revenue share above €50,000**, strictly **capped at `2×` the regular tier fee** (0% permanently once capped, semi-annual store report). Contact `info@nyeo.eu` to request this option.

## 4. Strict Prohibitions (§§ 69c et seq. UrhG)
Without a valid Commercial License agreement, you **MUST NOT**:
- publicly provide, distribute, or offer NyzNet binaries or derived artifacts as a standalone SDK, VPN, tunnel, or competing library/product;
- patch, modify, reverse engineer, or decompile binaries, except solely to the extent mandatorily permitted by statutory law under **Sec. 69e German Copyright Act (UrhG) / EU Directive 2009/24/EC** for interoperability after prior written request to the Licensor;
- operate NyzNet as a hosted third-party relay or compression-as-a-service API;
- remove or obscure NYEO Digital copyright or commercial license headers.

## 5. Warranty, Liability Limitation, Governing Law & Exclusive Venue
1. For free local evaluation, the statutory liability limitations for gratuitous transfer under **§§ 521 et seq. German Civil Code (BGB)** apply (liability solely for intent, gross negligence, injury to life/body/health, and mandatory statutory liability). Commercial licenses are additionally governed by the respective written license agreements.
2. This Agreement is governed exclusively by the **laws of the Federal Republic of Germany**, excluding the UN Convention on Contracts for the International Sale of Goods (UN CISG).
3. Exclusive venue (where legally permissible) is **Papenburg, Germany**.
