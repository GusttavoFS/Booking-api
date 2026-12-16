import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { hash, compare } from 'bcryptjs';
import { prisma } from '../lib/prisma';
import { verifyJwt } from '../middlewares/verify-jwt';

export async function authRoutes(app: FastifyInstance) {
  // 1. Cadastro de Usuário (Cliente ou Prestador)
  app.post('/users', async (request, reply) => {
    const createUserSchema = z.object({
      name: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres'),
      email: z.string().email('E-mail inválido'),
      phone: z.string().min(8, 'Telefone inválido'),
      password: z.string().min(6, 'A senha deve ter pelo menos 6 caracteres'),
      role: z.enum(['CLIENT', 'PROVIDER']).default('CLIENT'),
    });

    const parsed = createUserSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ message: 'Dados inválidos', errors: parsed.error.format() });
    }

    const { name, email, phone, password, role } = parsed.data;

    const userExists = await prisma.user.findUnique({ where: { email } });
    if (userExists) {
      return reply.status(409).send({ message: 'Este e-mail já está cadastrado.' });
    }

    const passwordHash = await hash(password, 8);

    const user = await prisma.user.create({
      data: { name, email, phone, passwordHash, role },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        createdAt: true,
      },
    });

    return reply.status(201).send({ user });
  });

  // 2. Login (Geração de Token JWT)
  app.post('/sessions', async (request, reply) => {
    const loginSchema = z.object({
      email: z.string().email(),
      password: z.string(),
    });

    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ message: 'E-mail ou senha inválidos.' });
    }

    const { email, password } = parsed.data;

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return reply.status(401).send({ message: 'Credenciais inválidas.' });
    }

    const isPasswordValid = await compare(password, user.passwordHash);
    if (!isPasswordValid) {
      return reply.status(401).send({ message: 'Credenciais inválidas.' });
    }

    const token = app.jwt.sign(
      { role: user.role },
      { sub: user.id, expiresIn: '7d' }
    );

    return reply.send({ token });
  });

  // 3. Perfil do Usuário Logado (Rota Protegida)
  app.get('/me', { onRequest: [verifyJwt] }, async (request, reply) => {
    const user = await prisma.user.findUnique({
      where: { id: request.user.sub },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        createdAt: true,
      },
    });

    return reply.send({ user });
  });
}