import { getCurrentUser, isAuthed, login, logout, signup, updateCurrentUser } from "./auth.js";
import { buildHash, getRoute, navigate, startRouter } from "./router.js";
import { getSettings } from "./storage.js";
import { render30DayChart } from "./chartService.js";
import { prefetchQuotes, getQuote, getTimeSeries30, setStockLookup } from "./priceService.js";
import { getStockBySymbol, searchStocks, stockNameBySymbol, STOCKS, topSectors } from "./stocksData.js";
import { renderPortfolioPage } from "./portfolio.js";
import { Order, renderOrdersPage } from "./orders.js";
import { renderSettingsPage, wireSettingsPage } from "./settings.js";
import {
  displayFromInr,
  escapeHtml,
  formatMoney,
  inrFromDisplay,
  mountPage,
  qs,
  qsa,
  setBanner,
  setNavActive,
  setSessionHeader,
  setSidebarOpen,
  toast,
  wireMobileNav,
  wireOverlayCloseForMobileNav,
} from "./ui.js";

setStockLookup(getStockBySymbol);

const state = {
  user: null,
  settings: getSettings(),
  quotesBySymbol: {},
  ui: {
    query: "",
    country: "ALL",
    sector: "ALL",
  },
  selectedSymbol: null,
  priceLoopId: null,
};

function cssEscape(value) {
  const s = String(value ?? "");
  if (window.CSS && typeof window.CSS.escape === "function") return window.CSS.escape(s);
  return s.replaceAll('"', '\\"');
}

function ensureUserLoaded() {
  state.user = getCurrentUser();
  state.settings = getSettings();
}

function setAuthedShell(authed) {
  const sidebar = qs("#sidebar");
  const logoutBtn = qs("#logoutBtn");
  const isMobile = window.matchMedia("(max-width: 767px)").matches;
  if (sidebar) {
    if (authed) {
      sidebar.classList.remove("hidden");
      if (isMobile) setSidebarOpen(false);
    } else {
      sidebar.classList.add("hidden");
    }
  }
  if (logoutBtn) logoutBtn.classList.toggle("hidden", !authed);
}

function updateHeader() {
  const s = state.settings;
  const u = state.user;
  const walletDisp = u ? formatMoney(displayFromInr(u.walletInr, s.currency), s.currency) : "—";
  setSessionHeader({ user: u, walletText: walletDisp });
}

function wireGlobalHandlers() {
  wireMobileNav();
  wireOverlayCloseForMobileNav();

  const logoutBtn = qs("#logoutBtn");
  logoutBtn?.addEventListener("click", () => {
    logout();
    state.user = null;
    state.selectedSymbol = null;
    stopPriceLoop();
    toast({ title: "Logged out", message: "Session cleared.", variant: "success" });
    navigate("/login");
  });
}

function renderLoginPage() {
  mountPage(`
    <div class="mx-auto max-w-md">
      <div class="rounded-3xl border border-slate-800/70 bg-slate-900/30 p-6 shadow-glow">
        <div class="flex items-center gap-3">
          <div class="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-brand-400 to-brand-600 text-slate-950 font-black">S</div>
          <div>
            <div class="text-lg font-bold">Login</div>
            <div class="text-xs text-slate-400">Demo-only auth (LocalStorage)</div>
          </div>
        </div>

        <form id="loginForm" class="mt-6 grid gap-3">
          <label class="grid gap-1">
            <span class="text-xs text-slate-400">Email</span>
            <input id="email" type="email" required class="rounded-xl border border-slate-800 bg-slate-950/40 px-4 py-3 text-sm outline-none focus:border-brand-500/60" placeholder="you@example.com" />
          </label>
          <label class="grid gap-1">
            <span class="text-xs text-slate-400">Password</span>
            <input id="password" type="password" minlength="6" required class="rounded-xl border border-slate-800 bg-slate-950/40 px-4 py-3 text-sm outline-none focus:border-brand-500/60" placeholder="••••••" />
          </label>
          <button class="mt-2 rounded-xl bg-brand-500 px-4 py-3 text-sm font-bold text-slate-950 hover:bg-brand-400">Login</button>
          <div class="text-xs text-slate-400">No account? <a class="font-semibold text-brand-300 hover:underline" href="#/signup">Sign up</a></div>
          <div class="mt-2 rounded-2xl border border-slate-800/70 bg-slate-950/30 p-3 text-xs text-slate-300">
            <span class="font-semibold">Disclaimer:</span> Not production secure. Passwords stored in LocalStorage (demo).
          </div>
        </form>
      </div>
    </div>
  `);

  qs("#loginForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const email = qs("#email")?.value;
    const password = qs("#password")?.value;
    const res = login({ email, password });
    if (!res.ok) {
      toast({ title: "Login failed", message: res.error, variant: "error" });
      return;
    }
    ensureUserLoaded();
    toast({ title: "Welcome", message: `Logged in as ${res.user.name}.`, variant: "success" });
    navigate("/dashboard");
  });
}

