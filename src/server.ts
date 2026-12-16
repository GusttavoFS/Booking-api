import 'dotenv/config';
import Fastify from 'fastify';
import fastifyJwt from '@fastify/jwt';
import fastifySwagger from '@fastify/swagger';
import fastifySwaggerUi from '@fastify/swagger-ui';
import { authRoutes } from './routes/auth.routes';
import { servicesRoutes } from './routes/services.routes';
import { availabilityRoutes } from './routes/availability.routes';
import { bookingsRoutes } from './routes/bookings.routes';

const app = Fastify({ logger: true });


app.register(fastifyJwt, {
  secret: process.env.JWT_SECRET || 'fallback-secret-dev',
});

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


// Inicializa o servidor apenas quando executado diretamente (facilita os testes no próximo passo)
if (require.main === module) {
  const port = Number(process.env.PORT) || 3333;
  app.listen({ port, host: '0.0.0.0' }).then(() => {
    console.log(`🚀 Server running on http://localhost:${port}`);
    console.log(`📚 Docs available at http://localhost:${port}/docs`);
  });
}

app.register(servicesRoutes);
app.register(authRoutes);
app.register(availabilityRoutes);
app.register(bookingsRoutes);

app.get('/health', async () => {
  return { status: 'ok', timestamp: new Date().toISOString() };
});

const start = async () => {
  try {
    await app.listen({ port: 3333, host: '0.0.0.0' });
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

start();