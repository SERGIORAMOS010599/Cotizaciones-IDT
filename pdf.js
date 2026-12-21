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
        ? `RENTA MENSUAL (${c.numRentas} MESES)` : "RENTA MENSUAL";  const logoAbsUrl = new URL(this.COMPANY.logoUrl, window.location.href).href;  const filasItems = c.items .map((item) => { const conceptoHtml = item.descripcion ? `<strong>${escapeHtml(item.nombre)}</strong><br/><span>${escapeHtml(item.descripcion)}</span>` : `<strong>${escapeHtml(item.nombre)}</strong>`;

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

    const tituloArchivo = `${c.folio \vert{}\vert{} "COTIZACION"} - ${c.cliente || "CLIENTE"}`;
    const nombreArchivoPdf =
      tituloArchivo.replace(/[\\/:*?"<>|]+/g, "-").replace(/\s+/g, " ").trim() + ".pdf";

    const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(titulo
