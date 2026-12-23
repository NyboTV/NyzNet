const ext = globalThis.browser ?? globalThis.chrome;
const modeBadge = document.getElementById("modeBadge");
const savedVal = document.getElementById("savedVal");
const ratioVal = document.getElementById("ratioVal");
const countVal = document.getElementById("countVal");
const urlInput = document.getElementById("urlInput");
const downloadBtn = document.getElementById("downloadBtn");
const multiChunkToggle = document.getElementById("multiChunkToggle");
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
}

if (multiChunkToggle) {
  multiChunkToggle.addEventListener("change", async () => {
    const enabled = multiChunkToggle.checked;
    await ext.runtime.sendMessage({
      type: "nyznet:set-config",
      multiChunkEnabled: enabled,
      multiChunkConns: 4,
    });
    msgEl.textContent = enabled
      ? "Multi-channel enabled (auto, optional)."
      : "Multi-channel disabled (single stream).";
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
