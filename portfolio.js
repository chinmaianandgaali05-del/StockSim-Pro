import { escapeHtml, formatMoney, displayFromInr } from "./ui.js";

export class Portfolio {
  constructor({ walletInr, holdings, realizedPnLInr }) {
    this.walletInr = Number(walletInr) || 0;
    this.holdings = holdings && typeof holdings === "object" ? holdings : {};
    this.realizedPnLInr = Number(realizedPnLInr) || 0;
  }

  holdingRows() {
    return Object.entries(this.holdings)
      .map(([symbol, h]) => ({
        symbol,
        qty: Number(h?.qty) || 0,
        avgPriceInr: Number(h?.avgPriceInr) || 0,
      }))
      .filter((r) => r.qty > 0);
  }

  investedInr() {
    return this.holdingRows().reduce((sum, r) => sum + r.qty * r.avgPriceInr, 0);
  }
}

export function renderPortfolioPage({ user, displayCurrency = "INR", quotesBySymbol = {}, stockNameBySymbol }) {
  const p = new Portfolio(user || {});
  const rows = p.holdingRows();

  const investedInr = rows.reduce((sum, r) => sum + r.qty * r.avgPriceInr, 0);
  const currentInr = rows.reduce((sum, r) => {
    const q = quotesBySymbol[r.symbol];
    const px = Number(q?.priceInr);
    return sum + r.qty * (Number.isFinite(px) && px > 0 ? px : r.avgPriceInr);
  }, 0);
  const unrealInr = currentInr - investedInr;
  const unrealPct = investedInr > 0 ? (unrealInr / investedInr) * 100 : 0;

  const walletDisp = displayFromInr(p.walletInr, displayCurrency);
  const investedDisp = displayFromInr(investedInr, displayCurrency);
  const currentDisp = displayFromInr(currentInr, displayCurrency);
  const unrealDisp = displayFromInr(unrealInr, displayCurrency);
  const realizedDisp = displayFromInr(p.realizedPnLInr, displayCurrency);

  const pnlColor = unrealInr >= 0 ? "text-emerald-200" : "text-rose-200";
  const pnlBg = unrealInr >= 0 ? "bg-emerald-950/25 border-emerald-900/30" : "bg-rose-950/25 border-rose-900/30";

  const list = rows
    .map((r) => {
      const q = quotesBySymbol[r.symbol];
      const liveInr = Number(q?.priceInr);
      const liveSafe = Number.isFinite(liveInr) && liveInr > 0 ? liveInr : r.avgPriceInr;
      const investedRow = r.qty * r.avgPriceInr;
      const currentRow = r.qty * liveSafe;
      const pnlRow = currentRow - investedRow;
      const pnlPctRow = investedRow > 0 ? (pnlRow / investedRow) * 100 : 0;
      const name = typeof stockNameBySymbol === "function" ? stockNameBySymbol(r.symbol) : r.symbol;

      const liveDisp = displayFromInr(liveSafe, displayCurrency);
      const currentRowDisp = displayFromInr(currentRow, displayCurrency);
      const investedRowDisp = displayFromInr(investedRow, displayCurrency);
      const pnlRowDisp = displayFromInr(pnlRow, displayCurrency);

      const c = pnlRow >= 0 ? "text-emerald-200" : "text-rose-200";

      return `
        <div class="rounded-2xl border border-slate-800/70 bg-slate-900/20 p-4">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="min-w-0">
              <div class="truncate text-sm font-semibold">${escapeHtml(name)}</div>
              <div class="mt-1 text-xs text-slate-400">${escapeHtml(r.symbol)} · Qty ${r.qty.toFixed(4)} · Avg ${formatMoney(displayFromInr(r.avgPriceInr, displayCurrency), displayCurrency)}</div>
            </div>
            <div class="text-right">
              <div class="text-sm font-bold">${formatMoney(currentRowDisp, displayCurrency)}</div>
              <div class="mt-0.5 text-xs text-slate-400">Live ${formatMoney(liveDisp, displayCurrency)}</div>
            </div>
          </div>
          <div class="mt-3 grid grid-cols-2 gap-3 text-xs">
            <div class="rounded-xl border border-slate-800 bg-slate-950/30 p-3">
              <div class="text-slate-400">Invested</div>
              <div class="mt-1 text-sm font-semibold">${formatMoney(investedRowDisp, displayCurrency)}</div>
            </div>
            <div class="rounded-xl border border-slate-800 bg-slate-950/30 p-3">
              <div class="text-slate-400">P/L</div>
              <div class="mt-1 text-sm font-semibold ${c}">
                ${formatMoney(pnlRowDisp, displayCurrency)} (${pnlPctRow.toFixed(2)}%)
              </div>
            </div>
          </div>
        </div>
      `;
    })
    .join("");

  return `
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div>
        <div class="text-2xl font-bold">Portfolio</div>
        <div class="mt-1 text-sm text-slate-400">Holdings, live value, and P/L.</div>
      </div>
      <div class="rounded-2xl border border-slate-800/70 bg-slate-900/30 px-4 py-3 text-right">
        <div class="text-[11px] uppercase tracking-wider text-slate-400">Wallet</div>
        <div class="text-lg font-bold">${formatMoney(walletDisp, displayCurrency)}</div>
      </div>
    </div>

    <div class="mt-6 grid gap-4 md:grid-cols-4">
      <div class="rounded-2xl border border-slate-800/70 bg-slate-900/20 p-4">
        <div class="text-[11px] uppercase tracking-wider text-slate-400">Invested</div>
        <div class="mt-1 text-xl font-bold">${formatMoney(investedDisp, displayCurrency)}</div>
      </div>
      <div class="rounded-2xl border border-slate-800/70 bg-slate-900/20 p-4">
        <div class="text-[11px] uppercase tracking-wider text-slate-400">Current value</div>
        <div class="mt-1 text-xl font-bold">${formatMoney(currentDisp, displayCurrency)}</div>
      </div>
      <div class="rounded-2xl border ${pnlBg} p-4">
        <div class="text-[11px] uppercase tracking-wider text-slate-300/90">Unrealized P/L</div>
        <div class="mt-1 text-xl font-bold ${pnlColor}">${formatMoney(unrealDisp, displayCurrency)}</div>
        <div class="mt-1 text-xs text-slate-400">${unrealPct.toFixed(2)}%</div>
      </div>
      <div class="rounded-2xl border border-slate-800/70 bg-slate-900/20 p-4">
        <div class="text-[11px] uppercase tracking-wider text-slate-400">Realized P/L</div>
        <div class="mt-1 text-xl font-bold">${formatMoney(realizedDisp, displayCurrency)}</div>
      </div>
    </div>

    <div class="mt-6">
      <div class="text-sm font-semibold">Holdings</div>
      <div class="mt-3 grid gap-3">
        ${
          rows.length
            ? list
            : `<div class="rounded-2xl border border-slate-800/70 bg-slate-900/20 p-10 text-center text-slate-300">
                <div class="text-4xl">📈</div>
                <div class="mt-3 text-sm font-semibold">No holdings yet</div>
                <div class="mt-1 text-xs text-slate-400">Open any stock and place a buy order.</div>
              </div>`
        }
      </div>
    </div>
  `;
}

