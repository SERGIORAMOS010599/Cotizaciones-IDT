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

  init() {
    document.getElementById("searchCotizaciones")?.addEventListener("input", () => this.renderHistorial());

    const modal = document.getElementById("modalCotizacion");
    document.getElementById("btnNuevaCotizacion")?.addEventListener("click", () => {
      this.prepararModal();
      modal?.classList.add("open");
    });

    const closeModal = () => modal?.classList.remove("open");
    document.getElementById("closeModalCotizacion")?.addEventListener("click", closeModal);
    document.getElementById("btnCancelarCotizacion")?.addEventListener("click", closeModal);

    modal?.addEventListener("click", (e) => {
      if (e.target === modal) closeModal();
    });

    document.getElementById("selectClienteCot")?.addEventListener("change", () => this.onClienteChange());
    document.getElementById("selectTipoCot")?.addEventListener("change", () => this.poblarProductosSelect());
    document.getElementById("btnAgregarItem")?.addEventListener("click", () => this.agregarItem());
    document.getElementById("btnGuardarCotizacion")?.addEventListener("click", () => this.guardarCotizacion());

    ["inputNumRentas", "inputRentaCot", "inputDepositoCot", "inputDescuentoCot", "selectMonedaCot"].forEach((id) => {
      document.getElementById(id)?.addEventListener("input", () => this.recalcularTotales());
    });
  },

  prepararModal() {
    this.itemsActuales = [];
    document.getElementById("formCotizacion")?.reset();
    this.poblarClientesSelect();
    this.poblarProductosSelect();
    this.renderItems();
    this.recalcularTotales();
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
