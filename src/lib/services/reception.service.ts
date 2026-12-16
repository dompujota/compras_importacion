import { prisma } from '@/lib/prisma';
import {
  RecepcionSerializadaSchema,
  RecepcionAccesorioSchema,
  RecepcionSerializadaInput,
  RecepcionAccesorioInput,
} from '../validators/reception';

export class ReceptionService {
  static async recibirUnidadSerializada(input: RecepcionSerializadaInput) {
    try {
      const data = RecepcionSerializadaSchema.parse(input);

      return await prisma.$transaction(async (tx) => {
        const orden = await tx.ordenCompra.findUnique({
          where: { id: data.ordenCompraId },
          include: { detalles: true },
        });

        if (!orden || !['PENDIENTE', 'PARCIAL'].includes(orden.estado)) {
          throw new Error('La orden no está habilitada para recibir mercancía.');
        }

        const detalle = orden.detalles.find((d) => d.id === data.detalleOrdenId);
        if (!detalle) throw new Error('El ítem no pertenece a esta orden de compra.');

        if (detalle.cantidadRecibida + 1 > detalle.cantidadSolicitada) {
          throw new Error('Cantidad excedida: Ya se recibió el total autorizado para este SKU.');
        }

        const duplicado = await tx.unidadFisica.findFirst({
          where: {
            OR: [
              { serial: data.serial },
              ...(data.imei ? [{ imei: data.imei }] : []),
            ],
          },
        });

        if (duplicado) {
          throw new Error(`El serial ${data.serial} o IMEI ya se encuentra registrado en el sistema.`);
        }

        const unidad = await tx.unidadFisica.create({
          data: {
            serial: data.serial,
            imei: data.imei,
            productoId: detalle.productoId,
            bodegaId: orden.bodegaDestinoId,
            ubicacion: data.ubicacion,
            costoAdquisicion: detalle.costoUnitario,
            estado: 'DISPONIBLE',
          },
        });

        await tx.detalleOrdenCompra.update({
          where: { id: detalle.id },
          data: { cantidadRecibida: { increment: 1 } },
        });

        const detallesActualizados = await tx.detalleOrdenCompra.findMany({
          where: { ordenCompraId: orden.id },
        });

        const completa = detallesActualizados.every(
          (d) => d.cantidadRecibida >= d.cantidadSolicitada
        );

        await tx.ordenCompra.update({
          where: { id: orden.id },
          data: { estado: completa ? 'COMPLETADA' : 'PARCIAL' },
        });

        return {
          success: true,
          message: `Unidad ${data.serial} ingresada correctamente.`,
          unidad,
          ordenCompletada: completa,
        };
      });
    } catch (error: any) {
      return {
        success: false,
        message: error.message || 'Error al procesar lectura del escáner.',
      };
    }
  }

  static async recibirAccesorio(input: RecepcionAccesorioInput) {
    const data = RecepcionAccesorioSchema.parse(input);

    return await prisma.$transaction(async (tx) => {
      const orden = await tx.ordenCompra.findUnique({
        where: { id: data.ordenCompraId },
        include: { detalles: true },
      });

      if (!orden || !['PENDIENTE', 'PARCIAL'].includes(orden.estado)) {
        throw new Error('La orden no está habilitada para recepción.');
      }

      const detalle = orden.detalles.find((d) => d.id === data.detalleOrdenId);
      if (!detalle) throw new Error('Detalle de orden no encontrado.');

      if (detalle.cantidadRecibida + data.cantidadRecibida > detalle.cantidadSolicitada) {
        throw new Error('La cantidad recibida supera la cantidad pendiente de la orden.');
      }

      const stockExistente = await tx.stockAccesorio.findFirst({
        where: {
          productoId: detalle.productoId,
          bodegaId: orden.bodegaDestinoId,
          ubicacion: data.ubicacion,
        },
      });

      if (stockExistente) {
        await tx.stockAccesorio.update({
          where: { id: stockExistente.id },
          data: { cantidad: { increment: data.cantidadRecibida } },
        });
      } else {
        await tx.stockAccesorio.create({
          data: {
            productoId: detalle.productoId,
            bodegaId: orden.bodegaDestinoId,
            ubicacion: data.ubicacion,
            cantidad: data.cantidadRecibida,
            costoPromedio: data.costoUnitario,
          },
        });
      }

      await tx.detalleOrdenCompra.update({
        where: { id: detalle.id },
        data: { cantidadRecibida: { increment: data.cantidadRecibida } },
      });

      const detallesActualizados = await tx.detalleOrdenCompra.findMany({
        where: { ordenCompraId: orden.id },
      });

      const completa = detallesActualizados.every(
        (d) => d.cantidadRecibida >= d.cantidadSolicitada
      );

      await tx.ordenCompra.update({
        where: { id: orden.id },
        data: { estado: completa ? 'COMPLETADA' : 'PARCIAL' },
      });

      return { success: true, ordenCompletada: completa };
    });
  }
< HEAD
}
=======
}
>>>>>>> 507ec04dd6eb2778856ed25d713360a3073c429a

