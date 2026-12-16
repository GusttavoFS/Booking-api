import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { verifyJwt } from '../middlewares/verify-jwt';

export async function availabilityRoutes(app: FastifyInstance) {
  // 1. Definir ou Atualizar Disponibilidade Semanal (Apenas PROVIDER)
  app.post('/availability', { onRequest: [verifyJwt] }, async (request, reply) => {
    if (request.user.role !== 'PROVIDER') {
      return reply.status(403).send({ message: 'Apenas prestadores podem configurar disponibilidade.' });
    }

    const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

    const availabilitySchema = z.object({
      slots: z.array(
        z.object({
          dayOfWeek: z.number().int().min(0).max(6), // 0 = Domingo, 6 = Sábado
          startTime: z.string().regex(timeRegex, 'Formato inválido. Use HH:mm (ex: 09:00)'),
          endTime: z.string().regex(timeRegex, 'Formato inválido. Use HH:mm (ex: 18:00)'),
        })
      ).min(1, 'Informe pelo menos um horário de atendimento'),
    });

    const parsed = availabilitySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ message: 'Dados inválidos', errors: parsed.error.format() });
    }

    const { slots } = parsed.data;
    const providerId = request.user.sub;

    for (const slot of slots) {
      if (slot.startTime >= slot.endTime) {
        return reply.status(400).send({
          message: `O horário inicial (${slot.startTime}) deve ser menor que o final (${slot.endTime}).`,
        });
      }
    }

    // Substitui a grade semanal atual do prestador de forma atômica
    const createdSlots = await prisma.$transaction(async (tx) => {
      await tx.availability.deleteMany({
        where: { providerId },
      });

      await tx.availability.createMany({
        data: slots.map((slot) => ({
          providerId,
          dayOfWeek: slot.dayOfWeek,
          startTime: slot.startTime,
          endTime: slot.endTime,
        })),
      });

      return tx.availability.findMany({
        where: { providerId },
        orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
      });
    });

    return reply.status(201).send({ availability: createdSlots });
  });

  // 2. Consultar Grade de Disponibilidade de um Prestador (Público)
  app.get('/providers/:providerId/availability', async (request, reply) => {
    const paramsSchema = z.object({
      providerId: z.string().uuid(),
    });

    const parsed = paramsSchema.safeParse(request.params);
    if (!parsed.success) {
      return reply.status(400).send({ message: 'ID do prestador inválido.' });
    }

    const availability = await prisma.availability.findMany({
      where: { providerId: parsed.data.providerId },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
    });

    return reply.send({ availability });
  });
}