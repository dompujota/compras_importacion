import { prisma } from '@/lib/prisma';
import {
  CrearOrdenCompraSchema,
  CambiarEstadoOrdenSchema,
  CrearOrdenCompraInput,
} from '../validators/purchases';

export class PurchasesService {
  static async crearOrden(data: CrearOrdenCompraInput) {
    const validado = CrearOrdenCompraSchema.parse(data);

    const existeCodigo = await prisma.ordenCompra.findUnique({
      where: { codigo: validado.codigo },
    });

    if (existeCodigo) {
      throw new Error(`El código de orden ${validado.codigo} ya existe.`);
    }

    return await prisma.ordenCompra.create({
      data: {
        codigo: validado.codigo,
        proveedorId: validado.proveedorId,
        bodegaDestinoId: validado.bodegaDestinoId,
        observaciones: validado.observaciones,
        estado: validado.estadoInicial,
        detalles: {
          create: validado.detalles.map((item) => ({
            productoId: item.productoId,
            cantidadSolicitada: item.cantidadSolicitada,
            cantidadRecibida: 0,
            costoUnitario: item.costoUnitario,
          })),
        },
      },
      include: { detalles: true },
    });
  }

  static async cambiarEstado(ordenId: string, nuevoEstado: string) {
    const validado = CambiarEstadoOrdenSchema.parse({ ordenId, nuevoEstado });

    const orden = await prisma.ordenCompra.findUnique({
      where: { id: validado.ordenId },
      include: { detalles: true },
    });

    if (!orden) throw new Error('Orden de compra no encontrada.');

    if (orden.estado === 'COMPLETADA' || orden.estado === 'CANCELADA') {
      throw new Error(`No se puede modificar una orden en estado ${orden.estado}.`);
    }

    if (validado.nuevoEstado === 'CANCELADA' && orden.estado === 'PARCIAL') {
      throw new Error('No se puede cancelar una orden que ya tiene recepciones parciales.');
    }

    return await prisma.ordenCompra.update({
      where: { id: validado.ordenId },
      data: { estado: validado.nuevoEstado },
    });
  }

  static async listarOrdenes() {
    return await prisma.ordenCompra.findMany({
      include: { detalles: true },
      orderBy: { createdAt: 'desc' },
    });
  }
< HEAD
}
=======
}
>>>>>>> 507ec04dd6eb2778856ed25d713360a3073c429a

