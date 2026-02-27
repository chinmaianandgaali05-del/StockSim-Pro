import { getSettings, setSettings } from "./storage.js";
import { escapeHtml, qs, toast } from "./ui.js";

function isValidUrlMaybe(s) {
  const raw = String(s || "").trim();
  if (!raw) return true;
  try {
    const u = new URL(raw);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

export function renderSettingsPage() {
  const s = getSettings();
  return `
    <div class="flex items-start justify-between gap-4">
      <div>
        <div class="text-2xl font-bold">Settings</div>
        <div class="mt-1 text-sm text-slate-400 break-words">
          API key, currency display, and optional webhook.
        </div>
      </div>
    </div>

    <div class="mt-6 w-full max-w-3xl space-y-6">
      <section class="rounded-2xl border border-slate-800/70 bg-slate-900/30 p-6 overflow-hidden">
        <div class="flex items-center justify-between gap-3">
          <div>
            <div class="text-sm font-semibold">Market Data API Key</div>
            <div class="text-xs text-slate-300 break-words">
              Used for live quotes + 30-day chart (Twelve Data or Alpha Vantage).
            </div>
          </div>
        </div>
        <div class="mt-4 flex min-w-0 flex-col gap-3 md:flex-row md:items-center">
          <input
            id="apiKeyInput"
            class="w-full flex-1 rounded-xl border border-slate-800 bg-slate-950/40 px-4 py-3 text-sm outline-none focus:border-brand-500/60"
            placeholder="Paste your API key here"
            value="${escapeHtml(s.apiKey)}"
          />
          <button
            id="saveApiKeyBtn"
            class="rounded-xl bg-brand-500 px-4 py-3 text-sm font-bold text-slate-950 hover:bg-brand-400"
          >
            Save
          </button>
        </div>
        <div class="mt-2 text-xs text-slate-400 break-words">
          If the API fails or rate-limits, the app automatically uses deterministic mock prices (no console errors).
        </div>
      </section>

      <section class="rounded-2xl border border-slate-800/70 bg-slate-900/30 p-6 overflow-hidden">
        <div class="text-sm font-semibold">Currency Display</div>
        <div class="mt-1 text-xs text-slate-300 break-words">
          Changes only how amounts are displayed (simulation base remains INR).
        </div>
        <div class="mt-4 flex min-w-0 flex-wrap gap-3">
          <label class="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/30 px-4 py-3 text-sm">
            <input type="radio" name="currency" value="INR" ${s.currency !== "USD" ? "checked" : ""} />
            INR (₹)
          </label>
          <label class="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/30 px-4 py-3 text-sm">
            <input type="radio" name="currency" value="USD" ${s.currency === "USD" ? "checked" : ""} />
            USD ($)
          </label>
        </div>
      </section>

      <section class="rounded-2xl border border-slate-800/70 bg-slate-900/30 p-6 overflow-hidden">
        <div class="text-sm font-semibold">Webhook URL (Optional)</div>
        <div class="mt-1 text-xs text-slate-300 break-words">
          Stored for demo purposes (no backend required).
        </div>
        <div class="mt-4 flex min-w-0 flex-col gap-3 md:flex-row md:items-center">
          <input
            id="webhookUrlInput"
            class="w-full flex-1 rounded-xl border border-slate-800 bg-slate-950/40 px-4 py-3 text-sm outline-none focus:border-brand-500/60"
            placeholder="https://example.com/webhook"
            value="${escapeHtml(s.webhookUrl)}"
          />
          <button
            id="saveWebhookBtn"
            class="rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-3 text-sm font-semibold hover:bg-slate-900"
          >
            Save
          </button>
        </div>
        <div id="webhookHelp" class="mt-2 text-xs text-slate-400 break-words"></div>
      </section>
    </div>
  `;
}

export function wireSettingsPage({ onSaved } = {}) {
  const apiKeyInput = qs("#apiKeyInput");
  const saveApiKeyBtn = qs("#saveApiKeyBtn");
  const webhookUrlInput = qs("#webhookUrlInput");
  const saveWebhookBtn = qs("#saveWebhookBtn");

  saveApiKeyBtn?.addEventListener("click", () => {
    const next = setSettings({ apiKey: String(apiKeyInput?.value || "").trim() });
    toast({ title: "Saved", message: next.apiKey ? "API key updated." : "API key cleared.", variant: "success" });
    if (typeof onSaved === "function") onSaved(next);
  });

  qsaCurrencyRadios().forEach((el) => {
    el.addEventListener("change", () => {
      const v = el.value === "USD" ? "USD" : "INR";
      const next = setSettings({ currency: v });
      toast({ title: "Updated", message: `Currency display set to ${v}.`, variant: "success" });
      if (typeof onSaved === "function") onSaved(next);
    });
  });

  saveWebhookBtn?.addEventListener("click", () => {
    const raw = String(webhookUrlInput?.value || "").trim();
    if (!isValidUrlMaybe(raw)) {
      toast({ title: "Invalid URL", message: "Enter a valid http(s) URL (or leave it blank).", variant: "error" });
      return;
    }
    const next = setSettings({ webhookUrl: raw });
    toast({ title: "Saved", message: raw ? "Webhook URL saved." : "Webhook URL cleared.", variant: "success" });
    if (typeof onSaved === "function") onSaved(next);
  });
}

function qsaCurrencyRadios() {
  return Array.from(document.querySelectorAll('input[name="currency"]')).filter((el) => el instanceof HTMLInputElement);
}

