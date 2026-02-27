import { clearSession, getSession, getUsers, setSession, setUsers, uid } from "./storage.js";

export class User {
  constructor({ id, name, email, password, createdAt, walletInr, holdings, orders, realizedPnLInr }) {
    this.id = id;
    this.name = name;
    this.email = email;
    this.password = password; // demo-only
    this.createdAt = createdAt;
    this.walletInr = walletInr;
    this.holdings = holdings;
    this.orders = orders;
    this.realizedPnLInr = realizedPnLInr;
  }

  static create({ name, email, password }) {
    return new User({
      id: uid("user"),
      name,
      email,
      password,
      createdAt: new Date().toISOString(),
      walletInr: 100000,
      holdings: {}, // symbol -> { qty, avgPriceInr }
      orders: [],
      realizedPnLInr: 0,
    });
  }
}

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function validateEmail(email) {
  const e = normalizeEmail(email);
  if (!e) return "Email is required.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return "Enter a valid email.";
  return null;
}

function validatePassword(pw) {
  const p = String(pw || "");
  if (!p) return "Password is required.";
  if (p.length < 6) return "Password must be at least 6 characters.";
  return null;
}

function validateName(name) {
  const n = String(name || "").trim();
  if (!n) return "Name is required.";
  if (n.length < 2) return "Name must be at least 2 characters.";
  return null;
}

export function getCurrentUser() {
  const session = getSession();
  if (!session) return null;
  const users = getUsers();
  const found = users.find((u) => u && u.id === session.userId);
  return found ? new User(found) : null;
}

export function isAuthed() {
  return !!getCurrentUser();
}

export function signup({ name, email, password }) {
  const errName = validateName(name);
  if (errName) return { ok: false, error: errName };

  const errEmail = validateEmail(email);
  if (errEmail) return { ok: false, error: errEmail };

  const errPw = validatePassword(password);
  if (errPw) return { ok: false, error: errPw };

  const users = getUsers();
  const e = normalizeEmail(email);
  const exists = users.some((u) => normalizeEmail(u?.email) === e);
  if (exists) return { ok: false, error: "Account already exists. Please login." };

  const user = User.create({ name: String(name).trim(), email: e, password: String(password) });
  setUsers([...users, user]);
  setSession(user.id);
  return { ok: true, user };
}

export function login({ email, password }) {
  const errEmail = validateEmail(email);
  if (errEmail) return { ok: false, error: errEmail };

  const errPw = validatePassword(password);
  if (errPw) return { ok: false, error: errPw };

  const users = getUsers();
  const e = normalizeEmail(email);
  const found = users.find((u) => normalizeEmail(u?.email) === e);
  if (!found) return { ok: false, error: "No account found. Please sign up." };
  if (String(found.password) !== String(password)) return { ok: false, error: "Incorrect password." };

  setSession(found.id);
  return { ok: true, user: new User(found) };
}

export function logout() {
  clearSession();
}

export function saveUser(nextUser) {
  if (!nextUser || typeof nextUser !== "object" || typeof nextUser.id !== "string") return null;
  const users = getUsers();
  const idx = users.findIndex((u) => u && u.id === nextUser.id);
  if (idx === -1) return null;
  const updated = [...users];
  updated[idx] = { ...users[idx], ...nextUser };
  setUsers(updated);
  return new User(updated[idx]);
}

export function updateCurrentUser(mutator) {
  const cur = getCurrentUser();
  if (!cur) return null;
  const next = typeof mutator === "function" ? mutator(new User(cur)) : cur;
  return saveUser(next);
}

