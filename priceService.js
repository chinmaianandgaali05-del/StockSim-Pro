import { getSettings } from "./storage.js";

export class PriceCache {
  constructor(ttlMs = 60000) {
    this.ttlMs = ttlMs;
    this.map = new Map();
  }
  get(key) {
    const hit = this.map.get(key);
    if (!hit) return null;
    if (Date.now() - hit.at > this.ttlMs) {
      this.map.delete(key);
      return null;
    }
    return hit.value;
  }
  set(key, value) {
    this.map.set(key, { at: Date.now(), value });
    return value;
  }
  clear() {
    this.map.clear();
  }
}

const quoteCache = new PriceCache(60000);
const seriesCache = new PriceCache(60000);

let stockBySymbol = null; // optional lookup for currency hints

export function setStockLookup(fn) {
  stockBySymbol = typeof fn === "function" ? fn : null;
}

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getCurrencyHint(symbol) {
  const meta = stockBySymbol ? stockBySymbol(symbol) : null;
  const c = meta?.currency === "USD" ? "USD" : "INR";
  return { currency: c, meta };
}

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function toInr(price, currency) {
  const n = Number(price);
  if (!Number.isFinite(n) || n <= 0) return null;
  if (currency === "USD") return n * 83;
  return n;
}

function formatDateYYYYMMDD(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function mockBaseInr(symbol, currency) {
  const seed = hashString(symbol);
  if (currency === "USD") {
    const baseUsd = 15 + ((seed % 65000) / 100); // 15..665
    return baseUsd * 83;
  }
  return 60 + ((seed % 340000) / 100); // 60..3460
}

function mockQuote(symbol) {
  const { currency } = getCurrencyHint(symbol);
  const base = mockBaseInr(symbol, currency);
  const timeBucket = Math.floor(Date.now() / 25000);
  const seed = hashString(`${symbol}:${timeBucket}`);
  const rnd = mulberry32(seed);
  const wigglePct = (rnd() - 0.5) * 0.012; // +/- 0.6%
  const priceInr = clamp(base * (1 + wigglePct), base * 0.75, base * 1.35);
  const changePct = wigglePct * 100;
  const changeInr = priceInr - base;
  return {
    ok: true,
    symbol,
    priceInr,
    changePct,
    changeInr,
    at: Date.now(),
    source: "mock",
  };
}

function mockSeries30(symbol) {
  const { currency } = getCurrencyHint(symbol);
  const base = mockBaseInr(symbol, currency);
  const out = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const date = formatDateYYYYMMDD(d);
    const seed = hashString(`${symbol}:${date}`);
    const rnd = mulberry32(seed);
    const drift = (rnd() - 0.5) * 0.04; // +/- 2%
    const closeInr = clamp(base * (1 + drift), base * 0.6, base * 1.6);
    out.push({ date, closeInr });
  }
  return { ok: true, symbol, series: out, source: "mock" };
}

async function fetchJson(url, timeoutMs = 9000) {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return { ok: false, status: res.status, json: null };
    const json = await res.json();
    return { ok: true, status: res.status, json };
  } catch {
    return { ok: false, status: 0, json: null };
  } finally {
    clearTimeout(t);
  }
}

async function tryTwelveDataQuote(symbol, apiKey) {
  const url = `https://api.twelvedata.com/quote?symbol=${encodeURIComponent(symbol)}&apikey=${encodeURIComponent(apiKey)}`;
  const r = await fetchJson(url);
  if (!r.ok || !r.json) return null;
  if (r.json.status === "error") return null;
  const priceRaw = r.json.close ?? r.json.price ?? r.json.last ?? r.json.open;
  const percentRaw = r.json.percent_change ?? r.json.change_percent;
  const currency = (r.json.currency || "").toUpperCase() === "USD" ? "USD" : getCurrencyHint(symbol).currency;
  const priceInr = toInr(priceRaw, currency);
  if (!priceInr) return null;
  const changePct = Number(percentRaw);
  return {
    ok: true,
    symbol,
    priceInr,
    changePct: Number.isFinite(changePct) ? changePct : 0,
    changeInr: 0,
    at: Date.now(),
    source: "twelve_data",
  };
}