function renderSignupPage() {
  mountPage(`
    <div class="mx-auto max-w-md">
      <div class="rounded-3xl border border-slate-800/70 bg-slate-900/30 p-6 shadow-glow">
        <div class="flex items-center gap-3">
          <div class="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-brand-400 to-brand-600 text-slate-950 font-black">S</div>
          <div>
            <div class="text-lg font-bold">Sign up</div>
            <div class="text-xs text-slate-400">Create your demo trading account</div>
          </div>
        </div>

        <form id="signupForm" class="mt-6 grid gap-3">
          <label class="grid gap-1">
            <span class="text-xs text-slate-400">Full name</span>
            <input id="name" type="text" minlength="2" required class="rounded-xl border border-slate-800 bg-slate-950/40 px-4 py-3 text-sm outline-none focus:border-brand-500/60" placeholder="Your name" />
          </label>
          <label class="grid gap-1">
            <span class="text-xs text-slate-400">Email</span>
            <input id="email" type="email" required class="rounded-xl border border-slate-800 bg-slate-950/40 px-4 py-3 text-sm outline-none focus:border-brand-500/60" placeholder="you@example.com" />
          </label>
          <label class="grid gap-1">
            <span class="text-xs text-slate-400">Password</span>
            <input id="password" type="password" minlength="6" required class="rounded-xl border border-slate-800 bg-slate-950/40 px-4 py-3 text-sm outline-none focus:border-brand-500/60" placeholder="At least 6 characters" />
          </label>
          <button class="mt-2 rounded-xl bg-brand-500 px-4 py-3 text-sm font-bold text-slate-950 hover:bg-brand-400">Create account</button>
          <div class="text-xs text-slate-400">Already have an account? <a class="font-semibold text-brand-300 hover:underline" href="#/login">Login</a></div>
        </form>
      </div>
    </div>
  `);

  qs("#signupForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = qs("#name")?.value;
    const email = qs("#email")?.value;
    const password = qs("#password")?.value;
    const res = signup({ name, email, password });
    if (!res.ok) {
      toast({ title: "Signup failed", message: res.error, variant: "error" });
      return;
    }
    ensureUserLoaded();
    toast({ title: "Account created", message: `Welcome, ${res.user.name}.`, variant: "success" });
    navigate("/dashboard");
  });
}

