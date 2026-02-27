function parseQuery(qs) {
  const out = {};
  if (!qs) return out;
  const raw = qs.startsWith("?") ? qs.slice(1) : qs;
  for (const part of raw.split("&")) {
    if (!part) continue;
    const [k, v] = part.split("=");
    const key = decodeURIComponent(k || "").trim();
    if (!key) continue;
    out[key] = decodeURIComponent(v || "");
  }
  return out;
}

function normalizeHash(hash) {
  const h = (hash || "").trim();
  if (!h || h === "#") return "#/dashboard";
  return h.startsWith("#") ? h : `#${h}`;
}

let currentRoute = { path: "/dashboard", query: {}, raw: "#/dashboard" };

export function getRoute() {
  return currentRoute;
}

export function buildHash(path, query = {}) {
  const p = path.startsWith("/") ? path : `/${path}`;
  const qs = Object.entries(query)
    .filter(([, v]) => v !== undefined && v !== null && String(v) !== "")
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join("&");
  return `#${p}${qs ? `?${qs}` : ""}`;
}

export function navigate(pathOrHash, query) {
  if (typeof query === "object" && query) {
    location.hash = buildHash(pathOrHash, query);
    return;
  }
  const h = String(pathOrHash || "");
  location.hash = h.startsWith("#") ? h : `#${h}`;
}

function computeRoute() {
  const raw = normalizeHash(location.hash);
  const afterHash = raw.startsWith("#") ? raw.slice(1) : raw;
  const [pathPart, queryPart] = afterHash.split("?");
  const path = pathPart && pathPart.startsWith("/") ? pathPart : `/${pathPart || "dashboard"}`;
  const query = parseQuery(queryPart || "");
  currentRoute = { path, query, raw };
  return currentRoute;
}

export function startRouter(onRoute) {
  const handler = () => {
    const r = computeRoute();
    if (typeof onRoute === "function") onRoute(r);
  };
  window.addEventListener("hashchange", handler);
  handler();
  return () => window.removeEventListener("hashchange", handler);
}

