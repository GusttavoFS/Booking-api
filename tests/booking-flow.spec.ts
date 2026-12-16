import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { app } from '../src/server';
import { prisma } from '../src/lib/prisma';

describe('Booking API - Complete E2E Flow', () => {
  const uniqueSuffix = Date.now();
  const providerEmail = `provider-${uniqueSuffix}@test.com`;
  const clientEmail = `client-${uniqueSuffix}@test.com`;

  let providerToken = '';
  let clientToken = '';
  let serviceId = '';
  let appointmentId = '';

  // Próxima segunda-feira futura garantida (em 2027) às 14:00 UTC
  const targetDate = '2027-01-11T14:00:00.000Z';

  beforeAll(async () => {
    await app.ready();
  });

  afterAll(async () => {
    // Limpa os dados de teste criados no banco
    await prisma.appointment.deleteMany({
      where: {
        OR: [
          { client: { email: clientEmail } },
          { provider: { email: providerEmail } },
        ],
      },
    });
    await prisma.availability.deleteMany({
      where: { provider: { email: providerEmail } },
    });
    await prisma.service.deleteMany({
      where: { provider: { email: providerEmail } },
    });
    await prisma.user.deleteMany({
      where: { email: { in: [providerEmail, clientEmail] } },
    });

    await app.close();
  });

  it('should register a PROVIDER and a CLIENT', async () => {
    const providerRes = await app.inject({
      method: 'POST',
      url: '/users',
      payload: {
        name: 'Test Provider',
        email: providerEmail,
        phone: '11999990001',
        password: 'password123',
        role: 'PROVIDER',
      },
    });
    expect(providerRes.statusCode).toBe(201);

    const clientRes = await app.inject({
      method: 'POST',
      url: '/users',
      payload: {
        name: 'Test Client',
        email: clientEmail,
        phone: '11999990002',
        password: 'password123',
        role: 'CLIENT',
      },
    });
    expect(clientRes.statusCode).toBe(201);
  });

  it('should authenticate both users and return JWT tokens', async () => {
    const providerLogin = await app.inject({
      method: 'POST',
      url: '/sessions',
      payload: { email: providerEmail, password: 'password123' },
    });
    expect(providerLogin.statusCode).toBe(200);
    providerToken = providerLogin.json().token;
    expect(providerToken).toBeTruthy();

    const clientLogin = await app.inject({
      method: 'POST',
      url: '/sessions',
      payload: { email: clientEmail, password: 'password123' },
    });
    expect(clientLogin.statusCode).toBe(200);
    clientToken = clientLogin.json().token;
    expect(clientToken).toBeTruthy();
  });

  it('should allow PROVIDER to create a service and configure weekly availability', async () => {
    const serviceRes = await app.inject({
      method: 'POST',
      url: '/services',
      headers: { Authorization: `Bearer ${providerToken}` },
      payload: {
        name: 'Corte de Cabelo Teste',
        durationMinutes: 45,
        priceInCents: 5000,
      },
    });
    expect(serviceRes.statusCode).toBe(201);
    serviceId = serviceRes.json().service.id;

    // 2027-01-11 é Segunda-feira (dayOfWeek = 1)
    const availabilityRes = await app.inject({
      method: 'POST',
      url: '/availability',
      headers: { Authorization: `Bearer ${providerToken}` },
      payload: {
        slots: [
          { dayOfWeek: 1, startTime: '09:00', endTime: '18:00' },
        ],
      },
    });
    expect(availabilityRes.statusCode).toBe(201);
  });

  it('should allow CLIENT to create a booking within provider availability', async () => {
    const bookingRes = await app.inject({
      method: 'POST',
      url: '/bookings',
      headers: { Authorization: `Bearer ${clientToken}` },
      payload: {
        serviceId,
        startTime: targetDate,
      },
    });
    expect(bookingRes.statusCode).toBe(201);
    appointmentId = bookingRes.json().booking.id;
    expect(bookingRes.json().booking.status).toBe('CONFIRMED');
  });

  it('should prevent double-booking on overlapping time slots (409 Conflict)', async () => {
    const conflictRes = await app.inject({
      method: 'POST',
      url: '/bookings',
      headers: { Authorization: `Bearer ${clientToken}` },
      payload: {
        serviceId,
        startTime: '2027-01-11T14:20:00.000Z',
      },
    });
    expect(conflictRes.statusCode).toBe(409);
  });

  it('should allow CLIENT to cancel the booking', async () => {
    const cancelRes = await app.inject({
      method: 'PATCH',
      url: `/bookings/${appointmentId}/cancel`,
      headers: { Authorization: `Bearer ${clientToken}` },
    });
    expect(cancelRes.statusCode).toBe(200);
    expect(cancelRes.json().booking.status).toBe('CANCELED');
  });
});