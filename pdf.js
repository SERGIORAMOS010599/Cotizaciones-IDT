const PDFModule = {
  COMPANY: {
    logoUrl: "logo-idt.png?v=2",
    name: "IDT TECNOLOGIAS SA DE CV",
    rfc: "ITE151016B10",
    regimen: "Régimen Simplificado de Confianza.",
    domicilio: "Poder Legislativo #75-B, Col. Misión del Sol, Hermosillo, Sonora. CP 83100",
    telefono: "+52 6624304138",
    correo: "info@idttecnologias.mx",
    banco: "BANCOMER",
    clabe: "012760001051073698",
    cuenta: "0105107369"
  },

  formatFechaDMY(fechaStr) {
    if (!fechaStr) return "";
    const clean = String(fechaStr).slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
      const [y, m, d] = clean.split("-");
      return `${d}/${m}/${y}`;
    }
    return clean;
  },

  normalizarCotizacion(raw) {
    // Acepta tanto el objeto guardado en Sheets como el borrador del formulario
    const isSheet = raw["Numero de Cotizacion"] !== undefined;
    const items = (raw.items || []).map((i) => ({
      cantidad: Number(i["CANTIDAD"] ?? i.cantidad) || 1,
      nombre: i["SERVICIO/PRODUCTO"] ?? i.nombre ?? "",
      descripcion: i["DESCRIPCION"] ?? i.descripcion ?? "",
      precioUnitario: parseMoney(i["PRECIO UNITARIO"] ?? i.precioUnitario),
      importe: parseMoney(i["IMPORTE"] ?? i.importe)
    }));

    return {
      folio: isSheet ? raw["Numero de Cotizacion"] : raw.numeroCotizacion,
      fecha: isSheet ? raw["Fecha"] : raw.fecha,
      idCliente: isSheet ? raw["ID DEL CLIENTE"] : raw.idCliente,
      cliente: isSheet ? raw["CLIENTE"] : raw.cliente,
      nomCliente: isSheet ? raw["NOM CLIENTE"] : raw.nomCliente,
      domicilio: isSheet ? raw["DOMICILIO"] : raw.domicilio,
      ciudadEstado: isSheet ? raw["CIUDAD Y ESTADO"] : raw.ciudadEstado,
      tipoMoneda: (isSheet ? raw["TIPO DE MONEDA"] : raw.tipoMoneda) || "MXN",
      vigencia: isSheet ? raw["VIGENCIA"] : raw.vigencia,
      idProyecto: isSheet ? raw["ID PROYECTO"] : raw.idProyecto,
      garantia: isSheet ? raw["GARANTIA"] : raw.garantia,
      tiempoEntrega: isSheet ? raw["TIEMPO DE ENTREGA"] : raw.tiempoEntrega,
      puntoEntrega: isSheet ? raw["PUNTO DE ENTREGA"] : raw.puntoEntrega,
      condicionesPago: isSheet ? raw["CONDICIONES DE PAGO"] : raw.condicionesPago,
      comentarios: isSheet ? raw["COMENTARIOS O INSTRUCCIONES ESPECIALES"] : raw.comentarios,
      numRentas: Number(isSheet ? raw["NUM DE RENTAS"] : raw.numRentas) || 0,
      renta: parseMoney(isSheet ? raw["RENTA"] : raw.renta),
      deposito: parseMoney(isSheet ? raw["DEPOSITO"] : raw.deposito),
      descuento: parseMoney(isSheet ? raw["DESCUENTO"] : raw.descuento),
      subtotal: parseMoney(isSheet ? raw["SUBTOTAL"] : raw.subtotal),
      iva: parseMoney(isSheet ? raw["IVA"] : raw.iva),
      total: parseMoney(isSheet ? raw["TOTAL"] : raw.total),
      items
    };
  },

  abrirPDF(rawCotizacion) {
    const c = this.normalizarCotizacion(rawCotizacion);
    const moneda = c.tipoMoneda || "MXN";
    const rentaTotal = c.numRentas * c.renta;
    const labelRenta =
      c.numRentas > 1
        ? `RENTA MENSUAL (${c.numRentas} MESES)`
        : "RENTA MENSUAL";

    const logoAbsUrl = new URL(this.COMPANY.logoUrl, window.location.href).href;

    const filasItems = c.items
      .map((item) => {
        const conceptoHtml = item.descripcion
          ? `<strong>${escapeHtml(item.nombre)}</strong><br/><span>${escapeHtml(item.descripcion)}</span>`
          : `<strong>${escapeHtml(item.nombre)}</strong>`;

        return `
          <tr>
            <td class="col-cant">${item.cantidad}</td>
            <td class="col-desc">${conceptoHtml}</td>
            <td class="col-num">${formatMoney(item.precioUnitario, moneda)}</td>
            <td class="col-num">${formatMoney(item.importe, moneda)}</td>
          </tr>
        `;
      })
      .join("");

    const filaDescuento =
      c.descuento > 0
        ? `<tr><td class="tot-label">DESCUENTO</td><td class="tot-val">-${formatMoney(c.descuento, moneda)}</td></tr>`
        : "";

    const tituloArchivo = `${c.folio || "COTIZACION"} - ${c.cliente || "CLIENTE"}`;
    const nombreArchivoPdf =
      tituloArchivo.replace(/[\\/:*?"<>|]+/g, "-").replace(/\s+/g, " ").trim() + ".pdf";

    const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(tituloArchivo)}</title>
  <style>
    @page { size: letter; margin: 12mm 14mm; }
    * { box-sizing: border-box; }
    body {
      font-family: Arial, Helvetica, sans-serif;
      color: #000;
      font-size: 10pt;
      line-height: 1.35;
      margin: 0;
      background: #e5e7eb;
    }
    .toolbar {
      position: sticky;
      top: 0;
      background: #181c22;
      color: #fff;
      padding: 10px 20px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      z-index: 10;
    }
    .toolbar-actions {
      display: flex;
      gap: 10px;
      align-items: center;
    }
    .btn-toolbar {
      border: none;
      padding: 8px 16px;
      font-weight: bold;
      border-radius: 6px;
      cursor: pointer;
      font-size: 0.88rem;
      transition: opacity 0.2s ease;
    }
    .btn-toolbar:hover { opacity: 0.88; }
    .btn-toolbar:disabled { opacity: 0.55; cursor: wait; }
    .btn-print {
      background: transparent;
      color: #e5e7eb;
      border: 1px solid #4b5563;
    }
    .btn-save {
      background: #c4ceda;
      color: #111;
    }
    .page {
      width: 215.9mm;
      min-height: 279.4mm;
      margin: 16px auto;
      background: #fff;
      padding: 14mm;
      box-shadow: 0 4px 20px rgba(0,0,0,0.18);
    }
    .page.exporting-pdf {
      margin: 0;
      min-height: auto;
      box-shadow: none;
      padding: 12mm 14mm;
    }
    .top-grid {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      margin-bottom: 12px;
    }
    .company-col { width: 58%; }
    .brand-logo {
      width: 100%;
      max-width: 390px;
      height: auto;
      max-height: 115px;
      object-fit: contain;
      object-position: left center;
      margin-bottom: 6px;
      display: block;
    }
    .brand-fallback {
      font-size: 20pt;
      font-weight: 800;
      letter-spacing: 1px;
      margin-bottom: 4px;
    }
    .brand-fallback span {
      font-size: 10pt;
      font-weight: 600;
      color: #444;
      display: block;
      letter-spacing: 0.5px;
    }
    .company-info { font-size: 8.8pt; margin-bottom: 12px; }
    .client-box {
      border-top: 1.5px solid #000;
      padding-top: 6px;
      font-size: 9.5pt;
    }
    .client-box .label { font-weight: bold; font-size: 8.5pt; margin-bottom: 2px; }
    .client-box .name { font-weight: bold; font-size: 10pt; text-transform: uppercase; }

    .meta-table {
      width: 40%;
      border-collapse: collapse;
      font-size: 8.8pt;
    }
    .meta-table td {
      border: 1px solid #000;
      padding: 5px 8px;
    }
    .meta-table td.meta-k {
      font-weight: bold;
      background: #f3f4f6;
      width: 48%;
    }
    .meta-table td.meta-v {
      text-align: center;
      font-weight: bold;
    }

    .comments-box {
      border: 1px solid #000;
      padding: 6px 8px;
      margin-bottom: 10px;
      font-size: 8.8pt;
    }
    .comments-box strong { display: block; margin-bottom: 2px; }

    .project-table, .items-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 12px;
    }
    .project-table th, .project-table td {
      border: 1px solid #000;
      padding: 5px 6px;
      text-align: center;
      font-size: 8.5pt;
    }
    .project-table th {
      background: #f3f4f6;
      font-weight: bold;
    }

    .items-table th {
      border: 1px solid #000;
      background: #111827;
      color: #fff;
      padding: 6px 8px;
      font-size: 8.8pt;
      text-align: center;
    }
    .items-table td {
      border: 1px solid #000;
      padding: 7px 8px;
      vertical-align: top;
      font-size: 9pt;
    }
    .items-table tr { page-break-inside: avoid; }
    .col-cant { width: 10%; text-align: center; font-weight: bold; }
    .col-desc { width: 58%; }
    .col-num { width: 16%; text-align: right; white-space: nowrap; }

    .footer-grid {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      margin-top: 14px;
      page-break-inside: avoid;
    }
    .bank-box {
      width: 56%;
      border: 1px solid #000;
      padding: 8px 10px;
      font-size: 8.6pt;
    }
    .bank-box h4 {
      margin: 0 0 4px 0;
      font-size: 9.2pt;
    }
    .bank-box p { margin: 2px 0; }

    .totals-table {
      width: 42%;
      border-collapse: collapse;
      font-size: 9pt;
    }
    .totals-table td {
      border: 1px solid #000;
      padding: 5px 8px;
    }
    .tot-label {
      font-weight: bold;
      background: #f3f4f6;
      width: 55%;
    }
    .tot-val {
      text-align: right;
      font-weight: bold;
      white-space: nowrap;
    }
    .row-grand td {
      background: #111827 !important;
      color: #fff;
      font-size: 10pt;
    }

    @media print {
      body { background: #fff; }
      .toolbar { display: none; }
      .page {
        width: auto;
        min-height: auto;
        margin: 0;
        padding: 0;
        box-shadow: none;
      }
      * {
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <span>Vista Previa · <strong>${escapeHtml(tituloArchivo)}</strong></span>
    <div class="toolbar-actions">
      <button type="button" class="btn-toolbar btn-print" onclick="window.print()">Imprimir</button>
      <button type="button" class="btn-toolbar btn-save" id="btnGuardarPdf" onclick="descargarPDF()">Guardar PDF</button>
    </div>
  </div>

  <div class="page" id="pdfPage">
    <div class="top-grid">
      <div class="company-col">
        <img src="${logoAbsUrl}" alt="IDT Tecnologías" class="brand-logo" crossorigin="anonymous"
             onerror="this.style.display='none'; document.getElementById('brandFallback').style.display='block';" />
        <div id="brandFallback" class="brand-fallback" style="display:none;">
          IDT TECNOLOGÍAS <span>Globalstar · Telemetría y Rastreo</span>
        </div>
        <div class="company-info">
          <strong>DOMICILIO:</strong> ${escapeHtml(this.COMPANY.domicilio)}<br />
          <strong>Teléfono:</strong> ${escapeHtml(this.COMPANY.telefono)} &nbsp;|&nbsp;
          <strong>Correo:</strong> ${escapeHtml(this.COMPANY.correo)}
        </div>

        <div class="client-box">
          <div class="label">CLIENTE:</div>
          <div class="name">${escapeHtml(c.cliente || "")}</div>
          ${c.nomCliente ? `<div>${escapeHtml(c.nomCliente)}</div>` : ""}
          ${c.domicilio ? `<div>${escapeHtml(c.domicilio)}</div>` : ""}
          ${c.ciudadEstado ? `<div>${escapeHtml(c.ciudadEstado)}</div>` : ""}
        </div>
      </div>

      <table class="meta-table">
        <tr><td class="meta-k">FECHA</td><td class="meta-v">${escapeHtml(this.formatFechaDMY(c.fecha))}</td></tr>
        <tr><td class="meta-k">N.° DE COTIZACIÓN</td><td class="meta-v">${escapeHtml(c.folio || "BORRADOR")}</td></tr>
        <tr><td class="meta-k">ID DEL CLIENTE</td><td class="meta-v">${escapeHtml(c.idCliente || "-")}</td></tr>
        <tr><td class="meta-k">TIPO DE MONEDA</td><td class="meta-v">${escapeHtml(moneda)}</td></tr>
        <tr><td class="meta-k">VIGENCIA</td><td class="meta-v">${escapeHtml(this.formatFechaDMY(c.vigencia))}</td></tr>
      </table>
    </div>

    <div class="comments-box">
      <strong>COMENTARIOS O INSTRUCCIONES ESPECIALES:</strong>
      ${escapeHtml(c.comentarios || "EL COSTO DEL SERVICIO TÉCNICO PUEDE VARIAR SEGÚN LA CIUDAD DONDE SE REALICE.")}
    </div>

    <table class="project-table">
      <thead>
        <tr>
          <th>ID PROYECTO</th>
          <th>GARANTÍA</th>
          <th>TIEMPO DE ENTREGA</th>
          <th>PUNTO DE ENTREGA</th>
          <th>CONDICIONES DE PAGO</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>${escapeHtml(c.idProyecto || "-")}</td>
          <td>${escapeHtml(c.garantia || "1 AÑO")}</td>
          <td>${escapeHtml(c.tiempoEntrega || "POR DEFINIR")}</td>
          <td>${escapeHtml(c.puntoEntrega || "POR DEFINIR")}</td>
          <td>${escapeHtml(c.condicionesPago || "CONTADO")}</td>
        </tr>
      </tbody>
    </table>

    <table class="items-table">
      <thead>
        <tr>
          <th>CANTIDAD</th>
          <th>CONCEPTO</th>
          <th>PRECIO UNITARIO</th>
          <th>IMPORTE</th>
        </tr>
      </thead>
      <tbody>
        ${filasItems || `<tr><td colspan="4" style="text-align:center;">Sin partidas registradas</td></tr>`}
      </tbody>
    </table>

    <div class="footer-grid">
      <div class="bank-box">
        <h4>${escapeHtml(this.COMPANY.name)}</h4>
        <p><strong>RFC:</strong> ${escapeHtml(this.COMPANY.rfc)}</p>
        <p>${escapeHtml(this.COMPANY.regimen)}</p>
        <p style="margin-top:6px;"><strong>DATOS BANCARIOS PARA PAGOS:</strong></p>
        <p><strong>${escapeHtml(this.COMPANY.banco)}</strong></p>
        <p>• Cuenta CLABE: ${escapeHtml(this.COMPANY.clabe)}</p>
        <p>• Cuenta: ${escapeHtml(this.COMPANY.cuenta)}</p>
      </div>

      <table class="totals-table">
        <tr>
          <td class="tot-label">${labelRenta}</td>
          <td class="tot-val">${formatMoney(rentaTotal, moneda)}</td>
        </tr>
        <tr>
          <td class="tot-label">DEPÓSITO</td>
          <td class="tot-val">${formatMoney(c.deposito, moneda)}</td>
        </tr>
        ${filaDescuento}
        <tr>
          <td class="tot-label">SUBTOTAL</td>
          <td class="tot-val">${formatMoney(c.subtotal, moneda)}</td>
        </tr>
        <tr>
          <td class="tot-label">16% IVA</td>
          <td class="tot-val">${formatMoney(c.iva, moneda)}</td>
        </tr>
        <tr class="row-grand">
          <td class="tot-label">TOTAL</td>
          <td class="tot-val">${formatMoney(c.total, moneda)}</td>
        </tr>
      </table>
    </div>
  </div>

  <script src="https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js"><\/script>
  <script>
    function descargarPDF() {
      var btn = document.getElementById('btnGuardarPdf');
      var page = document.getElementById('pdfPage');
      if (typeof html2pdf === 'undefined') {
        alert('No se pudo cargar el generador de PDF. Se abrirá el diálogo de impresión como alternativa.');
        window.print();
        return;
      }

      btn.disabled = true;
      btn.textContent = 'Generando PDF...';
      page.classList.add('exporting-pdf');

      var opciones = {
        margin: 0,
        filename: ${JSON.stringify(nombreArchivoPdf)},
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, scrollY: 0 },
        jsPDF: { unit: 'mm', format: 'letter', orientation: 'portrait' },
        pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }
      };

      html2pdf()
        .set(opciones)
        .from(page)
        .save()
        .then(function () {
          page.classList.remove('exporting-pdf');
          btn.disabled = false;
          btn.textContent = 'Guardar PDF';
        })
        .catch(function (err) {
          console.error('Error al generar PDF:', err);
          page.classList.remove('exporting-pdf');
          btn.disabled = false;
          btn.textContent = 'Guardar PDF';
          alert('No se pudo descargar automáticamente. Usa el botón Imprimir > Guardar como PDF.');
        });
    }
  <\/script>
</body>
</html>`;

    const win = window.open("", "_blank");
    if (!win) {
      alert("Tu navegador bloqueó la ventana emergente. Permite ventanas emergentes para este sitio e intenta de nuevo.");
      return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
  }
};