function renderDashboardPage() {
  const sectors = ["ALL", ...topSectors()];
  const { query, country, sector } = state.ui;
  const filtered = searchStocks({ query, country }).filter((s) => (sector === "ALL" ? true : s.sector === sector));

  const cards = filtered
    .map((s) => {
      const quote = state.quotesBySymbol[s.symbol];
      const priceInr = Number(quote?.priceInr);
      const okPrice = Number.isFinite(priceInr) && priceInr > 0;
      const disp = okPrice ? formatMoney(displayFromInr(priceInr, state.settings.currency), state.settings.currency) : "—";
      const changePct = Number(quote?.changePct);
      const changeText = Number.isFinite(changePct) ? `${changePct >= 0 ? "+" : ""}${changePct.toFixed(2)}%` : "";
      const changeCls = Number.isFinite(changePct) ? (changePct >= 0 ? "text-emerald-200" : "text-rose-200") : "text-slate-400";
      const badge = s.country === "India" ? "bg-emerald-950/30 border-emerald-900/30 text-emerald-100" : "bg-sky-950/25 border-sky-900/30 text-sky-100";
      return `
        <button data-stock-card data-symbol="${escapeHtml(s.symbol)}" class="text-left rounded-2xl border border-slate-800/70 bg-slate-900/20 p-4 hover:bg-slate-900/35">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <div class="truncate text-sm font-semibold">${escapeHtml(s.name)}</div>
              <div class="mt-1 text-xs text-slate-400">${escapeHtml(s.symbol)} · ${escapeHtml(s.sector)}</div>
            </div>
            <span class="shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-bold ${badge}">${escapeHtml(s.country)}</span>
          </div>
          <div class="mt-3 flex items-end justify-between gap-3">
            <div class="text-lg font-bold" data-price="${escapeHtml(s.symbol)}">${escapeHtml(disp)}</div>
            <div class="text-xs font-semibold ${changeCls}" data-change="${escapeHtml(s.symbol)}">${escapeHtml(changeText)}</div>
          </div>
        </button>
      `;
    })
    .join("");

  mountPage(`
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div>
        <div class="text-2xl font-bold">Dashboard</div>
        <div class="mt-1 text-sm text-slate-400">Browse all <span class="font-semibold text-slate-200">250</span> stocks.</div>
        <div id="dashLoading" class="mt-1 text-xs text-slate-400">Loading prices…</div>
      </div>
      <div class="rounded-2xl border border-slate-800/70 bg-slate-900/30 px-4 py-3 text-right">
        <div class="text-[11px] uppercase tracking-wider text-slate-400">Market refresh</div>
        <div class="text-sm font-semibold">Every ~25 seconds</div>
      </div>
    </div>

    <div class="mt-6 grid gap-3 md:grid-cols-4">
      <label class="md:col-span-2 grid gap-1">
        <span class="text-xs text-slate-400">Search</span>
        <input id="q" value="${escapeHtml(query)}" placeholder="Symbol, name, sector..." class="rounded-xl border border-slate-800 bg-slate-950/40 px-4 py-3 text-sm outline-none focus:border-brand-500/60" />
      </label>
      <label class="grid gap-1">
        <span class="text-xs text-slate-400">Country</span>
        <select id="country" class="rounded-xl border border-slate-800 bg-slate-950/40 px-4 py-3 text-sm outline-none focus:border-brand-500/60">
          <option value="ALL" ${country === "ALL" ? "selected" : ""}>All</option>
          <option value="India" ${country === "India" ? "selected" : ""}>India</option>
          <option value="Foreign" ${country === "Foreign" ? "selected" : ""}>Foreign</option>
        </select>
      </label>
      <label class="grid gap-1">
        <span class="text-xs text-slate-400">Sector</span>
        <select id="sector" class="rounded-xl border border-slate-800 bg-slate-950/40 px-4 py-3 text-sm outline-none focus:border-brand-500/60">
          ${sectors.map((x) => `<option value="${escapeHtml(x)}" ${sector === x ? "selected" : ""}>${escapeHtml(x)}</option>`).join("")}
        </select>
      </label>
    </div>

    <div class="mt-2 text-xs text-slate-400">Tip: click any stock to open details and trade.</div>

    <div class="mt-6 grid gap-3 md:grid-cols-2">
      ${cards || `<div class="rounded-2xl border border-slate-800/70 bg-slate-900/20 p-8 text-center text-slate-300 md:col-span-2">No stocks found.</div>`}
    </div>
  `);

  qs("#q")?.addEventListener("input", (e) => {
    state.ui.query = e.target.value;
    renderDashboardPage();
    warmDashboardQuotes();
  });
  qs("#country")?.addEventListener("change", (e) => {
    state.ui.country = e.target.value;
    renderDashboardPage();
    warmDashboardQuotes();
  });
  qs("#sector")?.addEventListener("change", (e) => {
    state.ui.sector = e.target.value;
    renderDashboardPage();
    warmDashboardQuotes();
  });

  qsa("[data-stock-card]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const sym = btn.getAttribute("data-symbol");
      if (!sym) return;
      navigate(buildHash("/stock", { symbol: sym }));
    });
  });
}

async function warmDashboardQuotes() {
  const loading = qs("#dashLoading");
  if (loading) loading.textContent = "Loading prices…";
  const { query, country, sector } = state.ui;
  const filtered = searchStocks({ query, country }).filter((s) => (sector === "ALL" ? true : s.sector === sector));
  const symbols = filtered.map((s) => s.symbol);
  const quotes = await Promise.all(symbols.map((sym) => getQuote(sym, { allowNetwork: false })));
  quotes.forEach((q) => {
    if (q?.symbol) state.quotesBySymbol[q.symbol] = q;
  });
  updateDashboardPriceNodes(symbols);
  if (loading) loading.textContent = "Prices loaded (mock/cached).";
}

