import { qs } from "./ui.js";

let activeChart = null;

function chartAvailable() {
  return typeof window !== "undefined" && typeof window.Chart === "function";
}

export function destroyActiveChart() {
  if (activeChart && typeof activeChart.destroy === "function") {
    activeChart.destroy();
  }
  activeChart = null;
}

export function render30DayChart({ canvasId = "priceChart", series = [], currencyLabel = "" } = {}) {
  const canvas = qs(`#${canvasId}`);
  if (!canvas) return { ok: false, error: "Missing canvas." };

  destroyActiveChart();

  const host = canvas.parentElement;
  if (!chartAvailable()) {
    if (host) host.innerHTML = `<div class="rounded-xl border border-slate-800 bg-slate-950/30 p-4 text-sm text-slate-300">Chart.js not available.</div>`;
    return { ok: false, error: "Chart.js not available." };
  }

  const pts = Array.isArray(series) ? series : [];
  if (!pts.length) {
    if (host) host.innerHTML = `<div class="rounded-xl border border-slate-800 bg-slate-950/30 p-4 text-sm text-slate-300">No chart data available (using fallback pricing).</div>`;
    return { ok: true, empty: true };
  }

  const labels = pts.map((p) => p.date);
  const data = pts.map((p) => p.close);

  const ctx = canvas.getContext("2d");
  if (!ctx) return { ok: false, error: "Canvas context unavailable." };

  activeChart = new window.Chart(ctx, {
    type: "line",
    data: {
      labels,
      datasets: [
        {
          label: currencyLabel ? `Close (${currencyLabel})` : "Close",
          data,
          tension: 0.25,
          borderColor: "rgba(34,211,238,0.95)",
          backgroundColor: "rgba(34,211,238,0.12)",
          pointRadius: 0,
          borderWidth: 2,
          fill: true,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: { mode: "index", intersect: false },
      },
      scales: {
        x: {
          grid: { color: "rgba(148,163,184,0.08)" },
          ticks: { color: "rgba(226,232,240,0.75)", maxTicksLimit: 6 },
        },
        y: {
          grid: { color: "rgba(148,163,184,0.10)" },
          ticks: { color: "rgba(226,232,240,0.75)" },
        },
      },
      interaction: { mode: "index", intersect: false },
    },
  });

  return { ok: true };
}

