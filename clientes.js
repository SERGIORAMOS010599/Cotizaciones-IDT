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
    document.getElementById("btnNuevoCliente")?.addEventListener("click", () => modal?.classList.add("open"));
    document.getElementById("closeModalCliente")?.addEventListener("click", () => modal?.classList.remove("open"));
    document.getElementById("btnCancelarCliente")?.addEventListener("click", () => modal?.classList.remove("open"));

    modal?.addEventListener("click", (e) => {
      if (e.target === modal) modal.classList.remove("open");
    });

    document.getElementById("formCliente")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      await this.guardarCliente();
    });
  },

  render() {
    const tbody = document.getElementById("tbodyClientes");
    if (!tbody) return;

    const query = (document.getElementById("searchClientes")?.value || "").toLowerCase();
    const lista = APP_STATE.clientes || [];

    const filtrados = lista.filter((c) => {
      const razon = this.col(c, ["Razón Social", "Razon Social", "Cliente"]);
      const plat1 = this.col(c, ["PLATAFORMA", "Plataforma"]);
      const mod = this.col(c, ["MODALIDAD", "Modalidad"]);
      const plat2 = this.col(c, ["SERVICIO", "Servicio", "Plataforma_2", "PLATAFORMA_2"]);
      const texto = `${razon} ${plat1} ${mod} ${plat2}`.toLowerCase();
      return texto.includes(query);
    });

    if (!filtrados.length) {
      tbody.innerHTML = `<tr><td colspan="5" class="empty-state">No se encontraron clientes.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtrados
      .map((c) => {
        const razon = this.col(c, ["Razón Social", "Razon Social", "Cliente"]);
        const plat1 = this.col(c, ["PLATAFORMA", "Plataforma"]);
        const mod = this.col(c, ["MODALIDAD", "Modalidad"]);
        const plat2 = this.col(c, ["Plataforma_2", "PLATAFORMA_2"]);
        const renta = this.col(c, ["Costo Renta (Mes)", "Costo Renta", "Renta"]);

        return `
          <tr>
            <td><strong>${escapeHtml(razon || "Sin nombre")}</strong></td>
            <td>${escapeHtml(plat1 || "-")}</td>
            <td><span class="badge">${escapeHtml(mod || "N/A")}</span></td>
            <td>${escapeHtml(plat2 || "-")}</td>
            <td><strong>${formatMoney(renta)}</strong></td>
          </tr>
        `;
      })
      .join("");
  },

  async guardarCliente() {
    const btn = document.getElementById("btnGuardarCliente");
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

      await API.post({ action: "addCliente", data });
      document.getElementById("formCliente").reset();
      document.getElementById("modalCliente").classList.remove("open");
      await loadAllData();
    } catch (err) {
      alert("Error al guardar cliente: " + err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = "Guardar Cliente";
    }
  }
};
