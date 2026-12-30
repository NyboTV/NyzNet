const ext = globalThis.browser ?? globalThis.chrome;
const modeBadge = document.getElementById("modeBadge");
const savedVal = document.getElementById("savedVal");
const ratioVal = document.getElementById("ratioVal");
const countVal = document.getElementById("countVal");
const urlInput = document.getElementById("urlInput");
const downloadBtn = document.getElementById("downloadBtn");
const multiChunkToggle = document.getElementById("multiChunkToggle");
const autoInterceptToggle = document.getElementById("autoInterceptToggle");
const relayUrlInput = document.getElementById("relayUrlInput");
const relayTokenInput = document.getElementById("relayTokenInput");
const saveRelayBtn = document.getElementById("saveRelayBtn");
const resetStatsBtn = document.getElementById("resetStatsBtn");
const msgEl = document.getElementById("msg");

function fmtBytes(n) {
  if (!n) return "0 B";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KiB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MiB`;
}

async function refresh() {
  const res = await ext.runtime.sendMessage({ type: "nyznet:status" });
  if (res?.agent?.ok) {
    modeBadge.textContent = "Agent + WASM";
    modeBadge.className = "badge agent";
  } else {
    modeBadge.textContent = "WASM Ready";
    modeBadge.className = "badge wasm";
  }
  const s = res?.stats || {};
  savedVal.textContent = fmtBytes(s.totalSavedBytes || 0);
  ratioVal.textContent = `${Number(s.lastRatio || 1).toFixed(2)}x`;
  countVal.textContent = String(s.transferCount || 0);
  if (multiChunkToggle) {
    multiChunkToggle.checked = s.multiChunkEnabled !== false;
  }
  if (autoInterceptToggle) {
    autoInterceptToggle.checked = Boolean(s.autoInterceptEnabled);
  }
  if (relayUrlInput && document.activeElement !== relayUrlInput) {
    relayUrlInput.value = s.relayUrl || "";
  }
  if (relayTokenInput && document.activeElement !== relayTokenInput) {
    relayTokenInput.value = s.relayToken || "";
  }
}

if (saveRelayBtn) {
  saveRelayBtn.addEventListener("click", async () => {
    const relayUrl = (relayUrlInput?.value || "").trim();
    const relayToken = (relayTokenInput?.value || "").trim();
    if (relayUrl && !(relayUrl.startsWith("http://") || relayUrl.startsWith("https://"))) {
      msgEl.textContent = "Relay URL must start with http:// or https://";
      return;
    }
    await ext.runtime.sendMessage({
      type: "nyznet:set-relay",
      relayUrl,
      relayToken,
    });
    msgEl.textContent = relayUrl
      ? "Personal relay saved (Steam/YouTube auto-bypassed)."
      : "Personal relay cleared (direct mode).";
  });
}

if (multiChunkToggle) {
  multiChunkToggle.addEventListener("change", async () => {
    const enabled = multiChunkToggle.checked;
    await ext.runtime.sendMessage({
      type: "nyznet:set-config",
      multiChunkEnabled: enabled,
      multiChunkConns: 4,
      autoInterceptEnabled: Boolean(autoInterceptToggle?.checked),
    });
    msgEl.textContent = enabled
      ? "Multi-channel enabled (auto, optional)."
      : "Multi-channel disabled (single stream).";
  });
}

if (autoInterceptToggle) {
  autoInterceptToggle.addEventListener("change", async () => {
    const autoOn = autoInterceptToggle.checked;
    await ext.runtime.sendMessage({
      type: "nyznet:set-config",
      multiChunkEnabled: Boolean(multiChunkToggle?.checked),
      multiChunkConns: 4,
      autoInterceptEnabled: autoOn,
    });
    msgEl.textContent = autoOn
      ? "Auto-accelerate ON (public links only)."
      : "Auto-accelerate OFF (right-click mode).";
  });
}

if (resetStatsBtn) {
  resetStatsBtn.addEventListener("click", async () => {
    await ext.runtime.sendMessage({ type: "nyznet:reset-stats" });
    msgEl.textContent = "Stats reset.";
    await refresh();
  });
}

downloadBtn.addEventListener("click", async () => {
  const url = urlInput.value.trim();
  if (!(url.startsWith("http://") || url.startsWith("https://"))) {
    msgEl.textContent = "Enter a valid http:// or https:// URL.";
    return;
  }
  msgEl.textContent = "Negotiating NyzNet...";
  const res = await ext.runtime.sendMessage({ type: "nyznet:download", url });
  if (res?.ok) {
    msgEl.textContent = `${res.filename}: ${res.mode}, ${Number(res.ratio).toFixed(2)}x (SHA-256 OK)`;
    urlInput.value = "";
    await refresh();
  } else {
    msgEl.textContent = `Error: ${res?.error || "failed"}`;
  }
});

refresh();
