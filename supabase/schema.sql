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
  -- descripción libre y opcional del asunto: se muestra a quien diligencia
  -- el formulario (si se llenó) y se incluye en el reporte final por correo
  description text,
  status text not null default 'open' check (status in ('open', 'closed')),
  base_country text not null default 'CO',
  -- modo de cada campo opcional: 'hidden' | 'optional' | 'required'
  fields_config jsonb not null default '{"phone":"optional","age":"hidden","notes":"optional"}',
  -- modo del asunto: semana genérica sin fecha real, o una fecha calendario concreta
  mode text not null default 'weekly' check (mode in ('weekly', 'specific_date')),
  specific_date date,
  -- duración de cada bloque de reunión, en horas continuas (1 = comportamiento anterior)
  duration_hours int not null default 1 check (duration_hours >= 1 and duration_hours <= 12),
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
  notes text,
  phone text,
  country text,
  age int,
  accepted_terms boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_responses_topic on responses(topic_id);

-- -------------------------------------------------
-- Tabla: invitees (invitados por asunto, para saber quién falta)
-- -------------------------------------------------
create table if not exists invitees (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references topics(id) on delete cascade,
  name text,
  email text not null,
  -- si es true, este invitado es indispensable: un horario que no le sirva
  -- se descarta (o se marca con advertencia) al calcular/cerrar el asunto
  is_required boolean not null default false,
  created_at timestamptz not null default now(),
  unique (topic_id, email)
);

create index if not exists idx_invitees_topic on invitees(topic_id);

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
alter table invitees enable row level security;

-- topics: el público puede ver solo asuntos abiertos (para el formulario)
drop policy if exists "public puede leer asuntos abiertos" on topics;
create policy "public puede leer asuntos abiertos"
  on topics for select
  to anon
  using (status = 'open');

-- topics: el admin autenticado puede leer todos (abiertos y cerrados)
drop policy if exists "admin puede leer todos los asuntos" on topics;
create policy "admin puede leer todos los asuntos"
  on topics for select
  to authenticated
  using (true);

-- topics: solo el admin autenticado puede crear/editar/cerrar/borrar
drop policy if exists "admin puede crear asuntos" on topics;
create policy "admin puede crear asuntos"
  on topics for insert
  to authenticated
  with check (true);

drop policy if exists "admin puede actualizar asuntos" on topics;
create policy "admin puede actualizar asuntos"
  on topics for update
  to authenticated
  using (true);

drop policy if exists "admin puede borrar asuntos" on topics;
create policy "admin puede borrar asuntos"
  on topics for delete
  to authenticated
  using (true);

-- responses: cualquiera puede insertar su disponibilidad (formulario público)
-- (esta política se elimina más abajo, en el bloque de anti-spam, y no se
-- vuelve a crear: el insert público ahora pasa por la Edge Function)
drop policy if exists "public puede enviar disponibilidad" on responses;

-- responses: solo el admin autenticado puede leer/borrar respuestas
drop policy if exists "admin puede leer respuestas" on responses;
create policy "admin puede leer respuestas"
  on responses for select
  to authenticated
  using (true);

drop policy if exists "admin puede borrar respuestas" on responses;
create policy "admin puede borrar respuestas"
  on responses for delete
  to authenticated
  using (true);

-- admin_settings: solo el admin autenticado puede leer/escribir
drop policy if exists "admin puede leer settings" on admin_settings;
create policy "admin puede leer settings"
  on admin_settings for select
  to authenticated
  using (true);

drop policy if exists "admin puede escribir settings" on admin_settings;
create policy "admin puede escribir settings"
  on admin_settings for insert
  to authenticated
  with check (true);

drop policy if exists "admin puede actualizar settings" on admin_settings;
create policy "admin puede actualizar settings"
  on admin_settings for update
  to authenticated
  using (true);

-- invitees: solo el admin autenticado puede leer/crear/borrar/actualizar
drop policy if exists "admin puede leer invitados" on invitees;
create policy "admin puede leer invitados"
  on invitees for select
  to authenticated
  using (true);

drop policy if exists "admin puede crear invitados" on invitees;
create policy "admin puede crear invitados"
  on invitees for insert
  to authenticated
  with check (true);

drop policy if exists "admin puede borrar invitados" on invitees;
create policy "admin puede borrar invitados"
  on invitees for delete
  to authenticated
  using (true);

drop policy if exists "admin puede actualizar invitados" on invitees;
create policy "admin puede actualizar invitados"
  on invitees for update
  to authenticated
  using (true);

-- Fila inicial de configuración (cambia el correo tras crear tu usuario admin)
insert into admin_settings (id, notify_email)
values (1, 'tu-correo@ejemplo.com')
on conflict (id) do nothing;

-- =========================================================
-- MIGRACIÓN — corre esto si tu base de datos YA existía antes
-- de agregar las columnas nuevas (no hace daño correrlo aunque
-- la tabla sea nueva).
-- =========================================================
alter table responses add column if not exists notes text;
alter table responses add column if not exists phone text;
alter table responses add column if not exists country text;
alter table responses add column if not exists age int;
alter table responses add column if not exists accepted_terms boolean not null default false;
alter table topics add column if not exists base_country text not null default 'CO';
alter table topics add column if not exists fields_config jsonb not null default '{"phone":"optional","age":"hidden","notes":"optional"}';

-- Columnas de la actualización anterior (duración, fecha específica, obligatorios):
alter table topics add column if not exists mode text not null default 'weekly';
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'topics_mode_check'
  ) then
    alter table topics add constraint topics_mode_check check (mode in ('weekly', 'specific_date'));
  end if;
end $$;
alter table topics add column if not exists specific_date date;
alter table topics add column if not exists duration_hours int not null default 1;
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'topics_duration_hours_check'
  ) then
    alter table topics add constraint topics_duration_hours_check check (duration_hours >= 1 and duration_hours <= 12);
  end if;
end $$;
alter table invitees add column if not exists is_required boolean not null default false;

-- Columna nueva de esta actualización: descripción del asunto
alter table topics add column if not exists description text;

-- Habilitar Realtime en la tabla responses (para que el panel
-- admin se actualice solo cuando llega una respuesta nueva).
-- Equivalente a: Database > Replication > activar "responses".
-- (el bloque DO evita error si ya estaba habilitado)
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'responses'
  ) then
    alter publication supabase_realtime add table responses;
  end if;
end $$;

-- Permisos para la nueva tabla de invitados
grant select, insert, update, delete on table invitees to authenticated;

-- =========================================================
-- ANTI-SPAM: a partir de ahora, el formulario público ya NO
-- inserta directo en "responses". Envía los datos (+ el token
-- de verificación humana) a la Edge Function "submit-response",
-- que valida el captcha con Cloudflare y luego inserta usando
-- permisos de servidor. Por eso quitamos el permiso de insertar
-- directo del rol "anon": así nadie puede saltarse el captcha
-- llamando la API de Supabase directamente.
-- =========================================================
drop policy if exists "public puede enviar disponibilidad" on responses;
revoke insert on table responses from anon;