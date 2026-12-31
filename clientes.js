const ClientesModule = {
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
    document.getElementById("searchClientes")?.addEventListener("input", () => this.render());

    const modal = document.getElementById("modalCliente");
    document.getElementById("btnNuevoCliente")?.addEventListener("click", () => this.abrirNuevo());
    document.getElementById("closeModalCliente")?.addEventListener("click", () => modal?.classList.remove("open"));
    document.getElementById("btnCancelarCliente")?.addEventListener("click", () => modal?.classList.remove("open"));

    modal?.addEventListener("click", (e) => {
      if (e.target === modal) modal.classList.remove("open");
    });

    document.getElementById("tbodyClientes")?.addEventListener("click", (e) => {
      const btn = e.target.closest(".btn-edit-cliente");
      if (!btn) return;
      const idx = Number(btn.dataset.idx);
      this.abrirEditar(idx);
    });

    document.getElementById("formCliente")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      await this.guardarCliente();
    });
  },

  abrirNuevo() {
    document.getElementById("formCliente")?.reset();
    document.getElementById("cliRowIndex").value = "";
    const title = document.getElementById("modalClienteTitle");
    if (title) title.textContent = "Nuevo Cliente";
    const btn = document.getElementById("btnGuardarCliente");
    if (btn) btn.textContent = "Guardar Cliente";
    document.getElementById("modalCliente")?.classList.add("open");
  },

  abrirEditar(index) {
    const c = (APP_STATE.clientes || [])[index];
    if (!c) return;

    const razon = this.col(c, ["Razón Social", "Razon Social", "Cliente"]);
    const plat = this.col(c, ["PLATAFORMA", "Plataforma"]);
    const mod = this.col(c, ["MODALIDAD", "Modalidad"]);
    const serv = this.col(c, ["SERVICIO", "Servicio", "Plataforma_2", "PLATAFORMA_2"]);
    const renta = this.col(c, ["Costo Renta (Mes)", "Costo Renta", "Renta"]);

    // Usa _rowIndex/rowIndex si tu backend lo manda; si no, calcula fila (encabezado = fila 1)
    const rowIndex = c._rowIndex || c.rowIndex || index + 2;

    document.getElementById("cliRowIndex").value = rowIndex;
    document.getElementById("cliRazonSocial").value = razon || "";
    document.getElementById("cliPlataforma").value = plat || "";
    document.getElementById("cliModalidad").value = mod || "";
    document.getElementById("cliServicio").value = serv || "";
    document.getElementById("cliCostoRenta").value = Number(renta) || 0;

    const title = document.getElementById("modalClienteTitle");
    if (title) title.textContent = "Editar Cliente";
    const btn = document.getElementById("btnGuardarCliente");
    if (btn) btn.textContent = "Guardar Cambios";
    document.getElementById("modalCliente")?.classList.add("open");
  },

  render() {
    const tbody = document.getElementById("tbodyClientes");
    if (!tbody) return;

    const query = (document.getElementById("searchClientes")?.value || "").toLowerCase();
    const lista = APP_STATE.clientes || [];

    const filtrados = lista
      .map((c, idx) => ({ c, idx }))
      .filter(({ c }) => {
        const razon = this.col(c, ["Razón Social", "Razon Social", "Cliente"]);
        const plat1 = this.col(c, ["PLATAFORMA", "Plataforma"]);
        const mod = this.col(c, ["MODALIDAD", "Modalidad"]);
        const serv = this.col(c, ["SERVICIO", "Servicio", "Plataforma_2", "PLATAFORMA_2"]);
        const texto = `${razon} ${plat1} ${mod} ${serv}`.toLowerCase();
        return texto.includes(query);
      });

    if (!filtrados.length) {
      tbody.innerHTML = `<tr><td colspan="5" class="empty-state">No se encontraron clientes.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtrados
      .map(({ c, idx }) => {
        const razon = this.col(c, ["Razón Social", "Razon Social", "Cliente"]);
        const plat1 = this.col(c, ["PLATAFORMA", "Plataforma"]);
        const mod = this.col(c, ["MODALIDAD", "Modalidad"]);
        const serv = this.col(c, ["SERVICIO", "Servicio", "Plataforma_2", "PLATAFORMA_2"]);
        const renta = this.col(c, ["Costo Renta (Mes)", "Costo Renta", "Renta"]);

        return `
          <tr>
            <td>
              <button
                type="button"
                class="btn-edit-cliente"
                data-idx="${idx}"
                style="background:none;border:none;padding:0;color:#e5c158;font-weight:600;cursor:pointer;text-align:left;text-decoration:underline;font-family:inherit;font-size:inherit;"
                title="Clic para editar cliente"
              >${escapeHtml(razon || "Sin nombre")}</button>
            </td>
            <td>${escapeHtml(plat1 || "-")}</td>
            <td><span class="badge">${escapeHtml(mod || "N/A")}</span></td>
            <td>${escapeHtml(serv || "-")}</td>
            <td><strong>${formatMoney(renta)}</strong></td>
          </tr>
        `;
      })
      .join("");
  },

  async guardarCliente() {
    const btn = document.getElementById("btnGuardarCliente");
    const rowIndex = document.getElementById("cliRowIndex").value;
    const isEdit = Boolean(rowIndex);

    btn.disabled = true;
    btn.textContent = "Guardando...";

    try {
      const data = {
        razonSocial: document.getElementById("cliRazonSocial").value.trim(),
        plataforma: document.getElementById("cliPlataforma").value.trim(),
        modalidad: document.getElementById("cliModalidad").value.trim(),
        servicio: document.getElementById("cliServicio").value.trim(),
        plataforma2: document.getElementById("cliServicio").value.trim(),
        costoRenta: Number(document.getElementById("cliCostoRenta").value) || 0
      };

      if (isEdit) {
        data.rowIndex = Number(rowIndex);
        await API.post({ action: "updateCliente", data });
      } else {
        await API.post({ action: "addCliente", data });
      }

      document.getElementById("formCliente").reset();
      document.getElementById("cliRowIndex").value = "";
      document.getElementById("modalCliente").classList.remove("open");
      await loadAllData();
    } catch (err) {
      alert("Error al guardar cliente: " + err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = isEdit ? "Guardar Cambios" : "Guardar Cliente";
    }
  }
};
