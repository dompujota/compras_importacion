import { z } from 'zod';

export const RecepcionSerializadaSchema = z.object({
  ordenCompraId: z.string().min(1),
  detalleOrdenId: z.string().min(1),
  sku: z.string().min(1, 'SKU requerido'),
  serial: z.string().min(3, 'Serial inválido'),
  imei: z.string().length(15, 'El IMEI debe tener 15 dígitos').optional(),
  ubicacion: z.string().min(1, 'Ubicación en bodega requerida'),
});

export const RecepcionAccesorioSchema = z.object({
  ordenCompraId: z.string().min(1),
  detalleOrdenId: z.string().min(1),
  sku: z.string().min(1),
  cantidadRecibida: z.number().int().positive('La cantidad debe ser mayor a 0'),
  ubicacion: z.string().min(1, 'Ubicación requerida'),
  costoUnitario: z.number().nonnegative(),
});

export type RecepcionSerializadaInput = z.infer<typeof RecepcionSerializadaSchema>;
< HEAD
export type RecepcionAccesorioInput = z.infer<typeof RecepcionAccesorioSchema>;
=======
export type RecepcionAccesorioInput = z.infer<typeof RecepcionAccesorioSchema>;
>>>>>>> 507ec04dd6eb2778856ed25d713360a3073c429a

