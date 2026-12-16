# 📅 Booking API

API RESTful de agendamento de serviços com controle de acesso baseado em papéis (**RBAC**), gestão de grade semanal de disponibilidade e prevenção automática de conflitos de horário (*double-booking*).

![Node.js](https://img.shields.io/badge/Node.js-20+-339933?style=flat&logo=node.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5+-3178C6?style=flat&logo=typescript&logoColor=white)
![Fastify](https://img.shields.io/badge/Fastify-4+-000000?style=flat&logo=fastify&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-ORM-2D3748?style=flat&logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-4169E1?style=flat&logo=postgresql&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-E2E_Tests-6E9F18?style=flat&logo=vitest&logoColor=white)

---

## 🚀 Tecnologias e Arquitetura

- **Runtime & Linguagem:** Node.js + TypeScript (`strict` mode)
- **Framework HTTP:** Fastify (alta performance e baixo overhead)
- **Banco de Dados & ORM:** PostgreSQL (Neon) + Prisma ORM
- **Autenticação & Segurança:** JWT (`@fastify/jwt`) + Hash de senhas com `bcryptjs`
- **Validação de Dados:** Zod (schemas tipados para payloads e parâmetros)
- **Documentação Interativa:** OpenAPI / Swagger UI (`@fastify/swagger` + `@fastify/swagger-ui`)
- **Testes Automatizados:** Vitest + `fastify.inject()` (testes E2E sem colisão de portas)

---

## 🧠 Regras de Negócio Implementadas

1. **Controle de Acesso (RBAC):**
   - `PROVIDER`: cria/gerencia seus próprios serviços, configura sua disponibilidade semanal e visualiza sua agenda.
   - `CLIENT`: consulta serviços disponíveis, agenda horários e gerencia suas reservas.
2. **Consistência de Fuso Horário (UTC):**
   - Todos os agendamentos são processados e armazenados em **UTC**, comparando dia da semana e janela de atendimento de forma determinística.
3. **Validação de Janela de Atendimento:**
   - Um agendamento só é permitido se o horário inicial e o horário final (`startTime + durationMinutes`) estiverem integralmente dentro da grade semanal configurada pelo prestador.
4. **Prevenção de Conflitos (*Double-Booking*):**
   - Bloqueia reservas sobrepostas (`409 Conflict`) para o mesmo prestador quando já existe um agendamento ativo (`CONFIRMED`), liberando o horário automaticamente caso seja cancelado (`CANCELED`).

---

## 📂 Estrutura do Projeto

```text
├── prisma/
│   └── schema.prisma          # Modelagem relacional (User, Service, Availability, Appointment)
├── requests/                  # Coleção de requisições HTTP (REST Client)
├── src/
│   ├── lib/
│   │   └── prisma.ts          # Instância singleton do Prisma Client
│   ├── middlewares/
│   │   └── verify-jwt.ts      # Middleware de autenticação JWT
│   ├── routes/
│   │   ├── auth.routes.ts     # Cadastro e login (/users, /sessions)
│   │   ├── services.routes.ts # CRUD de serviços (/services)
│   │   ├── availability.routes.ts # Grade semanal (/availability)
│   │   └── bookings.routes.ts # Agendamentos, conflitos e cancelamento (/bookings)
│   └── server.ts              # Configuração do Fastify, plugins e Swagger
├── tests/
│   └── booking-flow.spec.ts   # Suíte de testes automatizados E2E
└── package.json