function updateDashboardPriceNodes(symbols) {
  symbols.forEach((sym) => {
    const q = state.quotesBySymbol[sym];
    if (!q) return;
    const priceNode = qs(`[data-price="${cssEscape(sym)}"]`);
    const changeNode = qs(`[data-change="${cssEscape(sym)}"]`);
    if (priceNode) {
      priceNode.textContent = formatMoney(displayFromInr(q.priceInr, state.settings.currency), state.settings.currency);
    }
    if (changeNode) {
      const cp = Number(q.changePct);
      changeNode.textContent = Number.isFinite(cp) ? `${cp >= 0 ? "+" : ""}${cp.toFixed(2)}%` : "";
      changeNode.className = `text-xs font-semibold ${Number.isFinite(cp) ? (cp >= 0 ? "text-emerald-200" : "text-rose-200") : "text-slate-400"}`;
    }
  });
}

async function renderStockPage(symbol) {
  const s = getStockBySymbol(symbol);
  if (!s) {
    mountPage(`<div class="rounded-2xl border border-slate-800/70 bg-slate-900/20 p-6">Unknown symbol.</div>`);
    return;
  }
  state.selectedSymbol = s.symbol;

  const holding = state.user?.holdings?.[s.symbol];
  const holdingQty = Number(holding?.qty) || 0;
  const holdingAvg = Number(holding?.avgPriceInr) || 0;

  const quote = state.quotesBySymbol[s.symbol] || (await getQuote(s.symbol, { allowNetwork: true }));
  state.quotesBySymbol[s.symbol] = quote;

  mountPage(`
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div class="min-w-0">
        <a class="text-xs text-slate-400 hover:underline" href="#/dashboard">← Back to Dashboard</a>
        <div class="mt-2 truncate text-2xl font-bold">${escapeHtml(s.name)}</div>
        <div class="mt-1 text-sm text-slate-400">${escapeHtml(s.symbol)} · ${escapeHtml(s.sector)} · ${escapeHtml(s.country)}</div>
      </div>
      <div class="rounded-2xl border border-slate-800/70 bg-slate-900/30 px-4 py-3 text-right">
        <div class="text-[11px] uppercase tracking-wider text-slate-400">Live price</div>
        <div id="livePrice" class="text-xl font-bold">Loading…</div>
        <div id="liveChange" class="text-xs font-semibold text-slate-400">Fetching quote…</div>
      </div>
    </div>

    <div class="mt-6 grid gap-5 lg:grid-cols-5">
      <section class="lg:col-span-3 rounded-2xl border border-slate-800/70 bg-slate-900/20 p-5">
        <div class="flex items-center justify-between gap-3">
          <div>
            <div class="text-sm font-semibold">Last 30 days</div>
            <div class="mt-1 text-xs text-slate-400">Closing prices</div>
          </div>
          <div id="chartSource" class="text-xs text-slate-400"></div>
        </div>
        <div class="mt-4 h-[320px] rounded-2xl border border-slate-800 bg-slate-950/30 p-3">
          <canvas id="priceChart" class="h-full w-full"></canvas>
        </div>
        <div id="chartHint" class="mt-2 text-xs text-slate-400">Loading chart…</div>
      </section>

      <section class="lg:col-span-2 grid gap-4">
        <div class="rounded-2xl border border-slate-800/70 bg-slate-900/20 p-5">
          <div class="text-sm font-semibold">Your holding</div>
          <div class="mt-2 grid grid-cols-2 gap-3 text-xs">
            <div class="rounded-xl border border-slate-800 bg-slate-950/30 p-3">
              <div class="text-slate-400">Quantity</div>
              <div id="holdingQty" class="mt-1 text-sm font-semibold">${holdingQty.toFixed(4)}</div>
            </div>
            <div class="rounded-xl border border-slate-800 bg-slate-950/30 p-3">
              <div class="text-slate-400">Avg buy</div>
              <div id="holdingAvg" class="mt-1 text-sm font-semibold">${formatMoney(displayFromInr(holdingAvg, state.settings.currency), state.settings.currency)}</div>
            </div>
          </div>
        </div>

        <div class="rounded-2xl border border-slate-800/70 bg-slate-900/20 p-5">
          <div class="text-sm font-semibold">Buy</div>
          <div class="mt-1 text-xs text-slate-400">Enter amount to invest.</div>
          <form id="buyForm" class="mt-4 grid gap-3">
            <input id="buyAmount" type="number" min="0" step="0.01" required class="rounded-xl border border-slate-800 bg-slate-950/40 px-4 py-3 text-sm outline-none focus:border-brand-500/60" placeholder="Amount" />
            <div id="buyHelp" class="text-xs text-slate-400"></div>
            <button class="rounded-xl bg-emerald-400 px-4 py-3 text-sm font-bold text-slate-950 hover:bg-emerald-300">Buy</button>
          </form>
        </div>

        <div class="rounded-2xl border border-slate-800/70 bg-slate-900/20 p-5">
          <div class="text-sm font-semibold">Sell</div>
          <div class="mt-1 text-xs text-slate-400">Enter quantity to sell.</div>
          <form id="sellForm" class="mt-4 grid gap-3">
            <input id="sellQty" type="number" min="0" step="0.0001" required class="rounded-xl border border-slate-800 bg-slate-950/40 px-4 py-3 text-sm outline-none focus:border-brand-500/60" placeholder="Quantity" />
            <div id="sellHelp" class="text-xs text-slate-400"></div>
            <button class="rounded-xl bg-rose-400 px-4 py-3 text-sm font-bold text-slate-950 hover:bg-rose-300">Sell</button>
          </form>
        </div>
      </section>
    </div>
  `);

  updateLiveQuoteUI(s.symbol);
  wireTradeForms(s.symbol);
  await loadAndRenderChart(s.symbol);
}

