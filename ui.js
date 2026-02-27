export const FX = Object.freeze({
  USDINR: 83, // fixed for display conversions (simulation)
});

export function qs(sel, root = document) {
  return root.querySelector(sel);
}

export function qsa(sel, root = document) {
  return Array.from(root.querySelectorAll(sel));
}

export function escapeHtml(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

export function mountPage(html) {
  const page = qs("#page");
  if (!page) return;
  page.innerHTML = html;
}

export function setBanner(message, variant = "info") {
  const el = qs("#globalBanner");
  if (!el) return;
  const msg = String(message || "").trim();
  if (!msg) {
    el.classList.add("hidden");
    el.innerHTML = "";
    return;
  }
  const styles =
    variant === "error"
      ? "border-rose-900/40 bg-rose-950/30 text-rose-100"
      : variant === "success"
        ? "border-emerald-900/40 bg-emerald-950/25 text-emerald-100"
        : "border-slate-800/70 bg-slate-900/40 text-slate-100";
  el.className = `mb-5 rounded-2xl border p-4 text-sm ${styles}`;
  el.innerHTML = escapeHtml(msg);
  el.classList.remove("hidden");
}

export function toast({ title = "", message = "", variant = "info", ms = 2800 } = {}) {
  const host = qs("#toastHost");
  if (!host) return;
  const color =
    variant === "error"
      ? "border-rose-900/40 bg-rose-950/60"
      : variant === "success"
        ? "border-emerald-900/40 bg-emerald-950/40"
        : "border-slate-800/70 bg-slate-900/60";
  const icon =
    variant === "error"
      ? "⛔"
      : variant === "success"
        ? "✅"
        : variant === "warn"
          ? "⚠️"
          : "ℹ️";

  const el = document.createElement("div");
  el.className = `pointer-events-auto rounded-2xl border ${color} px-4 py-3 shadow-glow`;
  el.innerHTML = `
    <div class="flex items-start gap-3">
      <div class="mt-0.5 text-lg">${icon}</div>
      <div class="min-w-0">
        ${title ? `<div class="text-sm font-semibold">${escapeHtml(title)}</div>` : ""}
        <div class="text-sm text-slate-200/90">${escapeHtml(message)}</div>
      </div>
      <button class="ml-auto text-slate-300 hover:text-white" aria-label="Close">✕</button>
    </div>
  `;
  const btn = qs("button", el);
  btn?.addEventListener("click", () => el.remove());
  host.appendChild(el);
  const t = window.setTimeout(() => el.remove(), Math.max(1200, ms));
  el.addEventListener("mouseenter", () => window.clearTimeout(t), { once: true });
}

export function formatMoney(amount, currency = "INR") {
  const c = currency === "USD" ? "USD" : "INR";
  const locale = c === "USD" ? "en-US" : "en-IN";
  const n = Number(amount);
  const safe = Number.isFinite(n) ? n : 0;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: c,
    maximumFractionDigits: c === "USD" ? 2 : 2,
  }).format(safe);
}

export function displayFromInr(inr, displayCurrency) {
  const n = Number(inr);
  const safe = Number.isFinite(n) ? n : 0;
  if (displayCurrency === "USD") return safe / FX.USDINR;
  return safe;
}

export function inrFromDisplay(amount, displayCurrency) {
  const n = Number(amount);
  const safe = Number.isFinite(n) ? n : 0;
  if (displayCurrency === "USD") return safe * FX.USDINR;
  return safe;
}

export function setNavActive(path) {
  const links = qsa("[data-nav]");
  links.forEach((a) => {
    const href = a.getAttribute("href") || "";
    const isActive = href.startsWith("#") && href.slice(1).split("?")[0] === path;
    if (isActive) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
}

export function setSessionHeader({ user, walletText }) {
  const walletMini = qs("#walletMini");
  const walletSidebar = qs("#walletSidebar");
  const sessionUser = qs("#sessionUser");
  if (walletMini) walletMini.textContent = walletText || "—";
  if (walletSidebar) walletSidebar.textContent = walletText || "—";
  if (sessionUser) {
    sessionUser.textContent = user ? `${user.name} · ${user.email}` : "Not logged in";
  }
}

export function setSidebarOpen(open) {
  const sidebar = qs("#sidebar");
  if (!sidebar) return;
  const shouldShow = !!open;
  sidebar.classList.toggle("hidden", !shouldShow);
}

export function wireMobileNav() {
  const btn = qs("#mobileNavBtn");
  const sidebar = qs("#sidebar");
  if (!btn || !sidebar) return;
  btn.addEventListener("click", () => {
    const isHidden = sidebar.classList.contains("hidden");
    setSidebarOpen(isHidden);
  });
}

export function wireOverlayCloseForMobileNav() {
  document.addEventListener("click", (e) => {
    const sidebar = qs("#sidebar");
    if (!sidebar) return;
    const isMobile = window.matchMedia("(max-width: 767px)").matches;
    if (!isMobile) return;
    if (sidebar.classList.contains("hidden")) return;
    const btn = qs("#mobileNavBtn");
    const target = e.target;
    if (sidebar.contains(target) || btn?.contains(target)) return;
    setSidebarOpen(false);
  });
}

