const APP_STATE = {
  clientes: [],
  productosContado: [],
  productosArrendados: [],
  cotizaciones: []
};

const VIEW_META = {
  dashboard: {
    title: "Panel Ejecutivo",
    subtitle: "Resumen mensual de cotizaciones y tipo de cambio USD / MXN"
  },
  cotizaciones: {
    title: "Cotizaciones",
    subtitle: "Historial y gestión de propuestas comerciales"
  },
  clientes: {
    title: "Clientes y Rentas",
    subtitle: "Control de clientes registrados y tarifas según servicio"
  },
  productos: {
    title: "Catálogo de Productos",
    subtitle: "Alta, edición y precios de equipos de contado y arrendados"
  }
};

document.addEventListener("DOMContentLoaded", () => {
  initNavigation();
  if (typeof DashboardModule !== "undefined") DashboardModule.init();
  if (typeof ClientesModule !== "undefined") ClientesModule.init();
  if (typeof ProductosModule !== "undefined") ProductosModule.init();
  if (typeof CotizacionesModule !== "undefined") CotizacionesModule.init();
  loadAllData();
});

function initNavigation() {
  const navItems = document.querySelectorAll(".nav-item");
  const views = document.querySelectorAll(".view");
  const titleEl = document.getElementById("viewTitle");
  const subtitleEl = document.getElementById("viewSubtitle");

  navItems.forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.view;
      navItems.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");

      views.forEach((v) => v.classList.remove("active"));
      document.getElementById(`view-${target}`)?.classList.add("active");

      if (VIEW_META[target]) {
        titleEl.textContent = VIEW_META[target].title;
        subtitleEl.textContent = VIEW_META[target].subtitle;
      }
    });
  });
}

async function  {
  const statusEl = document.getElementById("connectionStatus");
  statusEl.textContent = "Sincronizando con Sheets...";

  try {
    const data = await API.getAll();
    APP_STATE.clientes = data.clientes || [];
    APP_STATE.productosContado = data.productosContado || [];
    APP_STATE.productosArrendados = data.productosArrendados || [];
    APP_STATE.cotizaciones = data.cotizaciones || [];

    if (typeof DashboardModule !== "undefined") DashboardModule.render();
    if (typeof ClientesModule !== "undefined") ClientesModule.render();
    if (typeof ProductosModule !== "undefined") ProductosModule.render();
    if (typeof CotizacionesModule !== "undefined") CotizacionesModule.renderHistorial();
    if (typeof CotizacionesModule !== "undefined") {
      CotizacionesModule.renderHistorial();
      CotizacionesModule.syncCatalogos();
    }

    statusEl.textContent = `Conectado · ${APP_STATE.clientes.length} clientes`;
    statusEl.style.color = "#c4ceda";
  } catch (err) {
    statusEl.textContent = "Error de conexión";
    statusEl.style.color = "#f87171";
    console.error("Error loadAllData:", err);
  }
}
