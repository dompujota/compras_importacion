import { z } from 'zod';

export const EstadoOrdenCompraEnum = z.enum([
  'BORRADOR',
  'PENDIENTE',
  'PARCIAL',
  'COMPLETADA',
  'CANCELADA',
]);

export const DetalleOrdenInputSchema = z.object({
  productoId: z.string().min(1, 'El SKU/Producto es obligatorio'),
  cantidadSolicitada: z.number().int().positive('La cantidad debe ser mayor a 0'),
  costoUnitario: z.number().nonnegative('El costo no puede ser negativo'),
});

export const CrearOrdenCompraSchema = z.object({
  codigo: z.string().min(3, 'El código único es obligatorio'),
  proveedorId: z.string().min(1, 'El proveedor es obligatorio'),
  bodegaDestinoId: z.string().min(1, 'La bodega destino es obligatoria'),
  observaciones: z.string().optional(),
  estadoInicial: z.enum(['BORRADOR', 'PENDIENTE']).default('BORRADOR'),
  detalles: z.array(DetalleOrdenInputSchema).min(1, 'Debe incluir al menos un ítem'),
});

export const CambiarEstadoOrdenSchema = z.object({
  ordenId: z.string().min(1),
  nuevoEstado: EstadoOrdenCompraEnum,
  motivoCancelacion: z.string().optional(),
});

< HEAD
export type CrearOrdenCompraInput = z.infer<typeof CrearOrdenCompraSchema>;
=======
export type CrearOrdenCompraInput = z.infer<typeof CrearOrdenCompraSchema>;
>>>>>>> 507ec04dd6eb2778856ed25d713360a3073c429a

