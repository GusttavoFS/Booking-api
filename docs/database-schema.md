# Modelagem do Banco de Dados

O banco relacional (PostgreSQL) é estruturado em quatro entidades principais:

## Entidades

### `users`

Armazena tanto os prestadores de serviço (`PROVIDER`) quanto os clientes (`CLIENT`).

* `id` (UUID, PK)
* `name` (String)
* `email` (String, Unique)
* `phone` (String)
* `password_hash` (String)
* `role` (Enum: `PROVIDER`, `CLIENT`)
* `created_at` (Timestamp)

### `services`

Catálogo de serviços oferecidos por um prestador.

* `id` (UUID, PK)
* `provider_id` (UUID, FK -> `users.id`)
* `name` (String) — Ex: "Corte de Cabelo"
* `duration_minutes` (Int) — Ex: 30
* `price_in_cents` (Int) — Armazenado em centavos para evitar erros de ponto flutuante (Ex: 4000 = R$ 40,00)

### `availabilities`

Grade de horários semanais em que o prestador atende.

* `id` (UUID, PK)
* `provider_id` (UUID, FK -> `users.id`)
* `day_of_week` (Int) — 0 (Domingo) a 6 (Sábado)
* `start_time` (String) — Ex: "09:00"
* `end_time` (String) — Ex: "18:00"

### `appointments`

Registro das reservas efetuadas.

* `id` (UUID, PK)
* `client_id` (UUID, FK -> `users.id`)
* `provider_id` (UUID, FK -> `users.id`)
* `service_id` (UUID, FK -> `services.id`)
* `start_at` (Timestamp)
* `end_at` (Timestamp)
* `status` (Enum: `CONFIRMED`, `CANCELED`, `COMPLETED`)
* `created_at` (Timestamp)
