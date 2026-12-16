import 'dotenv/config';
import Fastify from 'fastify';
import fastifyJwt from '@fastify/jwt';
import { authRoutes } from './routes/auth.routes';
import { servicesRoutes } from './routes/services.routes';
import { availabilityRoutes } from './routes/availability.routes';
import { bookingsRoutes } from './routes/bookings.routes';

const app = Fastify({ logger: true });


app.register(fastifyJwt, {
  secret: process.env.JWT_SECRET || 'fallback-secret-dev',
});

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