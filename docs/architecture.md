# Arquitetura do Sistema - Booking API

## 1. Visão Geral

A **Booking API** é uma API RESTful projetada para gerenciar agendamentos de serviços em tempo real, garantindo integridade de dados sob alta concorrência e disparando notificações automatizadas.

## 2. Stack Tecnológica

* **Runtime & Linguagem:** Node.js + TypeScript
* **Framework Web:** Fastify
* **Banco de Dados:** PostgreSQL
* **ORM:** Prisma
* **Validação de Dados:** Zod
* **Infraestrutura:** Docker & Docker Compose
* **Documentação de API:** Swagger (OpenAPI 3.0)

## 3. Estratégia de Controle de Concorrência

Para evitar *double booking* (dois clientes reservando o mesmo horário simultaneamente):

1. Utilizamos **Transações ACID** no PostgreSQL (`prisma.$transaction`).
2. Aplicamos bloqueio pessimista (`SELECT ... FOR UPDATE`) ou verificação atômica de intervalo de tempo (`start_at` e `end_at`) dentro da transação antes de confirmar a inserção.
3. Caso haja conflito, a API retorna imediatamente o status HTTP `409 Conflict`.

## 4. Fluxo de Notificações (Webhooks/Eventos)

Após a confirmação da transação no banco de dados, um evento interno é disparado de forma assíncrona para notificar o cliente (E-mail/WhatsApp) sem bloquear a resposta da requisição HTTP.

## 5. CI/CD (Integração e Entrega Contínua)

O repositório utiliza **GitHub Actions** (`.github/workflows/ci.yml`) para validar automaticamente a integridade da aplicação a cada *push* ou *Pull Request*, executando checagem estática de tipos (TypeScript), build de produção e suíte de testes antes de qualquer deploy.