async function tryAlphaVantageQuote(symbol, apiKey) {
  const url = `https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol=${encodeURIComponent(symbol)}&apikey=${encodeURIComponent(apiKey)}`;
  const r = await fetchJson(url);
  if (!r.ok || !r.json) return null;
  const q = r.json["Global Quote"];
  if (!q || typeof q !== "object") return null;
  const price = q["05. price"];
  const changePercent = q["10. change percent"];
  const { currency } = getCurrencyHint(symbol);
  const priceInr = toInr(price, currency);
  if (!priceInr) return null;
  const cp = Number(String(changePercent || "").replace("%", ""));
  return {
    ok: true,
    symbol,
    priceInr,
    changePct: Number.isFinite(cp) ? cp : 0,
    changeInr: 0,
    at: Date.now(),
    source: "alpha_vantage",
  };
}

async function tryTwelveDataSeries(symbol, apiKey) {
  const url = `https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(symbol)}&interval=1day&outputsize=30&apikey=${encodeURIComponent(apiKey)}`;
  const r = await fetchJson(url);
  if (!r.ok || !r.json) return null;
  if (r.json.status === "error") return null;
  const values = Array.isArray(r.json.values) ? r.json.values : null;
  if (!values || !values.length) return null;
  const currency = (r.json.currency || "").toUpperCase() === "USD" ? "USD" : getCurrencyHint(symbol).currency;
  const series = values
    .slice()
    .reverse()
    .map((v) => {
      const date = String(v.datetime || v.date || "").slice(0, 10);
      const closeInr = toInr(v.close, currency);
      return closeInr && date ? { date, closeInr } : null;
    })
    .filter(Boolean);
  if (!series.length) return null;
  return { ok: true, symbol, series, source: "twelve_data" };
}

async function tryAlphaVantageSeries(symbol, apiKey) {
  const url = `https://www.alphavantage.co/query?function=TIME_SERIES_DAILY_ADJUSTED&symbol=${encodeURIComponent(symbol)}&outputsize=compact&apikey=${encodeURIComponent(apiKey)}`;
  const r = await fetchJson(url, 10000);
  if (!r.ok || !r.json) return null;
  const ts = r.json["Time Series (Daily)"];
  if (!ts || typeof ts !== "object") return null;
  const { currency } = getCurrencyHint(symbol);
  const series = Object.entries(ts)
    .slice(0, 30)
    .reverse()
    .map(([date, v]) => {
      const close = v?.["4. close"] ?? v?.["5. adjusted close"];
      const closeInr = toInr(close, currency);
      return closeInr ? { date, closeInr } : null;
    })
    .filter(Boolean);
  if (!series.length) return null;
  return { ok: true, symbol, series, source: "alpha_vantage" };
}

export async function getQuote(symbol, { allowNetwork = true } = {}) {
  const s = String(symbol || "").trim();
  if (!s) return { ok: false, symbol: "", priceInr: 0, source: "none" };
  const cached = quoteCache.get(`q:${s}`);
  if (cached) return cached;

  const { apiKey } = getSettings();
  if (allowNetwork && apiKey) {
    const td = await tryTwelveDataQuote(s, apiKey);
    if (td) return quoteCache.set(`q:${s}`, td);
    const av = await tryAlphaVantageQuote(s, apiKey);
    if (av) return quoteCache.set(`q:${s}`, av);
  }
  return quoteCache.set(`q:${s}`, mockQuote(s));
}

export async function getTimeSeries30(symbol, { allowNetwork = true } = {}) {
  const s = String(symbol || "").trim();
  if (!s) return { ok: false, symbol: "", series: [], source: "none" };
  const cached = seriesCache.get(`s:${s}`);
  if (cached) return cached;

  const { apiKey } = getSettings();
  if (allowNetwork && apiKey) {
    const td = await tryTwelveDataSeries(s, apiKey);
    if (td) return seriesCache.set(`s:${s}`, td);
    const av = await tryAlphaVantageSeries(s, apiKey);
    if (av) return seriesCache.set(`s:${s}`, av);
  }
  return seriesCache.set(`s:${s}`, mockSeries30(s));
}

async function runPool(items, worker, concurrency = 6) {
  const arr = Array.from(new Set(items)).filter(Boolean);
  const results = [];
  let i = 0;
  const runners = Array.from({ length: Math.max(1, concurrency) }, async () => {
    while (i < arr.length) {
      const idx = i++;
      try {
        results[idx] = await worker(arr[idx]);
      } catch {
        results[idx] = null;
      }
    }
  });
  await Promise.all(runners);
  return results.filter(Boolean);
}

export async function prefetchQuotes(symbols, { concurrency = 6 } = {}) {
  return runPool(symbols, (sym) => getQuote(sym, { allowNetwork: true }), concurrency);
}