function updateLiveQuoteUI(symbol) {
  const q = state.quotesBySymbol[symbol];
  if (!q) return;
  const livePrice = qs("#livePrice");
  const liveChange = qs("#liveChange");
  if (livePrice) {
    livePrice.textContent = formatMoney(displayFromInr(q.priceInr, state.settings.currency), state.settings.currency);
  }
  if (liveChange) {
    const cp = Number(q.changePct);
    const txt = Number.isFinite(cp) ? `${cp >= 0 ? "+" : ""}${cp.toFixed(2)}% · ${escapeHtml(q.source)}` : escapeHtml(q.source);
    liveChange.textContent = txt;
    liveChange.className = `text-xs font-semibold ${Number.isFinite(cp) ? (cp >= 0 ? "text-emerald-200" : "text-rose-200") : "text-slate-400"}`;
  }
}

async function loadAndRenderChart(symbol) {
  const out = await getTimeSeries30(symbol, { allowNetwork: true });
  const chartSource = qs("#chartSource");
  if (chartSource) chartSource.textContent = out?.source ? `Source: ${out.source}` : "";
  const series = (out?.series || []).map((p) => ({ date: p.date, close: displayFromInr(p.closeInr, state.settings.currency) }));
  render30DayChart({ canvasId: "priceChart", series, currencyLabel: state.settings.currency });
  const hint = qs("#chartHint");
  if (hint) hint.textContent = out?.source === "mock" ? "Live series unavailable → showing deterministic mock series." : "";
}

