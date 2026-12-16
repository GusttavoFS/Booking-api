import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { verifyJwt } from '../middlewares/verify-jwt';

export async function servicesRoutes(app: FastifyInstance) {
  // 1. Cadastrar Novo Serviço (Apenas Prestadores)
  app.post('/services', { onRequest: [verifyJwt] }, async (request, reply) => {
    if (request.user.role !== 'PROVIDER') {
      return reply.status(403).send({ message: 'Apenas prestadores de serviço podem cadastrar serviços.' });
    }

    const createServiceSchema = z.object({
      name: z.string().min(2, 'O nome do serviço deve ter pelo menos 2 caracteres'),
      description: z.string().optional(),
      durationMinutes: z.number().int().min(5, 'Duração mínima de 5 minutos'),
      priceInCents: z.number().int().nonnegative('O preço não pode ser negativo'),
    });

    const parsed = createServiceSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ message: 'Dados inválidos', errors: parsed.error.format() });
    }

    const { name, description, durationMinutes, priceInCents } = parsed.data;

    const service = await prisma.service.create({
      data: {
        providerId: request.user.sub,
        name,
        description,
        durationMinutes,
        priceInCents,
      },
    });

    return reply.status(201).send({ service });
  });

  // 2. Listar Serviços Disponíveis (Público)
  app.get('/services', async (_request, reply) => {
    const services = await prisma.service.findMany({
      include: {
        provider: {
          select: { id: true, name: true },
        },
      },
      orderBy: { name: 'asc' },
    });

    return reply.send({ services });
    });
}
