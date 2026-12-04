const VIEW_META = {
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
    subtitle: "Alta, edición y precios de equipos y servicios"
  }
};

document.addEventListener("DOMContentLoaded", () => {
  initNavigation();
  initCotizacionModal();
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

function initCotizacionModal() {
  const modal = document.getElementById("modalCotizacion");
  const btnOpen = document.getElementById("btnNuevaCotizacion");
  const btnClose = document.getElementById("closeModalCotizacion");
  const btnCancel = document.getElementById("btnCancelarCotizacion");

  const openModal = () => modal.classList.add("open");
  const closeModal = () => modal.classList.remove("open");

  btnOpen?.addEventListener("click", openModal);
  btnClose?.addEventListener("click", closeModal);
  btnCancel?.addEventListener("click", closeModal);

  modal?.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });
}
