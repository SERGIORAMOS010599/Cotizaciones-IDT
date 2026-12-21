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

  getVal(id, fallback = "") {
    const el = document.getElementById(id);
    return el ? el.value : fallback;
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

    document
      .querySelectorAll("#btnNuevaCotizacion, #btnNuevaCotizacionTabla, [data-action='nueva-cotizacion']")
      .forEach((btn) => btn.addEventListener("click", abrirModal));

    const closeModal = () => {
      this.cerrarDropdownClientes();
      modal?.classList.remove("open");
    };
    document.getElementById("closeModalCotizacion")?.addEventListener("click", closeModal);
    document.getElementById("btnCancelarCotizacion")?.addEventListener("click", closeModal);
    modal?.addEventListener("click", (e) => {
      if (e.target === modal) closeModal();
    });

    // Combobox de Clientes (sincronizado con RENTAS CLIENTES ACTUALES)
    const inputCli = document.getElementById("inputClienteManualCot");
    inputCli?.addEventListener("focus", () => this.renderDropdownClientes(inputCli.value));
    inputCli?.addEventListener("input", () => {
      this.renderDropdownClientes(inputCli.value);
      this.sugerirIdYFolio();
    });
    inputCli?.addEventListener("blur", () => {
      setTimeout(() => this.cerrarDropdownClientes(), 160);
    });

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

  syncCatalogos() {
    this.poblarProductosSelect();
    const dd = document.getElementById("dropdownClientesCot");
    if (dd?.classList.contains("open")) {
      this.renderDropdownClientes(this.getVal("inputClienteManualCot"));
    }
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

    this.poblarProductosSelect();
    this.actualizarFolio();
    this.renderItems();
    this.recalcularTotales();

    // Si el modal se abrió antes de que terminara de sincronizar Sheets, dispara carga
    const sinCatalogo =
      (!APP_STATE.productosContado || APP_STATE.productosContado.length === 0) &&
      (!APP_STATE.clientes || APP_STATE.clientes.length === 0);
    if (sinCatalogo && typeof loadAllData === "function") {
      loadAllData();
    }
  },

  renderDropdownClientes(filtro = "") {
    const dd = document.getElementById("dropdownClientesCot");
    if (!dd) return;

    const q = String(filtro || "").trim().toLowerCase();
    const lista = APP_STATE.clientes || [];

    if (!lista.length) {
      dd.innerHTML = `<div class="combobox-empty">Cargando clientes desde Sheets...</div>`;
      dd.classList.add("open");
      return;
    }

    const coincidencias = lista
      .map((c, idx) => ({
        idx,
        razon: String(this.col(c, ["Razón Social", "Razon Social", "Cliente"]) || ""),
        mod: String(this.col(c, ["MODALIDAD", "Modalidad"]) || ""),
        serv: String(this.col(c, ["SERVICIO", "Servicio", "PLATAFORMA", "Plataforma"]) || ""),
        renta: parseMoney(this.col(c, ["Costo Renta (Mes)", "Costo Renta", "Renta"]))
      }))
      .filter((item) => {
        if (!q) return true;
        return `${item.razon} ${item.mod} ${item.serv}`.toLowerCase().includes(q);
      })
      .slice(0, 50);

    if (!coincidencias.length) {
      dd.innerHTML = `<div class="combobox-empty">Sin coincidencias — se usará como cliente nuevo.</div>`;
      dd.classList.add("open");
      return;
    }

    dd.innerHTML = coincidencias
      .map(
        (item) => `
        <div class="combobox-item" onmousedown="CotizacionesModule.seleccionarCliente(${item.idx})">
          <div>
            <div class="combobox-item-main">${escapeHtml(item.razon || "Sin nombre")}</div>
            <div class="combobox-item-sub">${escapeHtml(item.mod || "Sin modalidad")}${item.serv ? " · " + escapeHtml(item.serv) : ""}</div>
          </div>
          <div class="combobox-item-sub"><strong>${formatMoney(item.renta)}/mes</strong></div>
        </div>
      `
      )
      .join("");

    dd.classList.add("open");
  },

  cerrarDropdownClientes() {
    document.getElementById("dropdownClientesCot")?.classList.remove("open");
  },

  seleccionarCliente(idx) {
    const c = (APP_STATE.clientes || [])[Number(idx)];
    if (!c) return;

    const razon = this.col(c, ["Razón Social", "Razon Social", "Cliente"]);
    const mod = this.col(c, ["MODALIDAD", "Modalidad"]);
    const renta = parseMoney(this.col(c, ["Costo Renta (Mes)", "Costo Renta", "Renta"]));

    this.setVal("inputClienteManualCot", razon || "");
    this.setVal("inputModalidadCot", mod || "");
    this.setVal("inputRentaCot", renta);
    this.cerrarDropdownClientes();
    this.sugerirIdYFolio();
    this.recalcularTotales();
  },

  sugerirIdYFolio() {
    const nombre = this.getVal("inputClienteManualCot").trim().toUpperCase();
    if (!nombre) return;
    const palabras = nombre.replace(/[^A-Z0-9\s]/g, "").split(/\s+/).filter(Boolean);
    let sig = "";
    if (palabras.length >= 2) {
      sig = (palabras[0].slice(0, 2) + palabras[1].slice(0, 2)).slice(0, 4);
    } else if (palabras.length === 1) {
      sig = palabras[0].slice(0, 4);
    }
    this.setVal("inputIdClienteCot", sig || "CLI");
    this.actualizarFolio();
  },

  actualizarFolio() {
    const fecha = this.getVal("inputFechaCot") || new Date().toISOString().slice(0, 10);
    const [y, m, d] = fecha.split("-");
    const ddmmyy = `${d}${m}${y.slice(-2)}`;
    const idCli = (this.getVal("inputIdClienteCot") || "CLI").trim().toUpperCase();
    const consecutivo = String((APP_STATE.cotizaciones || []).length + 1).padStart(3, "0");
    this.setVal("inputFolioCot", `${ddmmyy}-${idCli}${consecutivo}`);
  },

  poblarProductosSelect() {
    const tipo = String(this.getVal("selectTipoCot", "CONTADO")).toUpperCase();
    const lista =
      tipo === "ARRENDADO"
        ? APP_STATE.productosArrendados || []
        : APP_STATE.productosContado || [];
    const sel = document.getElementById("selectProductoCot");
    if (!sel) return;

    if (!lista.length) {
      sel.innerHTML = `<option value="">Cargando productos (${tipo})...</option>`;
      return;
    }

    sel.innerHTML = `<option value="">Selecciona un producto (${tipo} · ${lista.length} disponibles)...</option>`;
    lista.forEach((p, idx) => {
      const cat = this.col(p, ["CATEGORIA", "CATEGORÍA"]);
      const nom = this.col(p, ["NOMBRE DEL ARTICULO", "NOMBRE DEL ARTÍCULO", "ARTICULO", "PRODUCTO", "NOMBRE"]);
      const precio = parseMoney(this.col(p, ["PRECIO SIN IVA", "PRECIO"]));
      const opt = document.createElement("option");
      opt.value = idx;
      opt.textContent = `${cat ? "[" + cat + "] " : ""}${nom || "Sin nombre"} — ${formatMoney(precio)}`;
      sel.appendChild(opt);
    });
  },

  agregarItemCatalogo() {
    const tipo = String(this.getVal("selectTipoCot", "CONTADO")).toUpperCase();
    const lista =
      tipo === "ARRENDADO"
        ? APP_STATE.productosArrendados || []
        : APP_STATE.productosContado || [];
    const idx = this.getVal("selectProductoCot");
    const cantidad = Math.max(1, Number(this.getVal("inputCantidadCot", 1)) || 1);

    if (idx === "") {
      alert("Selecciona primero un producto del catálogo.");
      return;
    }

    const p = lista[Number(idx)];
    if (!p) return;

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
      const depActual = parseMoney(this.getVal("inputDepositoCot", 0));
      this.setVal("inputDepositoCot", (depActual + depositoItem).toFixed(2));
    }

    this.setVal("inputCantidadCot", 1);
    this.renderItems();
    this.recalcularTotales();
  },

  agregarItemManual() {
    const nombre = this.getVal("inputManualNombre").trim();
    const descripcion = this.getVal("inputManualDesc").trim();
    const cantidad = Math.max(1, Number(this.getVal("inputManualCant", 1)) || 1);
    const precioUnitario = parseMoney(this.getVal("inputManualPrecio", 0));

    if (!nombre) {
      alert("Escribe el título del concepto personalizado.");
      return;
    }

    this.itemsActuales.push({
      nombre,
      descripcion,
      cantidad,
      precioUnitario,
      importe: cantidad * precioUnitario,
      deposito: 0
    });

    this.setVal("inputManualNombre", "");
    this.setVal("inputManualDesc", "");
    this.setVal("inputManualPrecio", "");
    this.setVal("inputManualCant", 1);

    this.renderItems();
    this.recalcularTotales();
  },

  actualizarItem(index, campo, valor) {
    const item = this.itemsActuales[index];
    if (!item) return;
    if (campo === "cantidad") item.cantidad = Math.max(1, Number(valor) || 1);
    if (campo === "precioUnitario") item.precioUnitario = Math.max(0, parseMoney(valor));
    item.importe = item.cantidad * item.precioUnitario;
    this.renderItems();
    this.recalcularTotales();
  },

  eliminarItem(index) {
    const eliminado = this.itemsActuales[index];
    if (eliminado && eliminado.deposito > 0) {
      const depActual = parseMoney(this.getVal("inputDepositoCot", 0));
      this.setVal("inputDepositoCot", Math.max(0, depActual - eliminado.deposito).toFixed(2));
    }
    this.itemsActuales.splice(index, 1);
    this.renderItems();
    this.recalcularTotales();
  },

  renderItems() {
    const tbody = document.getElementById("tbodyItemsCotizacion");
    if (!tbody) return;
    const moneda = this.getVal("selectMonedaCot", "MXN");

    if (!this.itemsActuales.length) {
      tbody.innerHTML = `<tr><td colspan="5" class="empty-state">Aún no has agregado partidas.</td></tr>`;
      return;
    }

    tbody.innerHTML = this.itemsActuales
      .map(
        (item, idx) => `
      <tr>
        <td>
          <strong>${escapeHtml(item.nombre)}</strong><br />
          <small class="text-muted">${escapeHtml(item.descripcion)}</small>
        </td>
        <td>
          <input type="number" class="form-control btn-sm" min="1" value="${item.cantidad}"
                 onchange="CotizacionesModule.actualizarItem(${idx}, 'cantidad', this.value)" />
        </td>
        <td>
          <input type="number" class="form-control btn-sm" step="0.01" value="${item.precioUnitario}"
                 onchange="CotizacionesModule.actualizarItem(${idx}, 'precioUnitario', this.value)" />
        </td>
        <td><strong>${formatMoney(item.importe, moneda)}</strong></td>
        <td>
          <button type="button" class="btn-icon-danger" onclick="CotizacionesModule.eliminarItem(${idx})">&times;</button>
        </td>
      </tr>
    `
      )
      .join("");
  },

  recalcularTotales() {
    const moneda = this.getVal("selectMonedaCot", "MXN");
    const numRentas = Number(this.getVal("inputNumRentas", 0)) || 0;
    const rentaMes = parseMoney(this.getVal("inputRentaCot", 0));
    const deposito = parseMoney(this.getVal("inputDepositoCot", 0));
    const descuento = parseMoney(this.getVal("inputDescuentoCot", 0));

    const sumaItems = this.itemsActuales.reduce((acc, item) => acc + item.importe, 0);
    const totalRentas = numRentas * rentaMes;
    const subtotal = Math.max(0, sumaItems + totalRentas + deposito - descuento);
    const iva = subtotal * APP_CONFIG.IVA_RATE;
    const total = subtotal + iva;

    const subEl = document.getElementById("cotizacionSubtotal");
    const ivaEl = document.getElementById("cotizacionIva");
    const totEl = document.getElementById("cotizacionTotal");
    if (subEl) subEl.textContent = formatMoney(subtotal, moneda);
    if (ivaEl) ivaEl.textContent = formatMoney(iva, moneda);
    if (totEl) totEl.textContent = formatMoney(total, moneda);

    return { subtotal, iva, total, numRentas, rentaMes, deposito, descuento };
  },

  construirPayload() {
    const calc = this.recalcularTotales();
    return {
      numeroCotizacion: this.getVal("inputFolioCot").trim(),
      fecha: this.getVal("inputFechaCot"),
      estado: "Borrador",
      idProyecto: this.getVal("inputIdProyectoCot").trim(),
      idCliente: this.getVal("inputIdClienteCot").trim() || "CLI",
      cliente: this.getVal("inputClienteManualCot").trim(),
      nomCliente: this.getVal("inputNomClienteCot").trim(),
      domicilio: this.getVal("inputDomicilioCot").trim(),
      ciudadEstado: this.getVal("inputCiudadCot").trim(),
      tipoCotizacion: this.getVal("selectTipoCot", "CONTADO"),
      modalidad: this.getVal("inputModalidadCot").trim(),
      tipoMoneda: this.getVal("selectMonedaCot", "MXN"),
      vigencia: this.getVal("inputVigenciaCot"),
      garantia: this.getVal("inputGarantiaCot").trim(),
      tiempoEntrega: this.getVal("inputEntregaCot").trim(),
      puntoEntrega: this.getVal("inputPuntoEntregaCot").trim(),
      condicionesPago: this.getVal("inputPagoCot").trim(),
      numRentas: calc.numRentas,
      renta: calc.rentaMes,
      deposito: calc.deposito,
      descuento: calc.descuento,
      subtotal: calc.subtotal,
      iva: calc.iva,
      total: calc.total,
      comentarios: this.getVal("inputComentariosCot").trim(),
      informacion: "",
      items: this.itemsActuales
    };
  },

  vistaPreviaActual() {
    if (typeof PDFModule === "undefined") {
      alert("Falta cargar pdf.js en tu repositorio.");
      return;
    }
    const data = this.construirPayload();
    if (!data.cliente) {
      alert("Escribe o selecciona un cliente para generar la vista previa.");
      return;
    }
    PDFModule.abrirPDF(data);
  },

  async guardarCotizacion() {
    const data = this.construirPayload();
    if (!data.cliente) {
      alert("Escribe o selecciona un cliente antes de guardar.");
      return;
    }
    if (!this.itemsActuales.length) {
      alert("Agrega al menos una partida.");
      return;
    }

    const btn = document.getElementById("btnGuardarCotizacion");
    btn.disabled = true;
    btn.textContent = "Guardando...";

    try {
      const res = await API.post({ action: "saveCotizacion", data });
      document.getElementById("modalCotizacion").classList.remove("open");
      await loadAllData();
      if (typeof PDFModule !== "undefined" && confirm(`${res.message || "Cotización guardada"}.\n\n¿Deseas abrir el PDF ahora?`)) {
        data.numeroCotizacion = res.folio || data.numeroCotizacion;
        PDFModule.abrirPDF(data);
      }
    } catch (err) {
      alert("Error al guardar cotización: " + err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = "Guardar Cotización";
    }
  },

  async cambiarEstado(folio, nuevoEstado) {
    try {
      await API.post({ action: "updateEstadoCotizacion", folio, estado: nuevoEstado });
      const cot = APP_STATE.cotizaciones.find((c) => String(c["Numero de Cotizacion"]) === String(folio));
      if (cot) cot["ESTADO"] = nuevoEstado;
    } catch (err) {
      alert("Error al actualizar estado: " + err.message);
      await loadAllData();
    }
  },

  renderHistorial() {
    const tbody = document.getElementById("tbodyCotizaciones");
    if (!tbody) return;

    const query = this.getVal("searchCotizaciones").toLowerCase();
    const filtradas = [...(APP_STATE.cotizaciones || [])].reverse().filter((c) => {
      const texto = `${c["Numero de Cotizacion"] || ""} ${c["CLIENTE"] || ""} ${c["ID PROYECTO"] || ""} ${c["TIPO DE COTIZACION"] || ""}`.toLowerCase();
      return texto.includes(query);
    });

    if (!filtradas.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="empty-state">Aún no hay cotizaciones registradas.</td></tr>`;
      return;
    }

    const estados = ["Borrador", "Enviada", "Aprobada", "Rechazada"];

    tbody.innerHTML = filtradas
      .map((c) => {
        const folio = escapeHtml(c["Numero de Cotizacion"]);
        const moneda = c["TIPO DE MONEDA"] || "MXN";
        const fecha = String(c["Fecha"] || "").slice(0, 10);
        const estadoActual = c["ESTADO"] || "Borrador";

        const opcionesEstado = estados
          .map((est) => `<option value="${est}" ${est === estadoActual ? "selected" : ""}>${est}</option>`)
          .join("");

        return `
        <tr>
          <td><strong>${folio}</strong></td>
          <td>${escapeHtml(fecha)}</td>
          <td>
            ${escapeHtml(c["CLIENTE"])}<br />
            <small class="text-muted">${escapeHtml(c["ID PROYECTO"] || c["TIPO DE COTIZACION"])} · ${(c.items || []).length} partida(s)</small>
          </td>
          <td><strong>${formatMoney(c["TOTAL"], moneda)}</strong></td>
          <td>
            <select class="form-control btn-sm" onchange="CotizacionesModule.cambiarEstado('${folio}', this.value)">
              ${opcionesEstado}
            </select>
          </td>
          <td>
            <button class="btn btn-outline btn-sm" onclick="CotizacionesModule.abrirPdfFolio('${folio}')">PDF</button>
          </td>
        </tr>
      `;
      })
      .join("");
  },

  abrirPdfFolio(folio) {
    if (typeof PDFModule === "undefined") {
      alert("Falta cargar pdf.js en tu repositorio.");
      return;
    }
    const cot = APP_STATE.cotizaciones.find((c) => String(c["Numero de Cotizacion"]) === String(folio));
    if (!cot) return;
    PDFModule.abrirPDF(cot);
  }
};
