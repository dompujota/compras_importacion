import { ImportsService } from './src/lib/services/imports.service';
import { CrearOrdenCompraSchema } from './src/lib/validators/purchases';
import { RecepcionSerializadaSchema } from './src/lib/validators/reception';

console.log('====================================================');
console.log('  DEMOSTRACIÓN EN VIVO - MÓDULO COMPRAS E IMPORTACIÓN');
console.log('====================================================\n');

// 1. Prueba CP-01: Validación de Creación de Orden de Compra
console.log('1. [CP-01] Validando nueva Orden de Compra con Zod...');
const ordenPrueba = CrearOrdenCompraSchema.safeParse({
  codigo: 'OC-2026-001',
  proveedorId: 'PROV-APPLE-01',
  bodegaDestinoId: 'BOD-QUITO-NORTE',
  estadoInicial: 'PENDIENTE',
  detalles: [
    { productoId: 'SKU-IPHONE-16', cantidadSolicitada: 10, costoUnitario: 850 },
    { productoId: 'SKU-CARGADOR-20W', cantidadSolicitada: 25, costoUnitario: 15 },
  ],
});
console.log('Estado de validación:', ordenPrueba.success ? 'APROBADA' : 'RECHAZADA');
if (ordenPrueba.success) console.log(ordenPrueba.data);

// 2. Prueba CP-03: Validación de Escáner HID (IMEI de 15 dígitos vs IMEI inválido)
console.log('\n2. [CP-03] Simulando lectura de escáner HID...');
const lecturaValida = RecepcionSerializadaSchema.safeParse({
  ordenCompraId: 'ord-001',
  detalleOrdenId: 'det-001',
  sku: 'SKU-IPHONE-16',
  serial: 'SN-99887766',
  imei: '356789012345678',
  ubicacion: 'ESTANTE-A1',
});
console.log('Escaneo IMEI 15 dígitos:', lecturaValida.success ? 'VÁLIDO' : 'INVÁLIDO');

const lecturaInvalida = RecepcionSerializadaSchema.safeParse({
  ordenCompraId: 'ord-001',
  detalleOrdenId: 'det-001',
  sku: 'SKU-IPHONE-16',
  serial: 'SN-99887767',
  imei: '12345',
  ubicacion: 'ESTANTE-A1',
});
console.log(
  'Escaneo IMEI incompleto:',
  lecturaInvalida.success ? 'VÁLIDO' : `BLOQUEADO POR ZOD (${lecturaInvalida.error.issues[0].message})`
);

// 3. Prueba HU-05: Cálculo de Costos de Importación (CIF y Prorrateo)
console.log('\n3. [HU-05] Calculando distribución de costos de importación (CIF / Landed Cost)...');
const resultadoImportacion = ImportsService.calcularDistribucionCostos({
  valorFobTotal: 8875,
  fleteInternacional: 450,
  seguro: 120,
  gastosDocumentacion: 80,
  impuestosNacionalizacion: 650,
  tipoCambio: 1.0,
  items: [
    { sku: 'SKU-IPHONE-16', cantidad: 10, precioFobUnitario: 850 },
    { sku: 'SKU-CARGADOR-20W', cantidad: 25, precioFobUnitario: 15 },
  ],
});

console.log('Valor FOB Total: $', resultadoImportacion.valorFobTotal);
console.log('Valor CIF Total: $', resultadoImportacion.valorCif);
console.log('Costo Total Importación: $', resultadoImportacion.costoTotalImportacion);
console.table(resultadoImportacion.desgloseItems);

