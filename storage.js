const APP_KEY = "sspro_term2_v1";

const KEYS = Object.freeze({
  USERS: `${APP_KEY}:users`,
  SESSION: `${APP_KEY}:session`,
  SETTINGS: `${APP_KEY}:settings`,
});

function safeJsonParse(raw, fallback) {
  if (typeof raw !== "string" || raw.trim() === "") return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function nowIso() {
  return new Date().toISOString();
}

export function uid(prefix = "id") {
  return `${prefix}_${Math.random().toString(16).slice(2)}_${Date.now().toString(16)}`;
}

export function readJson(key, fallback) {
  return safeJsonParse(localStorage.getItem(key), fallback);
}

export function writeJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

export function remove(key) {
  localStorage.removeItem(key);
}

export function getUsers() {
  const users = readJson(KEYS.USERS, []);
  return Array.isArray(users) ? users : [];
}

export function setUsers(users) {
  writeJson(KEYS.USERS, Array.isArray(users) ? users : []);
}

export function getSession() {
  const session = readJson(KEYS.SESSION, null);
  if (!session || typeof session !== "object") return null;
  if (typeof session.userId !== "string") return null;
  return session;
}

export function setSession(userId) {
  writeJson(KEYS.SESSION, { userId, at: nowIso() });
}

export function clearSession() {
  remove(KEYS.SESSION);
}

export function getSettings() {
  const s = readJson(KEYS.SETTINGS, null);
  const defaults = {
    apiKey: "",
    currency: "INR", // display currency
    webhookUrl: "",
  };
  if (!s || typeof s !== "object") return defaults;
  return { ...defaults, ...s };
}

export function setSettings(partial) {
  const cur = getSettings();
  const next = { ...cur, ...(partial && typeof partial === "object" ? partial : {}) };
  writeJson(KEYS.SETTINGS, next);
  return next;
}

export function clearAllAppData() {
  Object.values(KEYS).forEach(remove);
}

export const StorageKeys = KEYS;
