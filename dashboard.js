const DashboardModule = {
  META_MENSUAL_COTIZACIONES: 20, // Puedes ajustar tu meta mensual aquí
  fxChart: null,

  init() {
    document.getElementById("btnRefreshFx")?.addEventListener("click", () => this.loadUsdMxnChart());
    this.loadUsdMxnChart();
  },

  render() {
    this.renderMonthlyStats();
    this.renderRecentQuotes();
  },

  parseFecha(raw) {
    if (!raw) return null;
    const str = String(raw).slice(0, 10);
    const parts = str.split("-");
    if (parts.length === 3) {
      return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    }
    const d = new Date(raw);
    return isNaN(d.getTime()) ? null : d;
  },

  renderMonthlyStats() {
    const ahora = new Date();
    const mesActual = ahora.getMonth();
    const anioActual = ahora.getFullYear();

    const mesAnteriorDate = new Date(anioActual, mesActual - 1, 1);
    const mesAnterior = mesAnteriorDate.getMonth();
    const anioAnterior = mesAnteriorDate.getFullYear();

    const todas = APP_STATE.cotizaciones || [];
    const delMes = [];
    const delMesAnterior = [];

    todas.forEach((c) => {
      const f = this.parseFecha(c["Fecha"]);
      if (!f) return;
      if (f.getMonth() === mesActual && f.getFullYear() === anioActual) {
        delMes.push(c);
      } else if (f.getMonth() === mesAnterior && f.getFullYear() === anioAnterior) {
        delMesAnterior.push(c);
      }
    });

    // % de avance frente a la meta del mes
    const pctMeta = Math.min(100, Math.round((delMes.length / this.META_MENSUAL_COTIZACIONES) * 100));
    const diffMes = delMes.length - delMesAnterior.length;
    const diffTexto =
      delMesAnterior.length > 0
        ? `${diffMes >= 0 ? "+" : ""}${Math.round((diffMes / delMesAnterior.length) * 100)}% vs mes anterior`
        : `${delMes.length} de ${this.META_MENSUAL_COTIZACIONES} meta mensual`;

    // Monto cotizado en el mes
    const montoMes = delMes.reduce((acc, c) => acc + (Number(c["TOTAL"]) || 0), 0);

    // Contado vs Arrendado (histórico o del mes)
    const baseTipo = delMes.length ? delMes : todas;
    const contado = baseTipo.filter((c) => String(c["TIPO DE COTIZACION"]).toUpperCase() === "CONTADO").length;
    const arrendado = baseTipo.filter((c) => String(c["TIPO DE COTIZACION"]).toUpperCase() === "ARRENDADO").length;
    const totalTipo = Math.max(1, contado + arrendado);

    const pctContado = Math.round((contado / totalTipo) * 100);
    const pctArrendado = Math.round((arrendado / totalTipo) * 100);

    // Actualizar DOM
    document.getElementById("kpiPctMes").textContent = `${pctMeta}%`;
    document.getElementById("kpiPctMesMeta").innerHTML = `<span class="${diffMes >= 0 ? "trend-up" : "trend-down"}">${diffTexto}</span>`;
    document.getElementById("kpiMesBar").style.width = `${pctMeta}%`;

    document.getElementById("kpiConteoMes").textContent = delMes.length;
    document.getElementById("kpiConteoTotal").textContent = `${todas.length} acumuladas en total`;

    document.getElementById("kpiMontoMes").textContent = formatMoney(montoMes, "MXN");
    document.getElementById("kpiClientesActivos").textContent = APP_STATE.clientes.length;

    document.getElementById("splitContadoLabel").textContent = `${contado} (${pctContado}%)`;
    document.getElementById("splitContadoBar").style.width = `${pctContado}%`;

    document.getElementById("splitArrendadoLabel").textContent = `${arrendado} (${pctArrendado}%)`;
    document.getElementById("splitArrendadoBar").style.width = `${pctArrendado}%`;
  },

  renderRecentQuotes() {
    const tbody = document.getElementById("tbodyRecientes");
    const recientes = [...(APP_STATE.cotizaciones || [])].reverse().slice(0, 5);

    if (!recientes.length) {
      tbody.innerHTML = `<tr><td colspan="5" class="empty-state">Aún no hay cotizaciones registradas.</td></tr>`;
      return;
    }

    tbody.innerHTML = recientes
      .map((c) => {
        const folio = escapeHtml(c["Numero de Cotizacion"]);
        const moneda = c["TIPO DE MONEDA"] || "MXN";
        const fecha = String(c["Fecha"] || "").slice(0, 10);
        return `
          <tr>
            <td><strong>${folio}</strong></td>
            <td>${escapeHtml(fecha)}</td>
            <td>${escapeHtml(c["CLIENTE"])}</td>
            <td><span class="badge">${escapeHtml(c["TIPO DE COTIZACION"] || "-")}</span></td>
            <td><strong>${formatMoney(c["TOTAL"], moneda)}</strong></td>
          </tr>
        `;
      })
      .join("");
  },

  async loadUsdMxnChart() {
    const rateEl = document.getElementById("fxCurrentRate");
    const changeEl = document.getElementById("fxDailyChange");
    const metaEl = document.getElementById("fxSubstats");

    rateEl.textContent = "Cargando...";

    try {
      const end = new Date();
      const start = new Date();
      start.setDate(end.getDate() - 30);

      const fmt = (d) => d.toISOString().slice(0, 10);
      const url = `https://api.frankfurter.dev/v1/${fmt(start)}..${fmt(end)}?base=USD&symbols=MXN`;

      const res = await fetch(url);
      if (!res.ok) throw new Error("Error HTTP " + res.status);
      const json = await res.json();

      const fechas = Object.keys(json.rates || {}).sort();
      const valores = fechas.map((f) => Number(json.rates[f].MXN));
      if (!valores.length) throw new Error("Sin datos recientes");

      const ultimo = valores[valores.length - 1];
      const penultimo = valores.length > 1 ? valores[valores.length - 2] : ultimo;
      const diff = ultimo - penultimo;
      const diffPct = penultimo ? (diff / penultimo) * 100 : 0;

      const minVal = Math.min(...valores);
      const maxVal = Math.max(...valores);
      const isUp = diff >= 0;

      rateEl.textContent = `$${ultimo.toFixed(2)} MXN`;
      changeEl.className = isUp ? "trend-up" : "trend-down";
      changeEl.textContent = `${isUp ? "▲" : "▼"} ${diff >= 0 ? "+" : ""}${diff.toFixed(2)} (${diffPct >= 0 ? "+" : ""}${diffPct.toFixed(2)}%)`;

      metaEl.innerHTML = `
        <span>Último cierre: <strong>${fechas[fechas.length - 1]}</strong></span>
        <span>Mínimo 30d: <strong>$${minVal.toFixed(2)}</strong></span>
        <span>Máximo 30d: <strong>$${maxVal.toFixed(2)}</strong></span>
      `;

      const labels = fechas.map((f) => {
        const [, m, d] = f.split("-");
        return `${d}/${m}`;
      });

      this.drawFxChart(labels, valores, isUp);
    } catch (err) {
      // Respaldo: al menos mostrar el tipo de cambio actual del día
      try {
        const fallbackRes = await fetch("https://open.er-api.com/v6/latest/USD");
        const fallbackJson = await fallbackRes.json();
        const rate = Number(fallbackJson?.rates?.MXN);
        if (rate) {
          rateEl.textContent = `$${rate.toFixed(2)} MXN`;
          changeEl.textContent = "";
          metaEl.innerHTML = `<span class="text-muted">Tipo de cambio actual (histórico 30d temporalmente no disponible).</span>`;
          return;
        }
      } catch (_) {}

      rateEl.textContent = "No disponible";
      changeEl.textContent = "";
      metaEl.innerHTML = `<span class="text-muted">No se pudo conectar con el servicio de tipo de cambio.</span>`;
      console.error("FX Error:", err);
    }
  },

  drawFxChart(labels, data, isUp) {
    const ctx = document.getElementById("usdMxnChart")?.getContext("2d");
    if (!ctx || typeof Chart === "undefined") return;

    if (this.fxChart) {
      this.fxChart.destroy();
    }

    const lineColor = isUp ? "#34d399" : "#f87171";
    const gradient = ctx.createLinearGradient(0, 0, 0, 250);
    gradient.addColorStop(0, isUp ? "rgba(52, 211, 153, 0.28)" : "rgba(248, 113, 113, 0.28)");
    gradient.addColorStop(1, "rgba(12, 14, 17, 0.0)");

    this.fxChart = new Chart(ctx, {
      type: "line",
      data: {
        labels,
        datasets: [
          {
            label: "USD / MXN",
            data,
            borderColor: lineColor,
            backgroundColor: gradient,
            borderWidth: 2.2,
            fill: true,
            tension: 0.32,
            pointRadius: 2.5,
            pointHoverRadius: 6,
            pointBackgroundColor: "#e6ecf2"
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: "#15181e",
            borderColor: "rgba(196, 206, 218, 0.3)",
            borderWidth: 1,
            titleColor: "#e6ecf2",
            bodyColor: "#c4ceda",
            callbacks: {
              label: (ctx) => ` $${Number(ctx.parsed.y).toFixed(4)} MXN`
            }
          }
        },
        scales: {
          x: {
            grid: { color: "rgba(255, 255, 255, 0.04)" },
            ticks: { color: "#98a3b3", maxTicksLimit: 8 }
          },
          y: {
            grid: { color: "rgba(255, 255, 255, 0.06)" },
            ticks: {
              color: "#98a3b3",
              callback: (v) => `$${Number(v).toFixed(2)}`
            }
          }
        }
      }
    });
  }
};
