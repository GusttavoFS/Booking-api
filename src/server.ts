import Fastify from 'fastify';
import fastifyJwt from '@fastify/jwt';
import fastifySwagger from '@fastify/swagger';
import fastifySwaggerUi from '@fastify/swagger-ui';
import cors from '@fastify/cors';

import { authRoutes } from './routes/auth.routes';
import { servicesRoutes } from './routes/services.routes';
import { availabilityRoutes } from './routes/availability.routes';
import { bookingsRoutes } from './routes/bookings.routes';

export const app = Fastify({ logger: true });

app.register(fastifyJwt, {
  secret: process.env.JWT_SECRET || 'supersecret-dev-key',
});

app.register(cors, {
  origin: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
});

// Documentação OpenAPI / Swagger
app.register(fastifySwagger, {
  openapi: {
    info: {
      title: 'Booking API',
      description: 'API RESTful para gestão de serviços, disponibilidade semanal e agendamentos com prevenção de conflitos.',
      version: '1.0.0',
    },
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
  },
});

app.register(fastifySwaggerUi, {
  routePrefix: '/docs',
});

// Registro das rotas
app.register(authRoutes);
app.register(servicesRoutes);
app.register(availabilityRoutes);
app.register(bookingsRoutes);

// Inicializa o servidor apenas quando executado diretamente (não durante os testes)
if (require.main === module) {
  const port = Number(process.env.PORT) || 3333;
  app.listen({ port, host: '0.0.0.0' }).then(() => {
    console.log(`🚀 Server running on http://localhost:${port}`);
    console.log(`📚 Docs available at http://localhost:${port}/docs`);
  });
}