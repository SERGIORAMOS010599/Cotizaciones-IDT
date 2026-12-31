const COMENTARIOS_DEFAULT = {
  CONTADO:
    "SE REQUIERE UN ANTICIPO DEL 50% PARA INICIAR EL PROCESO DE ENVÍO O PROGRAMACIÓN DE INSTALACIÓN. EL COSTO DEL SERVICIO TÉCNICO PUEDE VARIAR SEGÚN LA UBICACIÓN O CIUDAD DONDE SE REALICE.",
  ARRENDADO:
    "SE REQUIERE UN ANTICIPO DEL 50% PARA INICIAR EL PROCESO DE ENVÍO O PROGRAMACIÓN DE INSTALACIÓN. EL COSTO DEL SERVICIO TÉCNICO PUEDE VARIAR SEGÚN LA UBICACIÓN O CIUDAD DONDE SE REALICE. LA MODALIDAD DE ARRENDAMIENTO ESTÁ SUJETA A UN CONTRATO CON PLAZO FORZOSO MÍNIMO DE 12 MESES."
};

function actualizarComentariosPorTipo(tipo, forzar = false) {
  const textarea = document.getElementById("inputComentariosCot");
  if (!textarea) return;

  const actual = textarea.value.trim();
  const esTextoDefault =
    actual === "" ||
    actual === COMENTARIOS_DEFAULT.CONTADO ||
    actual === COMENTARIOS_DEFAULT.ARRENDADO ||
    actual === "EL COSTO DEL SERVICIO TÉCNICO PUEDE VARIAR SEGÚN LA CIUDAD DONDE SE REALICE.";

  if (forzar || esTextoDefault) {
    const clave = String(tipo || "CONTADO").toUpperCase().includes("ARREND") ? "ARRENDADO" : "CONTADO";
    textarea.value = COMENTARIOS_DEFAULT[clave];
  }
}

