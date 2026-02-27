import { INDIAN_STOCKS } from "./indianStocks.esm.js";
import { FOREIGN_STOCKS } from "./foreignStocks.esm.js";

export const STOCKS = Object.freeze([...INDIAN_STOCKS, ...FOREIGN_STOCKS]);

const bySymbol = new Map(STOCKS.map((s) => [s.symbol, s]));

export function getStockBySymbol(symbol) {
  return bySymbol.get(symbol) || null;
}

export function stockNameBySymbol(symbol) {
  return getStockBySymbol(symbol)?.name || symbol;
}

export function searchStocks({ query = "", country = "ALL" } = {}) {
  const q = String(query || "").trim().toLowerCase();
  const c = country === "India" || country === "Foreign" ? country : "ALL";
  return STOCKS.filter((s) => {
    const okCountry = c === "ALL" ? true : s.country === c;
    if (!okCountry) return false;
    if (!q) return true;
    return (
      String(s.symbol).toLowerCase().includes(q) ||
      String(s.name).toLowerCase().includes(q) ||
      String(s.sector).toLowerCase().includes(q)
    );
  });
}

export function topSectors() {
  const counts = STOCKS.reduce((acc, s) => {
    acc[s.sector] = (acc[s.sector] || 0) + 1;
    return acc;
  }, {});
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([sector]) => sector);
}