function wireTradeForms(symbol) {
  const buyAmount = qs("#buyAmount");
  const buyHelp = qs("#buyHelp");
  const sellQty = qs("#sellQty");
  const sellHelp = qs("#sellHelp");

  const recalcBuy = () => {
    const q = state.quotesBySymbol[symbol];
    const priceInr = Number(q?.priceInr);
    const amountDisp = Number(buyAmount?.value);
    if (!Number.isFinite(priceInr) || priceInr <= 0 || !Number.isFinite(amountDisp) || amountDisp <= 0) {
      if (buyHelp) buyHelp.textContent = "";
      return;
    }
    const amountInr = inrFromDisplay(amountDisp, state.settings.currency);
    const qty = amountInr / priceInr;
    if (buyHelp) buyHelp.textContent = `Estimated qty: ${qty.toFixed(4)} @ base price (INR).`;
  };

  const recalcSell = () => {
    const q = state.quotesBySymbol[symbol];
    const priceInr = Number(q?.priceInr);
    const qty = Number(sellQty?.value);
    if (!Number.isFinite(priceInr) || priceInr <= 0 || !Number.isFinite(qty) || qty <= 0) {
      if (sellHelp) sellHelp.textContent = "";
      return;
    }
    const valueInr = qty * priceInr;
    const disp = formatMoney(displayFromInr(valueInr, state.settings.currency), state.settings.currency);
    if (sellHelp) sellHelp.textContent = `Estimated value: ${disp}`;
  };

  buyAmount?.addEventListener("input", recalcBuy);
  sellQty?.addEventListener("input", recalcSell);

  qs("#buyForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const q = state.quotesBySymbol[symbol];
    const priceInr = Number(q?.priceInr);
    const amountDisp = Number(buyAmount?.value);
    if (!Number.isFinite(priceInr) || priceInr <= 0) return toast({ title: "Price unavailable", message: "Try again in a moment.", variant: "error" });
    if (!Number.isFinite(amountDisp) || amountDisp <= 0) return toast({ title: "Invalid amount", message: "Enter a positive amount.", variant: "error" });

    const amountInr = inrFromDisplay(amountDisp, state.settings.currency);
    const qty = amountInr / priceInr;
    if (!state.user) return toast({ title: "Not logged in", message: "Please login again.", variant: "error" });
    if (state.user.walletInr < amountInr) return toast({ title: "Insufficient wallet", message: "Not enough balance.", variant: "error" });
    const res = updateCurrentUser((u) => {
      const h = u.holdings?.[symbol] || { qty: 0, avgPriceInr: 0 };
      const oldQty = Number(h.qty) || 0;
      const oldAvg = Number(h.avgPriceInr) || 0;
      const newQty = oldQty + qty;
      const newAvg = newQty > 0 ? (oldQty * oldAvg + qty * priceInr) / newQty : 0;
      u.walletInr = u.walletInr - amountInr;
      u.holdings = { ...(u.holdings || {}), [symbol]: { qty: newQty, avgPriceInr: newAvg } };
      const order = Order.create({ symbol, side: "BUY", qty, priceInr });
      u.orders = Array.isArray(u.orders) ? [...u.orders, order] : [order];
      return u;
    });

    ensureUserLoaded();
    if (!res) return toast({ title: "Buy failed", message: "Please login again.", variant: "error" });

    toast({ title: "Buy placed", message: `${symbol} bought successfully.`, variant: "success" });
    if (buyAmount) buyAmount.value = "";
    updateHeader();
    refreshHoldingBox(symbol);
    warmWatchedQuotes();
  });

  qs("#sellForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const q = state.quotesBySymbol[symbol];
    const priceInr = Number(q?.priceInr);
    const qty = Number(sellQty?.value);
    if (!Number.isFinite(priceInr) || priceInr <= 0) return toast({ title: "Price unavailable", message: "Try again in a moment.", variant: "error" });
    if (!Number.isFinite(qty) || qty <= 0) return toast({ title: "Invalid quantity", message: "Enter a positive quantity.", variant: "error" });

    const holding = state.user?.holdings?.[symbol];
    const curQty = Number(holding?.qty) || 0;
    const avg = Number(holding?.avgPriceInr) || 0;
    if (qty > curQty) return toast({ title: "Oversell blocked", message: "You don't have enough quantity.", variant: "error" });

    updateCurrentUser((u) => {
      const h = u.holdings?.[symbol] || { qty: 0, avgPriceInr: 0 };
      const oldQty = Number(h.qty) || 0;
      const oldAvg = Number(h.avgPriceInr) || 0;
      const newQty = oldQty - qty;
      const realized = (priceInr - oldAvg) * qty;
      u.realizedPnLInr = (Number(u.realizedPnLInr) || 0) + realized;
      u.walletInr = (Number(u.walletInr) || 0) + qty * priceInr;
      const nextHoldings = { ...(u.holdings || {}) };
      if (newQty > 0) nextHoldings[symbol] = { qty: newQty, avgPriceInr: oldAvg };
      else delete nextHoldings[symbol];
      u.holdings = nextHoldings;
      const order = Order.create({ symbol, side: "SELL", qty, priceInr });
      u.orders = Array.isArray(u.orders) ? [...u.orders, order] : [order];
      return u;
    });

    ensureUserLoaded();
    toast({ title: "Sell placed", message: `${symbol} sold successfully.`, variant: "success" });
    updateHeader();
    refreshHoldingBox(symbol);
    warmWatchedQuotes();
  });
}

