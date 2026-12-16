import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { verifyJwt } from '../middlewares/verify-jwt';

export async function bookingsRoutes(app: FastifyInstance) {
  // 1. Criar Agendamento (Apenas CLIENT)
  app.post('/bookings', { onRequest: [verifyJwt] }, async (request, reply) => {
    if (request.user.role !== 'CLIENT') {
      return reply.status(403).send({ message: 'Apenas clientes podem realizar agendamentos.' });
    }

    const createBookingSchema = z.object({
      serviceId: z.string().uuid('ID do serviço inválido'),
      startTime: z.string().datetime('Data/hora inválida. Use formato ISO 8601 (ex: 2026-12-21T14:00:00.000Z)'),
    });

    const parsed = createBookingSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ message: 'Dados inválidos', errors: parsed.error.format() });
    }

    const { serviceId, startTime: startTimeStr } = parsed.data;
    const startAt = new Date(startTimeStr);

    if (startAt <= new Date()) {
      return reply.status(400).send({ message: 'Não é possível agendar horários no passado.' });
    }

    // Busca o serviço e o prestador
    const service = await prisma.service.findUnique({
      where: { id: serviceId },
    });

    if (!service) {
      return reply.status(404).send({ message: 'Serviço não encontrado.' });
    }

    const endAt = new Date(startAt.getTime() + service.durationMinutes * 60 * 1000);

    // Valida disponibilidade semanal do prestador (em UTC)
    const dayOfWeek = startAt.getUTCDay();
    const availabilitySlots = await prisma.availability.findMany({
      where: {
        providerId: service.providerId,
        dayOfWeek,
      },
    });

    if (availabilitySlots.length === 0) {
      return reply.status(400).send({ message: 'O prestador não atende neste dia da semana.' });
    }

    const toMinutes = (hhmm: string) => {
      const [h, m] = hhmm.split(':').map(Number);
      return h * 60 + m;
    };

    const reqStartMinutes = startAt.getUTCHours() * 60 + startAt.getUTCMinutes();
    const reqEndMinutes = endAt.getUTCHours() * 60 + endAt.getUTCMinutes();

    const fitsInSchedule = availabilitySlots.some((slot) => {
      const slotStart = toMinutes(slot.startTime);
      const slotEnd = toMinutes(slot.endTime);
      return reqStartMinutes >= slotStart && reqEndMinutes <= slotEnd;
    });

    if (!fitsInSchedule) {
      return reply.status(400).send({ message: 'Horário fora do expediente configurado pelo prestador.' });
    }

    // Verifica conflito de horários (Double Booking)
    const conflictingAppointment = await prisma.appointment.findFirst({
      where: {
        providerId: service.providerId,
        status: 'CONFIRMED',
        AND: [
          { startAt: { lt: endAt } },
          { endAt: { gt: startAt } },
        ],
      },
    });

    if (conflictingAppointment) {
      return reply.status(409).send({ message: 'Este horário já está ocupado.' });
    }

    const booking = await prisma.appointment.create({
      data: {
        clientId: request.user.sub,
        providerId: service.providerId,
        serviceId: service.id,
        startAt,
        endAt,
        status: 'CONFIRMED',
      },
      include: {
        service: { select: { name: true, durationMinutes: true, priceInCents: true } },
        provider: { select: { id: true, name: true } },
      },
    });

    return reply.status(201).send({ booking });
  });

  // 2. Listar Meus Agendamentos (CLIENT vê os seus; PROVIDER vê sua agenda)
  app.get('/bookings', { onRequest: [verifyJwt] }, async (request, reply) => {
    const isProvider = request.user.role === 'PROVIDER';

    const bookings = await prisma.appointment.findMany({
      where: isProvider
        ? { providerId: request.user.sub }
        : { clientId: request.user.sub },
      include: {
        service: { select: { name: true, durationMinutes: true, priceInCents: true } },
        client: { select: { id: true, name: true, phone: true } },
        provider: { select: { id: true, name: true } },
      },
      orderBy: { startAt: 'asc' },
    });

    return reply.send({ bookings });
  });

  // 3. Cancelar Agendamento (Cliente ou Prestador envolvido)
  app.patch('/bookings/:id/cancel', { onRequest: [verifyJwt] }, async (request, reply) => {
    const paramsSchema = z.object({
      id: z.string().uuid('ID do agendamento inválido'),
    });

    const parsed = paramsSchema.safeParse(request.params);
    if (!parsed.success) {
      return reply.status(400).send({ message: 'ID inválido.' });
    }

    const appointment = await prisma.appointment.findUnique({
      where: { id: parsed.data.id },
    });

    if (!appointment) {
      return reply.status(404).send({ message: 'Agendamento não encontrado.' });
    }

    const isOwner = appointment.clientId === request.user.sub || appointment.providerId === request.user.sub;
    if (!isOwner) {
      return reply.status(403).send({ message: 'Você não tem permissão para cancelar este agendamento.' });
    }

    if (appointment.status === 'CANCELED') {
      return reply.status(400).send({ message: 'Este agendamento já foi cancelado.' });
    }

    const updated = await prisma.appointment.update({
      where: { id: appointment.id },
      data: { status: 'CANCELED' },
    });

    return reply.send({ booking: updated });
  });
}