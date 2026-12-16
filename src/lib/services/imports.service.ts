export interface CostosImportacionInput {
  valorFobTotal: number;
  fleteInternacional: number;
  seguro: number;
  gastosDocumentacion: number;
  impuestosNacionalizacion: number;
  tipoCambio: number;
  items: {
    sku: string;
    cantidad: number;
    precioFobUnitario: number;
  }[];
}

export class ImportsService {
  static calcularDistribucionCostos(data: CostosImportacionInput) {
    const cif = data.valorFobTotal + data.fleteInternacional + data.seguro;
    const gastosTotales =
      data.fleteInternacional +
      data.seguro +
      data.gastosDocumentacion +
      data.impuestosNacionalizacion;

    const itemsConCostoReal = data.items.map((item) => {
      const subtotalFobItem = item.cantidad * item.precioFobUnitario;
      const porcentajeParticipacion = subtotalFobItem / data.valorFobTotal;
      const gastosAsignados = gastosTotales * porcentajeParticipacion;
      const costoTotalItem = (subtotalFobItem + gastosAsignados) * data.tipoCambio;
      const costoUnitarioFinal = costoTotalItem / item.cantidad;

      return {
        sku: item.sku,
        cantidad: item.cantidad,
        costoUnitarioFob: item.precioFobUnitario,
        costoUnitarioAdquisicion: Number(costoUnitarioFinal.toFixed(4)),
        costoTotalLinea: Number(costoTotalItem.toFixed(2)),
      };
    });

    return {
      valorFobTotal: data.valorFobTotal,
      valorCif: Number(cif.toFixed(2)),
      costoTotalImportacion: Number(((data.valorFobTotal + gastosTotales) * data.tipoCambio).toFixed(2)),
      desgloseItems: itemsConCostoReal,
    };
  }
}
