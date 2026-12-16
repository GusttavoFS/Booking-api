import '@fastify/jwt';

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: { role: 'CLIENT' | 'PROVIDER' };
    user: {
      sub: string;
      role: 'CLIENT' | 'PROVIDER';
    };
  }
}