const CotizacionesModule = {
  itemsActuales: [],
  folioEditando: null,
  estadoEditando: "Borrador",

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

  formatDateInput(val) {
    if (!val) return "";
    const str = String(val).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(str)) {
      const [d, m, y] = str.split("/");
      return `${y}-${m}-${d}`;
    }
    const parsed = new Date(str);
    if (!isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
    return "";
  },

  esTipoRenta(tipoCobro) {
    const txt = String(tipoCobro || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
    return txt.includes("mensual") || txt.includes("menusual");
  },

  detectarSiEsRentaPorNombre(nombre) {
    const norm = (s) =>
      String(s || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();
    const target = norm(nombre);
    if (!target) return false;

    const todos = [
      ...(APP_STATE.productosArrendados || []),
      ...(APP_STATE.productosContado || [])
    ];
    const match = todos.find((p) => {
      const nom = this.col(p, ["NOMBRE DEL ARTICULO", "NOMBRE DEL ARTÍCULO", "ARTICULO", "PRODUCTO", "NOMBRE"]);
      return norm(nom) === target;
    });
    if (match) {
      const cobro = this.col(match, ["TIPO DE COBRO", "COBRO"]);
      return this.esTipoRenta(cobro);
    }
    return target.includes("pago mensual") || target.includes("renta mensual");
  },

  esArrendamiento() {
    const tipo = String(this.getVal("selectTipoCot", "")).toUpperCase();
    const mod = String(this.getVal("inputModalidadCot", "")).toUpperCase();
    return tipo === "ARRENDADO" || mod.includes("ARREND");
  },

  getCatalogoActivo() {
    const mod = String(this.getVal("inputModalidadCot", "") || this.getVal("selectTipoCot", "CONTADO")).toUpperCase();
    return mod.includes("ARREND")
      ? APP_STATE.productosArrendados || []
      : APP_STATE.productosContado || [];
  },

  init() {
    document.getElementById("searchCotizaciones")?.addEventListener("input", () => this.renderHistorial());
    const modal = document.getElementById("modalCotizacion");

    const abrirModalNuevo = () => {
      if (!modal) {
        alert("No se encontró el modal #modalCotizacion en index.html");
        return;
      }
      modal.classList.add("open");
      this.prepararModal();
    };

    document
      .querySelectorAll("#btnNuevaCotizacion, #btnNuevaCotizacionTabla, [data-action='nueva-cotizacion']")
      .forEach((btn) => btn.addEventListener("click", abrirModalNuevo));

    const closeModal = () => {
      const tieneDatos =
        this.itemsActuales.length > 0 ||
        this.getVal("inputClienteManualCot").trim() !== "";

      if (tieneDatos) {
        const msg = this.folioEditando
          ? "Tienes cambios sin guardar en esta cotización. ¿Seguro que deseas cerrar?"
          : "Tienes datos capturados en esta cotización. ¿Seguro que deseas cerrar y descartarlos?";
        if (!confirm(msg)) return;
      }

      this.folioEditando = null;
      this.estadoEditando = "Borrador";
      this.cerrarDropdownClientes();
      this.cerrarDropdownProductos();
      modal?.classList.remove("open");
    };

    document.getElementById("closeModalCotizacion")?.addEventListener("click", closeModal);
    document.getElementById("btnCancelarCotizacion")?.addEventListener("click", closeModal);

    // Combobox de Clientes
    const inputCli = document.getElementById("inputClienteManualCot");
    inputCli?.addEventListener("focus", () => this.renderDropdownClientes(inputCli.value));
    inputCli?.addEventListener("input", () => {
      this.renderDropdownClientes(inputCli.value);
      this.sugerirIdYFolio();
    });
    inputCli?.addEventListener("blur", () => {
      setTimeout(() => this.cerrarDropdownClientes(), 160);
    });

    // Combobox de Productos
    const inputProd = document.getElementById("inputBuscarProductoCot");
    inputProd?.addEventListener("focus", () => this.renderDropdownProductos(inputProd.value));
    inputProd?.addEventListener("input", () => {
      this.setVal("selectedProductoIdxCot", "");
      this.renderDropdownProductos(inputProd.value);
    });
    inputProd?.addEventListener("blur", () => {
      setTimeout(() => this.cerrarDropdownProductos(), 160);
    });

    document.getElementById("inputIdClienteCot")?.addEventListener("input", () => this.actualizarFolio());
    document.getElementById("inputFechaCot")?.addEventListener("change", () => this.actualizarFolio());

    document.getElementById("selectTipoCot")?.addEventListener("change", () => {
      const val = this.getVal("selectTipoCot", "CONTADO");
      this.setVal("inputModalidadCot", val);
      this.limpiarBuscadorProducto();
      this.sincronizarDepositoSiArrendamiento();
      actualizarComentariosPorTipo(val);
      this.recalcularTotales();
    });

    document.getElementById("inputModalidadCot")?.addEventListener("change", () => {
      const val = this.getVal("inputModalidadCot", "CONTADO");
      this.setVal("selectTipoCot", val);
      this.limpiarBuscadorProducto();
      this.sincronizarDepositoSiArrendamiento();
      actualizarComentariosPorTipo(val);
      this.recalcularTotales();
    });

    document.getElementById("inputRentaCot")?.addEventListener("input", () => {
      this.sincronizarDepositoSiArrendamiento();
      this.recalcularTotales();
    });

    document.getElementById("btnAgregarItem")?.addEventListener("click", () => this.agregarItemCatalogo());
    document.getElementById("btnAgregarManual")?.addEventListener("click", () => this.agregarItemManual());
    document.getElementById("btnVistaPreviaPdf")?.addEventListener("click", () => this.vistaPreviaActual());
    document.getElementById("btnGuardarCotizacion")?.addEventListener("click", () => this.guardarCotizacion());

    ["inputNumRentas", "inputDepositoCot", "inputDescuentoCot", "selectMonedaCot"].forEach((id) => {
      document.getElementById(id)?.addEventListener("input", () => {
        this.renderItems();
        this.recalcularTotales();
      });
    });
  },

  syncCatalogos() {
    const ddCli = document.getElementById("dropdownClientesCot");
    if (ddCli?.classList.contains("open")) {
      this.renderDropdownClientes(this.getVal("inputClienteManualCot"));
    }
    const ddProd = document.getElementById("dropdownProductosCot");
    if (ddProd?.classList.contains("open")) {
      this.renderDropdownProductos(this.getVal("inputBuscarProductoCot"));
    }
  },

  limpiarBuscadorProducto() {
    this.setVal("inputBuscarProductoCot", "");
    this.setVal("selectedProductoIdxCot", "");
    this.cerrarDropdownProductos();
  },

  actualizarHeaderModal(titulo, textoBoton) {
    const h2 = document.querySelector("#modalCotizacion .modal-header h2");
    if (h2) h2.textContent = titulo;
    const btn = document.getElementById("btnGuardarCotizacion");
    if (btn) btn.textContent = textoBoton;
  },

  prepararModal() {
    this.folioEditando = null;
    this.estadoEditando = "Borrador";
    this.itemsActuales = [];
    document.getElementById("formCotizacion")?.reset();
    this.actualizarHeaderModal("Nueva Cotización", "Guardar Cotización");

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
    this.setVal("selectTipoCot", "CONTADO");
    this.setVal("inputModalidadCot", "CONTADO");
    actualizarComentariosPorTipo("CONTADO", true);

    this.limpiarBuscadorProducto();
    this.actualizarFolio();
    this.renderItems();
    this.recalcularTotales();

    const sinCatalogo =
      (!APP_STATE.productosContado || APP_STATE.productosContado.length === 0) &&
      (!APP_STATE.clientes || APP_STATE.clientes.length === 0);
    if (sinCatalogo && typeof loadAllData === "function") {
      loadAllData();
    }
  },

  editarCotizacion(folio) {
    const cot = (APP_STATE.cotizaciones || []).find(
      (c) => String(c["Numero de Cotizacion"]) === String(folio)
    );
    if (!cot) {
      alert("No se encontró la cotización seleccionada.");
      return;
    }

    const modal = document.getElementById("modalCotizacion");
    if (!modal) return;

    document.getElementById("formCotizacion")?.reset();
    this.folioEditando = String(cot["Numero de Cotizacion"]);
    this.estadoEditando = this.col(cot, ["ESTADO"]) || "Borrador";
    this.actualizarHeaderModal(`Editar Cotización · ${this.folioEditando}`, "Guardar Cambios");

    const tipoRaw = String(
      this.col(cot, ["TIPO DE COTIZACION", "MODALIDAD"]) || "CONTADO"
    ).toUpperCase();
    const tipoNorm = tipoRaw.includes("ARREND") ? "ARRENDADO" : "CONTADO";

    this.setVal("inputFolioCot", this.folioEditando);
    this.setVal("inputFechaCot", this.formatDateInput(this.col(cot, ["Fecha", "FECHA"])));
    this.setVal("inputVigenciaCot", this.formatDateInput(this.col(cot, ["VIGENCIA"])));
    this.setVal("inputClienteManualCot", this.col(cot, ["CLIENTE"]));
    this.setVal("inputIdClienteCot", this.col(cot, ["ID DEL CLIENTE"]));
    this.setVal("inputNomClienteCot", this.col(cot, ["NOM CLIENTE"]));
    this.setVal("inputDomicilioCot", this.col(cot, ["DOMICILIO"]));
    this.setVal("inputCiudadCot", this.col(cot, ["CIUDAD Y ESTADO"]));
    this.setVal("selectTipoCot", tipoNorm);
    this.setVal("inputModalidadCot", tipoNorm);
    this.setVal("selectMonedaCot", this.col(cot, ["TIPO DE MONEDA"]) || "MXN");
    this.setVal("inputIdProyectoCot", this.col(cot, ["ID PROYECTO"]));
    this.setVal("inputGarantiaCot", this.col(cot, ["GARANTIA", "GARANTÍA"]));
    this.setVal("inputEntregaCot", this.col(cot, ["TIEMPO DE ENTREGA"]));
    this.setVal("inputPuntoEntregaCot", this.col(cot, ["PUNTO DE ENTREGA"]));
    this.setVal("inputPagoCot", this.col(cot, ["CONDICIONES DE PAGO"]));
    this.setVal("inputComentariosCot", this.col(cot, ["COMENTARIOS O INSTRUCCIONES ESPECIALES"]));
    this.setVal("inputNumRentas", Number(this.col(cot, ["NUM DE RENTAS"])) || 0);
    this.setVal("inputRentaCot", parseMoney(this.col(cot, ["RENTA"])));
    this.setVal("inputDepositoCot", parseMoney(this.col(cot, ["DEPOSITO", "DEPÓSITO"])));
    this.setVal("inputDescuentoCot", parseMoney(this.col(cot, ["DESCUENTO"])));

    this.itemsActuales = (cot.items || []).map((i) => {
      const nombre = String(i["SERVICIO/PRODUCTO"] ?? i.nombre ?? "");
      const descripcion = String(i["DESCRIPCION"] ?? i.descripcion ?? "");
      const cantidad = Math.max(1, Number(i["CANTIDAD"] ?? i.cantidad) || 1);
      const precioUnitario = parseMoney(i["PRECIO UNITARIO"] ?? i.precioUnitario);
      const importe = parseMoney(i["IMPORTE"] ?? i.importe) || cantidad * precioUnitario;
      const esRenta = this.detectarSiEsRentaPorNombre(nombre);

      return {
        nombre,
        descripcion,
        tipoCobro: esRenta ? "RENTA MENSUAL" : "PAGO UNICO",
        esRenta,
        cantidad,
        precioUnitario,
        importe
      };
    });

    this.limpiarBuscadorProducto();
    this.renderItems();
    this.recalcularTotales();
    modal.classList.add("open");
  },

  /* ---------- Combobox Clientes ---------- */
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
    const modRaw = String(this.col(c, ["MODALIDAD", "Modalidad"]) || "").toUpperCase();
    const modNormalizada = modRaw.includes("ARREND") ? "ARRENDADO" : "CONTADO";
    const renta = parseMoney(this.col(c, ["Costo Renta (Mes)", "Costo Renta", "Renta"]));

    this.setVal("inputClienteManualCot", razon || "");
    this.setVal("inputModalidadCot", modNormalizada);
    this.setVal("selectTipoCot", modNormalizada);
    actualizarComentariosPorTipo(modNormalizada);
    this.limpiarBuscadorProducto();

    const tieneRentasItems = this.itemsActuales.some((i) => i.esRenta);
    if (!tieneRentasItems) {
      this.setVal("inputRentaCot", renta);
    }

    this.sincronizarDepositoSiArrendamiento();
    this.cerrarDropdownClientes();
    this.sugerirIdYFolio();
    this.recalcularTotales();
  },

  /* ---------- Combobox Productos ---------- */
  renderDropdownProductos(filtro = "") {
    const dd = document.getElementById("dropdownProductosCot");
    if (!dd) return;

    const tipo = this.esArrendamiento() ? "ARRENDADO" : "CONTADO";
    const lista = this.getCatalogoActivo();

    if (!lista.length) {
      dd.innerHTML = `<div class="combobox-empty">Cargando productos (${tipo})...</div>`;
      dd.classList.add("open");
      return;
    }

    const norm = (s) =>
      String(s || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();

    const palabras = norm(filtro).trim().split(/\s+/).filter(Boolean);

    const coincidencias = lista
      .map((p, idx) => {
        const cat = String(this.col(p, ["CATEGORIA", "CATEGORÍA"]) || "");
        const sub = String(this.col(p, ["SUBCATEGORIA", "SUBCATEGORÍA"]) || "");
        const nom = String(this.col(p, ["NOMBRE DEL ARTICULO", "NOMBRE DEL ARTÍCULO", "ARTICULO", "PRODUCTO", "NOMBRE"]) || "");
        const desc = String(this.col(p, ["DESCRIPCION", "DESCRIPCIÓN"]) || "");
        const cobro = String(this.col(p, ["TIPO DE COBRO", "COBRO"]) || "");
        const precio = parseMoney(this.col(p, ["PRECIO SIN IVA", "PRECIO"]));
        const searchable = norm(`${cat} ${sub} ${nom} ${desc} ${cobro}`);
        return { idx, cat, sub, nom, desc, cobro, precio, searchable };
      })
      .filter((item) => palabras.every((w) => item.searchable.includes(w)))
      .slice(0, 60);

    if (!coincidencias.length) {
      dd.innerHTML = `<div class="combobox-empty">No se encontraron productos en ${tipo}.</div>`;
      dd.classList.add("open");
      return;
    }

    dd.innerHTML = coincidencias
      .map(
        (item) => `
        <div class="combobox-item" onmousedown="CotizacionesModule.seleccionarProducto(${item.idx})">
          <div>
            <div class="combobox-item-main">${escapeHtml(item.nom || "Sin nombre")}</div>
            <div class="combobox-item-sub">${escapeHtml(item.cat)}${item.sub ? " · " + escapeHtml(item.sub) : ""} · ${escapeHtml(item.cobro || "-")}</div>
          </div>
          <div class="combobox-item-sub"><strong>${formatMoney(item.precio)}</strong></div>
        </div>
      `
      )
      .join("");

    dd.classList.add("open");
  },

  cerrarDropdownProductos() {
    document.getElementById("dropdownProductosCot")?.classList.remove("open");
  },

  seleccionarProducto(idx) {
    const lista = this.getCatalogoActivo();
    const p = lista[Number(idx)];
    if (!p) return;

    const nom = this.col(p, ["NOMBRE DEL ARTICULO", "NOMBRE DEL ARTÍCULO", "ARTICULO", "PRODUCTO", "NOMBRE"]);
    const precio = parseMoney(this.col(p, ["PRECIO SIN IVA", "PRECIO"]));

    this.setVal("selectedProductoIdxCot", idx);
    this.setVal("inputBuscarProductoCot", `${nom || "Sin nombre"} — ${formatMoney(precio)}`);
    this.cerrarDropdownProductos();
  },

  /* ---------- Folio ---------- */
  sugerirIdYFolio() {
    if (this.folioEditando) return;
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
    if (this.folioEditando) return;
    const fecha = this.getVal("inputFechaCot") || new Date().toISOString().slice(0, 10);
    const [y, m, d] = fecha.split("-");
    const ddmmyy = `${d}${m}${y.slice(-2)}`;
    const idCli = (this.getVal("inputIdClienteCot") || "CLI").trim().toUpperCase();
    const consecutivo = String((APP_STATE.cotizaciones || []).length + 1).padStart(3, "0");
    this.setVal("inputFolioCot", `${ddmmyy}-${idCli}${consecutivo}`);
  },

  /* ---------- Partidas, Rentas y Depósito ---------- */
  sincronizarDepositoSiArrendamiento() {
    if (this.esArrendamiento()) {
      const rentaActual = parseMoney(this.getVal("inputRentaCot", 0));
      this.setVal("inputDepositoCot", rentaActual.toFixed(2));
    }
  },

  sincronizarRentasDesdeItems() {
    const itemsRenta = this.itemsActuales.filter((i) => i.esRenta);
    if (itemsRenta.length > 0) {
      const sumaRentas = itemsRenta.reduce((acc, i) => acc + i.importe, 0);
      this.setVal("inputRentaCot", sumaRentas.toFixed(2));
      const numActual = Number(this.getVal("inputNumRentas", 0)) || 0;
      if (numActual === 0) {
        this.setVal("inputNumRentas", 1);
      }
    }
    this.sincronizarDepositoSiArrendamiento();
  },

  agregarItemCatalogo() {
    const lista = this.getCatalogoActivo();
    const idx = this.getVal("selectedProductoIdxCot");
    const cantidad = Math.max(1, Number(this.getVal("inputCantidadCot", 1)) || 1);

    if (idx === "") {
      alert("Escribe para buscar y selecciona un producto de la lista.");
      return;
    }

    const p = lista[Number(idx)];
    if (!p) return;

    const nombre = this.col(p, ["NOMBRE DEL ARTICULO", "NOMBRE DEL ARTÍCULO", "ARTICULO", "PRODUCTO", "NOMBRE"]);
    const descripcion = this.col(p, ["DESCRIPCION", "DESCRIPCIÓN"]);
    const tipoCobro = this.col(p, ["TIPO DE COBRO", "COBRO"]);
    const precioUnitario = parseMoney(this.col(p, ["PRECIO SIN IVA", "PRECIO"]));
    const esRenta = this.esTipoRenta(tipoCobro);

    this.itemsActuales.push({
      nombre,
      descripcion,
      tipoCobro,
      esRenta,
      cantidad,
      precioUnitario,
      importe: cantidad * precioUnitario
    });

    this.limpiarBuscadorProducto();
    this.setVal("inputCantidadCot", 1);
    this.sincronizarRentasDesdeItems();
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
      tipoCobro: "PAGO UNICO",
      esRenta: false,
      cantidad,
      precioUnitario,
      importe: cantidad * precioUnitario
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

    if (campo === "nombre") {
      item.nombre = String(valor || "");
      return;
    }
    if (campo === "descripcion") {
      item.descripcion = String(valor || "");
      return;
    }
    if (campo === "cantidad") item.cantidad = Math.max(1, Number(valor) || 1);
    if (campo === "precioUnitario") item.precioUnitario = Math.max(0, parseMoney(valor));

    item.importe = item.cantidad * item.precioUnitario;

    if (item.esRenta) {
      this.sincronizarRentasDesdeItems();
    }
    this.renderItems();
    this.recalcularTotales();
  },

  eliminarItem(index) {
    const eliminado = this.itemsActuales[index];
    this.itemsActuales.splice(index, 1);

    if (eliminado && eliminado.esRenta) {
      const quedanRentas = this.itemsActuales.some((i) => i.esRenta);
      if (quedanRentas) {
        this.sincronizarRentasDesdeItems();
      } else {
        this.setVal("inputRentaCot", "0");
        this.setVal("inputNumRentas", 0);
        this.sincronizarDepositoSiArrendamiento();
      }
    }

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
          <div class="item-edit-stack">
            <input
              type="text"
              class="form-control item-edit-name"
              value="${escapeHtml(item.nombre)}"
              placeholder="Nombre del producto o concepto"
              oninput="CotizacionesModule.actualizarItem(${idx}, 'nombre', this.value)"
            />
            <textarea
              class="form-control item-edit-desc"
              rows="2"
              placeholder="Descripción para el PDF"
              oninput="CotizacionesModule.actualizarItem(${idx}, 'descripcion', this.value)"
            >${escapeHtml(item.descripcion)}</textarea>
            ${item.esRenta ? `<div><span class="badge">Renta mensual (sumada en renta)</span></div>` : ""}
          </div>
        </td>
        <td>
          <input
            type="number"
            class="form-control btn-sm"
            min="1"
            value="${item.cantidad}"
            onchange="CotizacionesModule.actualizarItem(${idx}, 'cantidad', this.value)"
          />
        </td>
        <td>
          <input
            type="number"
            class="form-control btn-sm"
            step="0.01"
            value="${item.precioUnitario}"
            onchange="CotizacionesModule.actualizarItem(${idx}, 'precioUnitario', this.value)"
          />
        </td>
        <td>
          <strong>${formatMoney(item.importe, moneda)}</strong>
        </td>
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

    const sumaItemsNoRenta = this.itemsActuales
      .filter((item) => !item.esRenta)
      .reduce((acc, item) => acc + item.importe, 0);

    const totalRentas = numRentas * rentaMes;
    const subtotal = Math.max(0, sumaItemsNoRenta + totalRentas + deposito - descuento);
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
      estado: this.folioEditando ? this.estadoEditando : "Borrador",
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

    const esEdicion = Boolean(this.folioEditando);
    const btn = document.getElementById("btnGuardarCotizacion");
    btn.disabled = true;
    btn.textContent = esEdicion ? "Actualizando..." : "Guardando...";

    try {
      const res = esEdicion
        ? await API.post({ action: "updateCotizacion", folioOriginal: this.folioEditando, data })
        : await API.post({ action: "saveCotizacion", data });

      this.folioEditando = null;
      this.estadoEditando = "Borrador";
      document.getElementById("modalCotizacion").classList.remove("open");
      await loadAllData();

      if (
        typeof PDFModule !== "undefined" &&
        confirm(`${res.message || "Cotización guardada"}.\n\n¿Deseas abrir el PDF ahora?`)
      ) {
        data.numeroCotizacion = res.folio || data.numeroCotizacion;
        PDFModule.abrirPDF(data);
      }
    } catch (err) {
      alert("Error al guardar cotización: " + err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = esEdicion ? "Guardar Cambios" : "Guardar Cotización";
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
          <td>
            <button
              type="button"
              class="folio-link"
              onclick="CotizacionesModule.editarCotizacion('${folio}')"
              title="Clic para editar esta cotización"
            >${folio}</button>
          </td>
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
