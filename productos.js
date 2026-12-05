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

  init() {
    document.getElementById("searchProductos")?.addEventListener("input", () => this.render());

    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        this.tipoActivo = btn.dataset.tipo;
        this.render();
      });
    });

    const modal = document.getElementById("modalProducto");
    document.getElementById("btnNuevoProducto")?.addEventListener("click", () => {
      document.getElementById("prodTipo").value = this.tipoActivo;
      this.toggleDepositoField();
      modal.classList.add("open");
    });
    document.getElementById("closeModalProducto")?.addEventListener("click", () => modal.classList.remove("open"));
    document.getElementById("btnCancelarProducto")?.addEventListener("click", () => modal.classList.remove("open"));
    document.getElementById("prodTipo")?.addEventListener("change", () => this.toggleDepositoField());

    document.getElementById("formProducto")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      await this.guardarProducto();
    });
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
      tbody.innerHTML = `<tr><td colspan="5" class="empty-state">No se encontraron productos en ${this.tipoActivo}.</td></tr>`;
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

        return `
          <tr>
            <td>
              <strong>${escapeHtml(nom || "Sin nombre")}</strong><br />
              <small class="text-muted">${escapeHtml(cat)}${sub ? " · " + escapeHtml(sub) : ""}</small>
            </td>
            <td>${escapeHtml(desc || "-")}</td>
            <td><span class="badge">${escapeHtml(cobro || "-")}</span></td>
            <td><strong>${formatMoney(precio)}</strong></td>
            <td>${this.tipoActivo === "ARRENDADO" ? formatMoney(deposito) : "-"}</td>
          </tr>
        `;
      })
      .join("");
  },

  async guardarProducto() {
    const btn = document.getElementById("btnGuardarProducto");
    btn.disabled = true;
    btn.textContent = "Guardando...";

    try {
      const tipo = document.getElementById("prodTipo").value;
      const data = {
        categoria: document.getElementById("prodCategoria").value.trim(),
        subcategoria: document.getElementById("prodSubcategoria").value.trim(),
        nombre: document.getElementById("prodNombre").value.trim(),
        descripcion: document.getElementById("prodDescripcion").value.trim(),
        tipoCobro: document.getElementById("prodTipoCobro").value.trim(),
        precioSinIva: Number(document.getElementById("prodPrecio").value) || 0,
        depositoUnicoSinIva: Number(document.getElementById("prodDeposito").value) || 0,
        comisionContado: Number(document.getElementById("prodComision").value) || 0
      };

      await API.post({ action: "addProducto", tipo, data });
      document.getElementById("formProducto").reset();
      document.getElementById("modalProducto").classList.remove("open");
      await loadAllData();
    } catch (err) {
      alert("Error al guardar producto: " + err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = "Guardar Producto";
    }
  }
};
