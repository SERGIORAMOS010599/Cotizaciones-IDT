const CotizacionesModule = {
  itemsActuales: [],

  col(obj, candidates) {
    if (!obj) return "";
    const norm = (s) =>
      String(s)
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/\s+/g, " ")
        .trim();

    const keys = Object.keys(obj);
    for (const cand of candidates) {
      const target = norm(cand);
      const match = keys.find((k) => norm(k) === target);
      if (match !== undefined && obj[match] !== "" && obj[match] !== null) {
        return obj[match];
      }
    }
    return "";
  },

  setVal(id, val) {
    const el = document.getElementById(id);
    if (el) el.value = val;
  },

  init() {
    document.getElementById("searchCotizaciones")?.addEventListener("input", () => this.renderHistorial());

    const modal = document.getElementById("modalCotizacion");

    const abrirModal = () => {
      if (!modal) {
        alert("No se encontró el modal #modalCotizacion en index.html");
        return;
      }
      modal.classList.add("open");
      this.prepararModal();
    };

    // Vincula el botón principal del encabezado y cualquier botón adicional de nueva cotización
    document.querySelectorAll("#btnNuevaCotizacion, #btnNuevaCotizacionTabla, [data-action='nueva-cotizacion']")
      .forEach((btn) => btn.addEventListener("click", abrirModal));

    const closeModal = () => modal?.classList.remove("open");
    document.getElementById("closeModalCotizacion")?.addEventListener("click", closeModal);
    document.getElementById("btnCancelarCotizacion")?.addEventListener("click", closeModal);
    modal?.addEventListener("click", (e) => {
      if (e.target === modal) closeModal();
    });

    document.getElementById("selectClienteCot")?.addEventListener("change", () => this.onClienteChange());
    document.getElementById("inputClienteManualCot")?.addEventListener("input", () => this.sugerirIdYFolio());
    document.getElementById("inputIdClienteCot")?.addEventListener("input", () => this.actualizarFolio());
    document.getElementById("inputFechaCot")?.addEventListener("change", () => this.actualizarFolio());

    document.getElementById("selectTipoCot")?.addEventListener("change", () => this.poblarProductosSelect());
    document.getElementById("btnAgregarItem")?.addEventListener("click", () => this.agregarItemCatalogo());
    document.getElementById("btnAgregarManual")?.addEventListener("click", () => this.agregarItemManual());
    document.getElementById("btnVistaPreviaPdf")?.addEventListener("click", () => this.vistaPreviaActual());
    document.getElementById("btnGuardarCotizacion")?.addEventListener("click", () => this.guardarCotizacion());

    ["inputNumRentas", "inputRentaCot", "inputDepositoCot", "inputDescuentoCot", "selectMonedaCot"].forEach((id) => {
      document.getElementById(id)?.addEventListener("input", () => {
        this.renderItems();
        this.recalcularTotales();
      });
    });
  },

  prepararModal() {
    this.itemsActuales = [];
    document.getElementById("formCotizacion")?.reset();

    const hoy = new Date();
    const vig = new Date();
    vig.setDate(hoy.getDate() + 7);
    const fmt = (d) => d.toISOString().slice(0, 10);

    this.setVal("inputFechaCot", fmt(hoy));
    this.setVal("inputVigenciaCot", fmt(vig));
    this.setVal("inputGarantiaCot", "1 AÑO");
    this.setVal("inputEntregaCot", "POR DEFINIR");
    this.setVal("inputPuntoEntregaCot", "POR DEFINIR");
    this.setVal("inputPagoCot", "CONTADO");
    this.setVal(
      "inputComentariosCot",
      "EL COSTO DEL SERVICIO TÉCNICO PUEDE VARIAR SEGÚN LA CIUDAD DONDE SE REALICE."
    );

    this.poblarClientesSelect();
    this.poblarProductosSelect();
    this.actualizarFolio();
    this.renderItems();
    this.recalcularTotales();
  },

  actualizarFolio() {
    const fecha = document.getElementById("inputFechaCot")?.value || new Date().toISOString().slice(0, 10);
    const [y, m, d] = fecha.split("-");
    const ddmmyy = `${d}${m}${y.slice(-2)}`;
    const idCli = (document.getElementById("inputIdClienteCot")?.value || "CLI").trim().toUpperCase();
    const consecutivo = String((APP_STATE.cotizaciones || []).length + 1).padStart(3, "0");
    this.setVal("inputFolioCot", `${ddmmyy}-${idCli}${consecutivo}`);
  },

  poblarClientesSelect() {
    const sel = document.getElementById("selectClienteCot");
    if (!sel) return;

    sel.innerHTML = `<option value="">Selecciona un cliente...</option>`;
    (APP_STATE.clientes || []).forEach((c, idx) => {
      const razon = this.col(c, ["Razón Social", "Razon Social", "Cliente"]);
      const mod = this.col(c, ["MODALIDAD", "Modalidad"]);
      const opt = document.createElement("option");
      opt.value = idx;
      opt.textContent = `${razon || "Sin nombre"} (${mod || "Sin modalidad"})`;
      sel.appendChild(opt);
    });
  },

  onClienteChange() {
    const idx = document.getElementById("selectClienteCot").value;
    if (idx === "") return;
    const c = APP_STATE.clientes[Number(idx)];
    if (!c) return;

    const mod = this.col(c, ["MODALIDAD", "Modalidad"]);
    const renta = parseMoney(this.col(c, ["Costo Renta (Mes)", "Costo Renta", "Renta"]));

    document.getElementById("inputModalidadCot").value = mod || "";
    document.getElementById("inputRentaCot").value = renta;
    this.recalcularTotales();
  },

  poblarProductosSelect() {
    const tipo = document.getElementById("selectTipoCot")?.value || "CONTADO";
    const lista =
      tipo === "ARRENDADO"
        ? APP_STATE.productosArrendados || []
        : APP_STATE.productosContado || [];
    const sel = document.getElementById("selectProductoCot");
    if (!sel) return;

    sel.innerHTML = `<option value="">Selecciona un producto (${tipo})...</option>`;
    lista.forEach((p, idx) => {
      const nom = this.col(p, ["NOMBRE DEL ARTICULO", "NOMBRE DEL ARTÍCULO", "ARTICULO", "PRODUCTO", "NOMBRE"]);
      const precio = parseMoney(this.col(p, ["PRECIO SIN IVA", "PRECIO"]));
      const opt = document.createElement("option");
      opt.value = idx;
      opt.textContent = `${nom || "Sin nombre"} — ${formatMoney(precio)}`;
      sel.appendChild(opt);
    });
  },

  agregarItem() {
    const tipo = document.getElementById("selectTipoCot").value;
    const lista =
      tipo === "ARRENDADO"
        ? APP_STATE.productosArrendados || []
        : APP_STATE.productosContado || [];
    const idx = document.getElementById("selectProductoCot").value;
    const cantidad = Math.max(1, Number(document.getElementById("inputCantidadCot").value) || 1);

    if (idx === "") {
      alert("Selecciona primero un producto.");
      return;
    }

    const p = lista[Number(idx)];
    const nombre = this.col(p, ["NOMBRE DEL ARTICULO", "NOMBRE DEL ARTÍCULO", "ARTICULO", "PRODUCTO", "NOMBRE"]);
    const descripcion = this.col(p, ["DESCRIPCION", "DESCRIPCIÓN"]);
    const precioUnitario = parseMoney(this.col(p, ["PRECIO SIN IVA", "PRECIO"]));
    const depositoUnit =
      tipo === "ARRENDADO"
        ? parseMoney(this.col(p, ["DEPOSITO UNICO SIN IVA", "DEPÓSITO ÚNICO SIN IVA", "DEPOSITO"]))
        : 0;

    const depositoItem = cantidad * depositoUnit;

    this.itemsActuales.push({
      nombre,
      descripcion,
      cantidad,
      precioUnitario,
      importe: cantidad * precioUnitario,
      deposito: depositoItem
    });

    if (tipo === "ARRENDADO" && depositoItem > 0) {
      const depActual = parseMoney(document.getElementById("inputDepositoCot").value);
      document.getElementById("inputDepositoCot").value = (depActual + depositoItem).toFixed(2);
    }

    document.getElementById("inputCantidadCot").value = 1;
    this.renderItems();
    this.recalcularTotales();
  },

  eliminarItem(index) {
    const eliminado = this.itemsActuales[index];
    if (eliminado && eliminado.deposito > 0) {
      const depActual = parseMoney(document
