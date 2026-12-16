# compras_importacion
Compras, recepcion e importacion
Parte 1: Artefactos de Metodología de Desarrollo
1. Historias de Usuario y Criterios de Aceptación
 HU-01: Gestión de Órdenes de Compra
o Como encargado de compras, quiero crear y consultar órdenes de compra
especificando proveedor, bodega destino, SKUs, cantidades, costos y un
código único para formalizar el abastecimiento de mercancía. o Criterios de Aceptación:  El sistema debe generar o validar un código único por orden.  Toda orden nueva inicia en estado BORRADOR o PENDIENTE.  Debe permitir registrar múltiples líneas de detalle (DetalleOrdenCompra) con
cantidad solicitada y costo unitario.  HU-02: Control de Ciclo de Vida de la Orden
o Como supervisor de abastecimiento, quiero gestionar los estados de la
orden (BORRADOR, PENDIENTE, PARCIAL, COMPLETADA, CANCELADA)
para evitar alteraciones indebidas en órdenes en curso. o Criterios de Aceptación:  Solo se permite editar ítems o cancelar una orden si está en BORRADOR o
PENDIENTE (sin recepciones previas).  Una orden en estado PARCIAL no puede ser cancelada directamente ni
volver a BORRADOR.  Al recibir el 100% de las unidades solicitadas, el estado cambia
automáticamente a COMPLETADA.  HU-03: Recepción Física de Equipos Serializados (con Lector HID)
o Como operador de bodega, quiero escanear el SKU y los seriales/IMEIs de
los equipos recibidos para ingresarlos al inventario validando que
correspondan a la orden y no estén duplicados. o Criterios de Aceptación:  El sistema valida que el SKU exista en la orden y no supere la cantidad
pendiente por recibir.  Se verifica en base de datos que el serial o IMEI no exista previamente en
UnidadFisica.  La respuesta al escáner debe devolver un estado claro (success: true/false y
mensaje explícito) en una sola transacción atómica.  HU-04: Recepción de Accesorios por Lote/Cantidad
o Como operador de bodega, quiero registrar la entrada de accesorios
indicando cantidad, ubicación en bodega y costo para actualizar el stock
disponible y el avance de la orden. o Criterios de Aceptación:  Se incrementa la existencia en StockAccesorio para la bodega y ubicación
indicadas.  Se actualiza la cantidad recibida en DetalleOrdenCompra y se registra el
movimiento en el historial de inventario dentro de la misma transacción.  HU-05 (Ampliación): Cálculo de Costos de Importación
o Como analista de compras internacionales, quiero registrar gastos de
importación (FOB, flete, seguro, nacionalización y tipo de cambio) para
prorratear y calcular el costo real unitario de adquisición (CIF / Landed Cost). 2. Flujo de Transacción (Diagrama de Secuencia)
text
Operador/Escáner Frontend (Next.js) reception.service.ts Prisma /
PostgreSQL
| | | |
|-- Escanea IMEI ---->| | |
| |-- POST /reception --->| |
| | |-- Valida con Zod ----->|
| | |-- Inicia $transaction ->|
| | | 1. Verifica Orden |
| | | 2. Valida IMEI único |
| | | 3. Crea UnidadFisica |
| | | 4. Suma DetalleOrden |
| | | 5. Actualiza Estado |
| | | 6. Registra Historial|
| | |<-- Commit / Rollback --|
|<-- Beep Éxito/Error-|<-- JSON Response -----| |
Usa el código con precaución. Parte 2: Implementación en Código (TypeScript + Zod +
Prisma)
1. Validadores (src/lib/validators/purchases.ts)
typescript
import { z } from 'zod';
export const EstadoOrdenCompraEnum = z.enum([
'BORRADOR',
'PENDIENTE',
'PARCIAL',
'COMPLETADA',
'CANCELADA', ]);
export const DetalleOrdenInputSchema = z.object({
productoId: z.string().min(1, 'El SKU/Producto es obligatorio'), cantidadSolicitada: z.number().int().positive('La cantidad debe ser mayor a
0'), costoUnitario: z.number().nonnegative('El costo no puede ser negativo'), });
export const CrearOrdenCompraSchema = z.object({
codigo: z.string().min(3, 'El código único es obligatorio'), proveedorId: z.string().min(1, 'El proveedor es obligatorio'), bodegaDestinoId: z.string().min(1, 'La bodega destino es obligatoria'), observaciones: z.string().optional(), estadoInicial: z.enum(['BORRADOR', 'PENDIENTE']).default('BORRADOR'), detalles: z.array(DetalleOrdenInputSchema).min(1, 'Debe incluir al menos
un ítem'), });
export const CambiarEstadoOrdenSchema = z.object({
ordenId: z.string().min(1), nuevoEstado: EstadoOrdenCompraEnum, motivoCancelacion: z.string().optional(), });
export type CrearOrdenCompraInput = z.infer<typeof
CrearOrdenCompraSchema>;
Usa el código con precaución. 2. Validadores de Recepción (src/lib/validators/reception.ts)
typescript
import { z } from 'zod';
export const RecepcionSerializadaSchema = z.object({
ordenCompraId: z.string().min(1), detalleOrdenId: z.string().min(1),
sku: z.string().min(1, 'SKU requerido'), serial: z.string().min(3, 'Serial inválido'),
imei: z.string().length(15, 'El IMEI debe tener 15 dígitos').optional(), ubicacion: z.string().min(1, 'Ubicación en bodega requerida'), });
export const RecepcionAccesorioSchema = z.object({
ordenCompraId: z.string().min(1), detalleOrdenId: z.string().min(1), sku: z.string().min(1), cantidadRecibida: z.number().int().positive('La cantidad debe ser mayor a
0'), ubicacion: z.string().min(1, 'Ubicación requerida'), costoUnitario: z.number().nonnegative(), });
export type RecepcionSerializadaInput = z.infer<typeof
RecepcionSerializadaSchema>;export type RecepcionAccesorioInput =
z.infer<typeof RecepcionAccesorioSchema>;
Usa el código con precaución. 3. Servicio de Compras (src/lib/services/purchases.service.ts)
typescript
import { prisma } from '@/lib/prisma'; // Ajustar según ruta de tu cliente
Prismaimport { CrearOrdenCompraSchema, CambiarEstadoOrdenSchema, CrearOrdenCompraInput } from '../validators/purchases';
export class PurchasesService {
static async crearOrden(data: CrearOrdenCompraInput) {
const validado = CrearOrdenCompraSchema.parse(data);
const existeCodigo = await prisma.ordenCompra.findUnique({
where: { codigo: validado.codigo }, });
if (existeCodigo) {
throw new Error(`El código de orden ${validado.codigo} ya existe.`);
}
return await prisma.ordenCompra.create({
data: {
codigo: validado.codigo, proveedorId: validado.proveedorId, bodegaDestinoId: validado.bodegaDestinoId, observaciones: validado.observaciones, estado: validado.estadoInicial, detalles: {
create: validado.detalles.map((item) => ({
productoId: item.productoId,
cantidadSolicitada: item.cantidadSolicitada, cantidadRecibida: 0, costoUnitario: item.costoUnitario, })), }, },
include: { detalles: true }, });
}
static async cambiarEstado(ordenId: string, nuevoEstado: string) {
const validado = CambiarEstadoOrdenSchema.parse({ ordenId, nuevoEstado });
const orden = await prisma.ordenCompra.findUnique({
where: { id: validado.ordenId },
include: { detalles: true }, });
if (!orden) throw new Error('Orden de compra no encontrada.');
// Reglas de transición de estados
if (orden.estado === 'COMPLETADA' || orden.estado === 'CANCELADA') {
throw new Error(`No se puede modificar una orden en estado
${orden.estado}.`);
}
if (validado.nuevoEstado === 'CANCELADA' && orden.estado ===
'PARCIAL') {
throw new Error('No se puede cancelar una orden que ya tiene
recepciones parciales.');
}
return await prisma.ordenCompra.update({
where: { id: validado.ordenId }, data: { estado: validado.nuevoEstado }, });
}
static async listarOrdenes() {
return await prisma.ordenCompra.findMany({
include: { detalles: true }, orderBy: { createdAt: 'desc' }, });
}
}
Usa el código con precaución. 4. Servicio de Recepción (src/lib/services/reception.service.ts)
typescript
import { prisma } from '@/lib/prisma';import {
RecepcionSerializadaSchema, RecepcionAccesorioSchema, RecepcionSerializadaInput, RecepcionAccesorioInput, } from '../validators/reception';// Importar aquí el servicio central de
inventario de tu equipo// import { InventoryService } from
'./inventory.service';
export class ReceptionService {
/**
* Recepción unidad por unidad (ideal para escáner HID) */
static async recibirUnidadSerializada(input: RecepcionSerializadaInput) {
try {
const data = RecepcionSerializadaSchema.parse(input);
return await prisma.$transaction(async (tx) => {
// 1. Validar orden y detalle
const orden = await tx.ordenCompra.findUnique({
where: { id: data.ordenCompraId },
include: { detalles: true }, });
if (!orden || !['PENDIENTE', 'PARCIAL'].includes(orden.estado)) {
throw new Error('La orden no está habilitada para recibir
mercancía.');
}
const detalle = orden.detalles.find((d) => d.id === data.detalleOrdenId);
if (!detalle) throw new Error('El ítem no pertenece a esta orden de
compra.');
if (detalle.cantidadRecibida + 1 > detalle.cantidadSolicitada) {
throw new Error('Cantidad excedida: Ya se recibió el total autorizado
para este SKU.');
}
// 2. Validar unicidad de Serial / IMEI
const duplicado = await tx.unidadFisica.findFirst({
where: {
OR: [
{ serial: data.serial },
...(data.imei ? [{ imei: data.imei }] : []), ], }, });
if (duplicado) {
throw new Error(`El serial ${data.serial} o IMEI ya se encuentra
registrado en el sistema.`);
}
// 3. Crear UnidadFisica
const unidad = await tx.unidadFisica.create({
data: {
serial: data.serial,
imei: data.imei, productoId: detalle.productoId, bodegaId: orden.bodegaDestinoId, ubicacion: data.ubicacion, costoAdquisicion: detalle.costoUnitario, estado: 'DISPONIBLE', },
});
// 4. Actualizar cantidad recibida en detalle
await tx.detalleOrdenCompra.update({
where: { id: detalle.id }, data: { cantidadRecibida: { increment: 1 } }, });
// 5. Recalcular estado de la orden (PARCIAL vs COMPLETADA)
const detallesActualizados = await tx.detalleOrdenCompra.findMany({
where: { ordenCompraId: orden.id }, });
const completa = detallesActualizados.every(
(d) => d.cantidadRecibida >= d.cantidadSolicitada
);
await tx.ordenCompra.update({
where: { id: orden.id }, data: { estado: completa ? 'COMPLETADA' : 'PARCIAL' }, });
// 6. Llamar al servicio central de inventario para historial (ajustar
firma según compañero)
// await InventoryService.registrarMovimientoTx(tx, { ... });
return {
success: true, message: `Unidad ${data.serial} ingresada correctamente.`, unidad, ordenCompletada: completa, };
});
} catch (error: any) {
// Respuesta estructurada para retroalimentación inmediata al lector
HID
return {
success: false, message: error.message || 'Error al procesar lectura del escáner.', };
}
}
/**
* Recepción por lote para accesorios
*/
static async recibirAccesorio(input: RecepcionAccesorioInput) {
const data = RecepcionAccesorioSchema.parse(input);
return await prisma.$transaction(async (tx) => {
const orden = await tx.ordenCompra.findUnique({
where: { id: data.ordenCompraId },
include: { detalles: true }, });
if (!orden || !['PENDIENTE', 'PARCIAL'].includes(orden.estado)) {
throw new Error('La orden no está habilitada para recepción.');
}
const detalle = orden.detalles.find((d) => d.id === data.detalleOrdenId);
if (!detalle) throw new Error('Detalle de orden no encontrado.');
if (detalle.cantidadRecibida + data.cantidadRecibida >
detalle.cantidadSolicitada) {
throw new Error('La cantidad recibida supera la cantidad pendiente
de la orden.');
}
// Actualizar o crear StockAccesorio
const stockExistente = await tx.stockAccesorio.findFirst({
where: {
productoId: detalle.productoId, bodegaId: orden.bodegaDestinoId, ubicacion: data.ubicacion, }, });
if (stockExistente) {
await tx.stockAccesorio.update({
where: { id: stockExistente.id }, data: { cantidad: { increment: data.cantidadRecibida } }, });
} else {
await tx.stockAccesorio.create({
data: {
productoId: detalle.productoId, bodegaId: orden.bodegaDestinoId, ubicacion: data.ubicacion, cantidad: data.cantidadRecibida, costoPromedio: data.costoUnitario,
}, });
}
await tx.detalleOrdenCompra.update({
where: { id: detalle.id }, data: { cantidadRecibida: { increment: data.cantidadRecibida } }, });
const detallesActualizados = await tx.detalleOrdenCompra.findMany({
where: { ordenCompraId: orden.id }, });
const completa = detallesActualizados.every(
(d) => d.cantidadRecibida >= d.cantidadSolicitada
);
await tx.ordenCompra.update({
where: { id: orden.id }, data: { estado: completa ? 'COMPLETADA' : 'PARCIAL' }, });
return { success: true, ordenCompletada: completa };
});
}
}
Usa el código con precaución. 5. Servicio de Importaciones (src/lib/services/imports.service.ts)
typescript
export interface CostosImportacionInput {
valorFobTotal: number;
fleteInternacional: number;
seguro: number;
gastosDocumentacion: number;
impuestosNacionalizacion: number;
tipoCambio: number; // Ej. 1.0 si es en USD o tasa de conversión local
items: {
sku: string;
cantidad: number;
precioFobUnitario: number;
}[];
}
export class ImportsService {
/**
* Calcula el costo CIF y prorratea los gastos de nacionalización por valor
FOB
*/
static calcularDistribucionCostos(data: CostosImportacionInput) {
const cif = data.valorFobTotal + data.fleteInternacional + data.seguro;
const gastosTotales = data.fleteInternacional +
data.seguro +
data.gastosDocumentacion +
data.impuestosNacionalizacion;
const itemsConCostoReal = data.items.map((item) => {
const subtotalFobItem = item.cantidad * item.precioFobUnitario;
// Factor de participación sobre el FOB total
const porcentajeParticipacion = subtotalFobItem / data.valorFobTotal;
const gastosAsignados = gastosTotales * porcentajeParticipacion;
const costoTotalItem = (subtotalFobItem + gastosAsignados) * data.tipoCambio;
const costoUnitarioFinal = costoTotalItem / item.cantidad;
return {
sku: item.sku,
cantidad: item.cantidad, costoUnitarioFob: item.precioFobUnitario, costoUnitarioAdquisicion: Number(costoUnitarioFinal.toFixed(4)), costoTotalLinea: Number(costoTotalItem.toFixed(2)), };
});
return {
valorFobTotal: data.valorFobTotal, valorCif: Number(cif.toFixed(2)), costoTotalImportacion: Number(((data.valorFobTotal + gastosTotales) * data.tipoCambio).toFixed(2)), desgloseItems: itemsConCostoReal, };
}
}
Usa el código con precaución. 6. Matriz de Casos de Prueba (QA para tu entrega)
ID
Escenario de
Prueba
Datos de Entrada Resultado Esperado
CP- 01
Crear orden de
compra válida
Código único OC-001, 2
SKUs, cantidades > 0
Orden creada en estado
BORRADOR o PENDIENTE. CP- 02
Cancelar orden con
recepción parcial
Orden en estado
PARCIAL -> cambiar a
Error de validación; la orden
mantiene estado PARCIAL.
CANCELADA
CP- 03
Escaneo HID de IMEI
válido
Orden PENDIENTE, SKU correcto, IMEI nuevo
de 15 dígitos
Crea UnidadFisica, suma +1
recibida, responde { success:
true }. CP- 04
Escaneo HID de IMEI
duplicado
Mismo IMEI del caso CP- 03
Rollback de transacción, responde { success: false, message: "...ya registrado" }. CP- 05
Completar orden
automáticamente
Recibir la última unidad
pendiente de la orden
Estado de OrdenCompra pasa
automáticamente a
COMPLETADA. Para ajustar los nombres exactos de columnas y relaciones del código a tu
base de datos, compárteme:  El fragmento de tu archivo schema.prisma (los modelos OrdenCompra, DetalleOrdenCompra, UnidadFisica y StockAccesorio)  La firma de la función del servicio central de inventario que creó tu
compañero