function refreshHoldingBox(symbol) {
  const h = state.user?.holdings?.[symbol];
  const qty = Number(h?.qty) || 0;
  const avg = Number(h?.avgPriceInr) || 0;
  const qtyEl = qs("#holdingQty");
  const avgEl = qs("#holdingAvg");
  if (qtyEl) qtyEl.textContent = qty.toFixed(4);
  if (avgEl) avgEl.textContent = formatMoney(displayFromInr(avg, state.settings.currency), state.settings.currency);
}

function renderPortfolio() {
  mountPage(
    renderPortfolioPage({
      user: state.user,
      displayCurrency: state.settings.currency,
      quotesBySymbol: state.quotesBySymbol,
      stockNameBySymbol,
    }),
  );
}

function renderOrders() {
  mountPage(
    renderOrdersPage({
      user: state.user,
      displayCurrency: state.settings.currency,
      stockNameBySymbol,
    }),
  );
}

function renderSettings() {
  mountPage(renderSettingsPage());
  wireSettingsPage({
    onSaved: () => {
      state.settings = getSettings();
      updateHeader();
      const r = getRoute();
      if (r.path === "/portfolio") renderPortfolio();
      if (r.path === "/stock" && state.selectedSymbol) renderStockPage(state.selectedSymbol);
    },
  });
}

function warmWatchedSymbols() {
  const holdingsSymbols = Object.keys(state.user?.holdings || {});
  const watched = new Set([...holdingsSymbols, state.selectedSymbol].filter(Boolean));
  return Array.from(watched);
}

async function warmWatchedQuotes() {
  const watched = warmWatchedSymbols();
  if (!watched.length) return;
  const res = await prefetchQuotes(watched, { concurrency: 4 });
  res.forEach((q) => {
    if (q?.symbol) state.quotesBySymbol[q.symbol] = q;
  });
  if (state.selectedSymbol) updateLiveQuoteUI(state.selectedSymbol);
}

function startPriceLoop() {
  stopPriceLoop();
  state.priceLoopId = window.setInterval(() => {
    warmWatchedQuotes();
    const r = getRoute();
    if (r.path === "/portfolio") renderPortfolio();
    if (r.path === "/dashboard") warmDashboardQuotes();
  }, 25000);
}

function stopPriceLoop() {
  if (state.priceLoopId) window.clearInterval(state.priceLoopId);
  state.priceLoopId = null;
}

async function handleRoute(route) {
  ensureUserLoaded();
  updateHeader();

  const authed = isAuthed();
  setAuthedShell(authed);

  if (!authed && route.path !== "/login" && route.path !== "/signup") {
    setBanner("Please login to continue.", "info");
    navigate("/login");
    return;
  }

  if (authed && (route.path === "/login" || route.path === "/signup")) {
    navigate("/dashboard");
    return;
  }

  setBanner("", "info");
  setNavActive(route.path);

  if (authed) startPriceLoop();
  else stopPriceLoop();

  if (route.path === "/login") {
    renderLoginPage();
    return;
  }
  if (route.path === "/signup") {
    renderSignupPage();
    return;
  }
  if (route.path === "/dashboard") {
    renderDashboardPage();
    warmDashboardQuotes();
    return;
  }
  if (route.path === "/stock") {
    const symbol = String(route.query.symbol || "").trim();
    if (!symbol) {
      navigate("/dashboard");
      return;
    }
    await renderStockPage(symbol);
    return;
  }
  if (route.path === "/portfolio") {
    await warmWatchedQuotes();
    renderPortfolio();
    return;
  }
  if (route.path === "/orders") {
    renderOrders();
    return;
  }
  if (route.path === "/settings") {
    renderSettings();
    return;
  }

  navigate("/dashboard");
}

wireGlobalHandlers();
startRouter((r) => {
  handleRoute(r).catch(() => {
    toast({ title: "Navigation error", message: "Something went wrong while rendering the page.", variant: "error" });
    navigate("/dashboard");
  });
});

// Initial warm-up for session restore
ensureUserLoaded();
updateHeader();
if (state.user && !location.hash) navigate("/dashboard");

