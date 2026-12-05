const API = {
  async getAll() {
    if (!APP_CONFIG.API_URL) {
      throw new Error("Falta configurar API_URL en config.js");
    }
    const res = await fetch(`${APP_CONFIG.API_URL}?action=getAll`);
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || "Error al cargar datos");
    return data;
  },

  async post(payload) {
    if (!APP_CONFIG.API_URL) {
      throw new Error("Falta configurar API_URL en config.js");
    }
    const res = await fetch(APP_CONFIG.API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || "Error al guardar en Sheets");
    return data;
  }
};

function parseMoney(value) {
  if (typeof value === "number") return isNaN(value) ? 0 : value;
  if (value === null || value === undefined || value === "") return 0;
  const cleaned = String(value).replace(/[^0-9.-]/g, "");
  const num = parseFloat(cleaned);
  return isNaN(num) ? 0 : num;
}

function formatMoney(amount, currency = APP_CONFIG.CURRENCY) {
  const num = parseMoney(amount);
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: currency || "MXN",
    minimumFractionDigits: 2
  }).format(num);
}

function escapeHtml(text) {
  return String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
