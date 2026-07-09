-- =========================================================
-- Agéndate — Esquema de base de datos (Supabase / Postgres)
-- Ejecuta este script completo en: Supabase > SQL Editor > New query
-- =========================================================

-- Extensión para generar UUIDs
create extension if not exists "pgcrypto";

-- -------------------------------------------------
-- Tabla: topics (asuntos)
-- -------------------------------------------------
create table if not exists topics (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz not null default now(),
  closed_at timestamptz
);

-- -------------------------------------------------
-- Tabla: responses (respuestas de disponibilidad)
-- -------------------------------------------------
create table if not exists responses (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references topics(id) on delete cascade,
  name text not null,
  email text not null,
  slots text[] not null default '{}',
  created_at timestamptz not null default now()
);

create index if not exists idx_responses_topic on responses(topic_id);

-- -------------------------------------------------
-- Tabla: admin_settings (a qué correo se envían los reportes)
-- -------------------------------------------------
create table if not exists admin_settings (
  id int primary key default 1,
  notify_email text not null,
  constraint single_row check (id = 1)
);

-- =========================================================
-- Row Level Security (RLS)
-- Regla general: cualquiera (anon) puede LEER asuntos abiertos
-- y CREAR respuestas. Solo un usuario autenticado (tú, el admin)
-- puede leer estadísticas completas, crear/cerrar asuntos y leer
-- la config de notificaciones.
-- =========================================================

alter table topics enable row level security;
alter table responses enable row level security;
alter table admin_settings enable row level security;

-- topics: el público puede ver solo asuntos abiertos (para el formulario)
create policy "public puede leer asuntos abiertos"
  on topics for select
  to anon
  using (status = 'open');

-- topics: el admin autenticado puede leer todos (abiertos y cerrados)
create policy "admin puede leer todos los asuntos"
  on topics for select
  to authenticated
  using (true);

-- topics: solo el admin autenticado puede crear/editar/cerrar/borrar
create policy "admin puede crear asuntos"
  on topics for insert
  to authenticated
  with check (true);

create policy "admin puede actualizar asuntos"
  on topics for update
  to authenticated
  using (true);

create policy "admin puede borrar asuntos"
  on topics for delete
  to authenticated
  using (true);

-- responses: cualquiera puede insertar su disponibilidad (formulario público)
create policy "public puede enviar disponibilidad"
  on responses for insert
  to anon
  with check (true);

-- responses: solo el admin autenticado puede leer/borrar respuestas
create policy "admin puede leer respuestas"
  on responses for select
  to authenticated
  using (true);

create policy "admin puede borrar respuestas"
  on responses for delete
  to authenticated
  using (true);

-- admin_settings: solo el admin autenticado puede leer/escribir
create policy "admin puede leer settings"
  on admin_settings for select
  to authenticated
  using (true);

create policy "admin puede escribir settings"
  on admin_settings for insert
  to authenticated
  with check (true);

create policy "admin puede actualizar settings"
  on admin_settings for update
  to authenticated
  using (true);

-- Fila inicial de configuración (cambia el correo tras crear tu usuario admin)
insert into admin_settings (id, notify_email)
values (1, 'tu-correo@ejemplo.com')
on conflict (id) do nothing;
