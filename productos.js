function getColValue(obj, candidates) {
  if (!obj) return "";
  const normalize = (s) =>
    String(s)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();

  const keys = Object.keys(obj);
  for (const cand of candidates) {
    const target = normalize(cand);
    const match = keys.find((k) => normalize(k) === target);
    if (match !== undefined && obj[match] !== "" && obj[match] !== null) {
      return obj[match];
    }
  }
  return "";
}

const ProductosModule = {
  tipoActivo: "CONTADO",
  selectedRowIndex: null,

  init() {
    document.getElementById("searchProductos")?.addEventListener("input", () => this.render());

    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        this.tipoActivo = btn.dataset.tipo;
        this.selectedRowIndex = null;
        this.render();
      });
    });

    const tbody = document.getElementById("tbodyProductos");
    tbody?.addEventListener("click", (e) => {
      const tr = e.target.closest("tr[data-row-index]");
      if (!tr) return;
      this.selectedRowIndex = Number(tr.dataset.rowIndex);
      tbody.querySelectorAll("tr").forEach((r) => r.classList.remove("row-selected"));
      tr.classList.add("row-selected");
      this.syncEditButton();
    });

    tbody?.addEventListener("dblclick", (e) => {
      const tr = e.target.closest("tr[data-row-index]");
      if (!tr) return;
      this.selectedRowIndex = Number(tr.dataset.rowIndex);
      this.abrirModalEdicion();
    });

    const modal = document.getElementById("modalProducto");
    document.getElementById("btnNuevoProducto")?.addEventListener("click", () => this.abrirModalNuevo());
    document.getElementById("btnEditarProducto")?.addEventListener("click", () => this.abrirModalEdicion());
    document.getElementById("closeModalProducto")?.addEventListener("click", () => modal?.classList.remove("open"));
    document.getElementById("btnCancelarProducto")?.addEventListener("click", () => modal?.classList.remove("open"));
    document.getElementById("prodTipo")?.addEventListener("change", () => this.toggleDepositoField());

    modal?.addEventListener("click", (e) => {
      if (e.target === modal) modal.classList.remove("open");
    });

    document.getElementById("formProducto")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      await this.guardarProducto();
    });

    this.syncEditButton();
  },

  syncEditButton() {
    const btnEdit = document.getElementById("btnEditarProducto");
    if (btnEdit) btnEdit.disabled = !this.selectedRowIndex;
  },

  abrirModalNuevo() {
    document.getElementById("formProducto").reset();
    document.getElementById("prodRowIndex").value = "";
    document.getElementById("modalProductoTitle").textContent = "Nuevo Producto";
    document.getElementById("btnGuardarProducto").textContent = "Guardar Producto";

    const selTipo = document.getElementById("prodTipo");
    selTipo.value = this.tipoActivo;
    selTipo.disabled = false;
    this.toggleDepositoField();

    document.getElementById("modalProducto").classList.add("open");
  },

  abrirModalEdicion() {
    if (!this.selectedRowIndex) {
      alert("Haz clic primero sobre el producto que deseas editar.");
      return;
    }

    const lista =
      this.tipoActivo === "ARRENDADO"
        ? APP_STATE.productosArrendados || []
        : APP_STATE.productosContado || [];

    const p = lista.find((item) => Number(item._rowIndex) === this.selectedRowIndex);
    if (!p) {
      alert("No se encontró el producto seleccionado.");
      return;
    }

    document.getElementById("prodRowIndex").value = p._rowIndex;
    document.getElementById("modalProductoTitle").textContent = "Editar Producto";
    document.getElementById("btnGuardarProducto").textContent = "Guardar Cambios";

    const selTipo = document.getElementById("prodTipo");
    selTipo.value = this.tipoActivo;
    selTipo.disabled = true;
    this.toggleDepositoField();

    document.getElementById("prodCategoria").value = getColValue(p, ["CATEGORIA", "CATEGORÍA"]);
    document.getElementById("prodSubcategoria").value = getColValue(p, ["SUBCATEGORIA", "SUBCATEGORÍA"]);
    document.getElementById("prodNombre").value = getColValue(p, ["NOMBRE DEL ARTICULO", "NOMBRE DEL ARTÍCULO", "ARTICULO", "PRODUCTO", "NOMBRE"]);
    document.getElementById("prodDescripcion").value = getColValue(p, ["DESCRIPCION", "DESCRIPCIÓN"]);
    document.getElementById("prodTipoCobro").value = getColValue(p, ["TIPO DE COBRO", "COBRO"]);
    document.getElementById("prodPrecio").value = parseMoney(getColValue(p, ["PRECIO SIN IVA", "PRECIO"]));
    document.getElementById("prodDeposito").value = parseMoney(getColValue(p, ["DEPOSITO UNICO SIN IVA", "DEPÓSITO ÚNICO SIN IVA", "DEPOSITO"]));
    document.getElementById("prodComision").value = "";

    document.getElementById("modalProducto").classList.add("open");
  },

  toggleDepositoField() {
    const isArrendado = document.getElementById("prodTipo").value === "ARRENDADO";
    const group = document.getElementById("groupDepositoProd");
    if (group) group.style.display = isArrendado ? "flex" : "none";
  },

  render() {
    const tbody = document.getElementById("tbodyProductos");
    if (!tbody) return;

    const query = (document.getElementById("searchProductos")?.value || "").toLowerCase();
    const lista =
      this.tipoActivo === "ARRENDADO"
        ? APP_STATE.productosArrendados || []
        : APP_STATE.productosContado || [];

    const filtrados = lista.filter((p) => {
      const cat = getColValue(p, ["CATEGORIA", "CATEGORÍA"]);
      const sub = getColValue(p, ["SUBCATEGORIA", "SUBCATEGORÍA"]);
      const nom = getColValue(p, ["NOMBRE DEL ARTICULO", "NOMBRE DEL ARTÍCULO", "ARTICULO", "PRODUCTO", "NOMBRE"]);
      const desc = getColValue(p, ["DESCRIPCION", "DESCRIPCIÓN"]);
      const texto = `${cat} ${sub} ${nom} ${desc}`.toLowerCase();
      return texto.includes(query);
    });

    if (!filtrados.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="empty-state">No se encontraron productos en ${this.tipoActivo}.</td></tr>`;
      this.selectedRowIndex = null;
      this.syncEditButton();
      return;
    }

    tbody.innerHTML = filtrados
      .map((p) => {
        const cat = getColValue(p, ["CATEGORIA", "CATEGORÍA"]);
        const sub = getColValue(p, ["SUBCATEGORIA", "SUBCATEGORÍA"]);
        const nom = getColValue(p, ["NOMBRE DEL ARTICULO", "NOMBRE DEL ARTÍCULO", "ARTICULO", "PRODUCTO", "NOMBRE"]);
        const desc = getColValue(p, ["DESCRIPCION", "DESCRIPCIÓN"]);
        const cobro = getColValue(p, ["TIPO DE COBRO", "COBRO"]);
        const precio = getColValue(p, ["PRECIO SIN IVA", "PRECIO"]);
        const deposito = getColValue(p, ["DEPOSITO UNICO SIN IVA", "DEPÓSITO ÚNICO SIN IVA", "DEPOSITO"]);
        const isSelected = Number(p._rowIndex) === this.selectedRowIndex ? "row-selected" : "";

        return `
          <tr data-row-index="${p._rowIndex}" class="${isSelected}">
            <td>
              <strong>${escapeHtml(nom || "Sin nombre")}</strong><br />
              <small class="text-muted">${escapeHtml(cat || "-")}</small>
            </td>
            <td><span class="badge">${escapeHtml(sub || "-")}</span></td>
            <td>${escapeHtml(desc || "-")}</td>
            <td><span class="badge">${escapeHtml(cobro || "-")}</span></td>
            <td><strong>${formatMoney(precio)}</strong></td>
            <td>${this.tipoActivo === "ARRENDADO" ? formatMoney(deposito) : "-"}</td>
          </tr>
        `;
      })
      .join("");

    this.syncEditButton();
  },

  async guardarProducto() {
    const btn = document.getElementById("btnGuardarProducto");
    const rowIndex = Number(document.getElementById("prodRowIndex").value) || 0;
    const isEdit = rowIndex >= 2;

    btn.disabled = true;
    btn.textContent = isEdit ? "Actualizando..." : "Guardando...";

    try {
      const tipo = document.getElementById("prodTipo").value;
      const comisionRaw = document.getElementById("prodComision").value.trim();

      const data = {
        categoria: document.getElementById("prodCategoria").value.trim(),
        subcategoria: document.getElementById("prodSubcategoria").value.trim(),
        nombre: document.getElementById("prodNombre").value.trim(),
        descripcion: document.getElementById("prodDescripcion").value.trim(),
        tipoCobro: document.getElementById("prodTipoCobro").value.trim(),
        precioSinIva: parseMoney(document.getElementById("prodPrecio").value),
        depositoUnicoSinIva: parseMoney(document.getElementById("prodDeposito").value),
        comisionContado: comisionRaw === "" ? null : parseMoney(comisionRaw)
      };

      if (isEdit) {
        await API.post({ action: "updateProducto", tipo, rowIndex, data });
      } else {
        await API.post({ action: "addProducto", tipo, data });
      }

      document.getElementById("formProducto").reset();
      document.getElementById("modalProducto").classList.remove("open");
      this.selectedRowIndex = null;
      await loadAllData();
    } catch (err) {
      alert("Error al guardar producto: " + err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = isEdit ? "Guardar Cambios" : "Guardar Producto";
    }
  }
};
