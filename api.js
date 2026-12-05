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

function formatMoney(amount, currency = APP_CONFIG.CURRENCY) {
  const num = Number(amount) || 0;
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
