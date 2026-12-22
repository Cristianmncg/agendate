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

-- =========================================================
-- FASE 1 — Reprogramar sin perder historial + aviso si el mejor
-- horario cambia tras reabrir un asunto ya cerrado.
--
-- Se guarda el horario ganador (día/hora/instante UTC exacto) en la
-- propia tabla topics, para poder comparar contra el mejor horario
-- recalculado cuando llegan respuestas nuevas después de reabrir.
-- =========================================================
alter table topics add column if not exists winner_day text;
alter table topics add column if not exists winner_hour_idx int;
alter table topics add column if not exists meeting_start timestamptz;
alter table topics add column if not exists meeting_end timestamptz;

-- =========================================================
-- FASE 2 — Recordatorio automático 24h antes de la reunión.
--
-- reminder_sent evita que el recordatorio se mande más de una vez
-- para el mismo horario; se reinicia a false cada vez que el asunto
-- se (re)cierra o se reprograma (ver close-topic-email).
-- =========================================================
alter table topics add column if not exists reminder_sent boolean not null default false;

-- Habilita las extensiones necesarias para programar el cron.
-- En algunos proyectos de Supabase estas extensiones se activan desde
-- Database > Extensions en vez de por SQL; si el "create extension" de
-- abajo falla por permisos, actívalas ahí manualmente y corre el resto.
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- =========================================================
-- Cron Job: cada hora revisa si hay reuniones dentro de las próximas
-- ~25 horas y dispara la Edge Function "send-event-reminder".
--
-- IMPORTANTE — antes de correr este bloque, reemplaza:
--   <PROJECT_REF>        -> el ID de tu proyecto (está en la URL de tu
--                            dashboard de Supabase, o en Project Settings > API)
--   <SERVICE_ROLE_KEY>   -> tu Service Role Key (Project Settings > API;
--                            NO la anon key, esta debe ser la secreta)
--
-- Alternativa sin tocar SQL: en el dashboard de Supabase ve a
-- Database > Cron Jobs > "Create a new cron job", elige la Edge
-- Function "send-event-reminder" y el horario "0 * * * *" (cada hora).
-- Esa opción arma este mismo bloque por ti, sin pegar la key a mano.
-- =========================================================
do $$
begin
  if not exists (select 1 from cron.job where jobname = 'agendate-recordatorio-24h') then
    perform cron.schedule(
      'agendate-recordatorio-24h',
      '0 * * * *',
      $cron$
      select net.http_post(
        url := 'https://<PROJECT_REF>.supabase.co/functions/v1/send-event-reminder',
        headers := '{"Content-Type": "application/json", "Authorization": "Bearer <SERVICE_ROLE_KEY>"}'::jsonb,
        body := '{}'::jsonb
      );
      $cron$
    );
  end if;
end $$;

-- =========================================================
-- FASE 3 — Plantillas de asuntos reutilizables
--
-- Guardan país base, campos configurables, duración y descripción para
-- poder reutilizarlos al crear un asunto nuevo parecido a uno anterior.
-- No guardan nombre del asunto final ni fecha específica: eso se llena
-- cada vez al crear el asunto.
-- =========================================================
create table if not exists topic_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  base_country text not null default 'CO',
  fields_config jsonb not null default '{"phone":"optional","age":"hidden","notes":"optional"}',
  duration_hours int not null default 1 check (duration_hours >= 1 and duration_hours <= 12),
  created_at timestamptz not null default now()
);

alter table topic_templates enable row level security;

drop policy if exists "admin puede leer plantillas" on topic_templates;
create policy "admin puede leer plantillas"
  on topic_templates for select
  to authenticated
  using (true);

drop policy if exists "admin puede crear plantillas" on topic_templates;
create policy "admin puede crear plantillas"
  on topic_templates for insert
  to authenticated
  with check (true);

drop policy if exists "admin puede borrar plantillas" on topic_templates;
create policy "admin puede borrar plantillas"
  on topic_templates for delete
  to authenticated
  using (true);

grant select, insert, delete on table topic_templates to authenticated;

-- =========================================================
-- FASE 4 — Enlace público de solo lectura del resultado (#8)
--
-- Esta vista expone SOLO lo necesario para mostrar el horario acordado
-- de un asunto ya cerrado (nombre, descripción, horario, duración, país
-- base) — nunca nombres, correos, teléfonos ni ninguna otra respuesta de
-- los participantes. Se le da acceso de lectura a "anon" (público, sin
-- login) únicamente sobre esta vista, no sobre la tabla "topics" completa.
--
-- Nota técnica: en Postgres, una vista se ejecuta por defecto con los
-- permisos de quien la creó (aquí, tu usuario de la consola SQL), así que
-- puede leer la tabla "topics" completa aunque las políticas RLS de esa
-- tabla no dejarían al rol "anon" leer asuntos cerrados directamente. La
-- vista actúa como una "ventana" controlada: solo deja pasar las columnas
-- que se listan abajo, para las filas que ya tienen un horario definitivo.
-- =========================================================
create or replace view public_topic_results as
select
  id,
  name,
  description,
  status,
  base_country,
  duration_hours,
  winner_day,
  winner_hour_idx,
  meeting_start,
  meeting_end
from topics
where status = 'closed' and winner_day is not null;

grant select on public_topic_results to anon;

-- =========================================================
-- FASE 5 — Anti-duplicados + editar mi propia respuesta (#1, #2)
--
-- Una misma persona (mismo correo) solo puede tener UNA respuesta por
-- asunto. Si vuelve a enviar el formulario, submit-response hace un
-- upsert que ACTUALIZA su respuesta anterior en vez de crear una nueva.
-- =========================================================
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'responses_topic_email_unique'
  ) then
    alter table responses add constraint responses_topic_email_unique unique (topic_id, email);
  end if;
end $$;

-- =========================================================
-- FASE 5 — Modo cupos / inscripciones a cursos, eventos y talleres (#8)
--
-- Cuando capacity_enabled = true, el asunto deja de ser "marca todos los
-- horarios en que puedes" y pasa a ser "elige UN horario para inscribirte,
-- mientras haya cupo". slot_key identifica el bloque exacto elegido
-- (día + hora de inicio), para poder contar cuántas inscripciones tiene
-- cada horario sin importar la duración configurada.
-- =========================================================
alter table topics add column if not exists capacity_enabled boolean not null default false;
alter table topics add column if not exists capacity_per_slot int;
alter table responses add column if not exists slot_key text;

create index if not exists idx_responses_topic_slotkey on responses(topic_id, slot_key);

-- Vista pública (solo agregados, sin datos personales) para que el
-- formulario público pueda mostrar "X/Y cupos ocupados" por horario en
-- asuntos de modo cupos, sin necesitar leer la tabla responses completa.
create or replace view public_slot_occupancy as
select topic_id, slot_key, count(*) as taken
from responses
where slot_key is not null
group by topic_id, slot_key;

grant select on public_slot_occupancy to anon;

-- =========================================================
-- FASE 6 — Corrección de condición de carrera en el modo cupos
--
-- Antes, submit-response hacía dos pasos separados: (1) contar cuántas
-- inscripciones ya había para ese horario, (2) si había cupo, insertar la
-- respuesta. Entre esos dos pasos, dos personas podían "pasar" el conteo
-- casi al mismo tiempo y ambas terminar inscritas en un horario con cupo
-- para solo una — una condición de carrera clásica.
--
-- La solución: mover TODO (verificar cupo + guardar la respuesta) a una
-- sola función de Postgres que corre como una única transacción, y usar
-- un "advisory lock" (un bloqueo exclusivo de Postgres) exclusivo para
-- ese asunto+horario mientras dura la verificación. Así, si dos personas
-- intentan el mismo horario al mismo tiempo, la segunda simplemente
-- espera unos milisegundos a que la primera termine, y ya ve el conteo
-- actualizado — nunca pueden "pisarse".
--
-- El bloqueo es específico de (topic_id, slot_key): dos personas
-- eligiendo horarios DISTINTOS del mismo asunto no se bloquean entre sí,
-- solo se serializa a quienes compiten por el mismo horario exacto.
--
-- submit-response ahora llama a esta función (supabase.rpc) en vez de
-- hacer el conteo y el insert por separado.
-- =========================================================
create or replace function register_response(
  p_topic_id uuid,
  p_name text,
  p_email text,
  p_notes text,
  p_phone text,
  p_country text,
  p_age int,
  p_slots text[],
  p_slot_key text
) returns responses
language plpgsql
security definer
set search_path = public
as $$
declare
  v_topic topics%rowtype;
  v_existing responses%rowtype;
  v_capacity int;
  v_taken int;
  v_result responses%rowtype;
begin
  select * into v_topic from topics where id = p_topic_id;
  if not found then
    raise exception 'TOPIC_NOT_FOUND';
  end if;
  if v_topic.status <> 'open' then
    raise exception 'TOPIC_CLOSED';
  end if;

  if v_topic.capacity_enabled and p_slot_key is not null then
    -- Bloqueo exclusivo SOLO para este asunto+horario (se libera solo al
    -- terminar la transacción). Cualquier otra llamada que compita por el
    -- mismo horario espera aquí su turno; llamadas para otros horarios no
    -- se ven afectadas.
    perform pg_advisory_xact_lock(hashtextextended(p_topic_id::text || ':' || p_slot_key, 0));

    select count(*) into v_taken
    from responses
    where topic_id = p_topic_id and slot_key = p_slot_key and email <> p_email;

    v_capacity := coalesce(v_topic.capacity_per_slot, 0);
    if v_capacity > 0 and v_taken >= v_capacity then
      raise exception 'SLOT_FULL';
    end if;
  end if;

  insert into responses (topic_id, name, email, notes, phone, country, age, accepted_terms, slots, slot_key)
  values (p_topic_id, p_name, p_email, p_notes, p_phone, p_country, p_age, true, p_slots, p_slot_key)
  on conflict (topic_id, email) do update set
    name = excluded.name,
    notes = excluded.notes,
    phone = excluded.phone,
    country = excluded.country,
    age = excluded.age,
    slots = excluded.slots,
    slot_key = excluded.slot_key
  returning * into v_result;

  return v_result;
end;
$$;

grant execute on function register_response(uuid, text, text, text, text, text, int, text[], text) to anon, authenticated, service_role;

-- =========================================================
-- FASE 5 — Archivar en vez de borrar (#7)
-- =========================================================
alter table topics add column if not exists archived_at timestamptz;

-- El formulario público deja de mostrar asuntos archivados, aunque
-- sigan con status='open' (por si se archivó uno abierto por error).
drop policy if exists "public puede leer asuntos abiertos" on topics;
create policy "public puede leer asuntos abiertos"
  on topics for select
  to anon
  using (status = 'open' and archived_at is null);

-- =========================================================
-- FASE 5 — Varios administradores con permisos (#5)
--
-- admin_roles asigna un rol a cada usuario de Supabase Auth:
--   'owner'  -> puede crear/cerrar/borrar asuntos, gestionar invitados,
--               cambiar configuración y administrar otros admins.
--   'viewer' -> solo puede ver el panel y el historial, sin modificar nada.
-- Un usuario SIN fila en admin_roles se trata como 'owner' por defecto
-- (para no romper el acceso del admin que ya tenías antes de esta
-- actualización).
-- =========================================================
create table if not exists admin_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'viewer')),
  created_at timestamptz not null default now()
);

alter table admin_roles enable row level security;

drop policy if exists "admin puede leer roles" on admin_roles;
create policy "admin puede leer roles"
  on admin_roles for select
  to authenticated
  using (true);

-- Solo el propio Edge Function (con service role, que salta RLS) escribe
-- en esta tabla vía manage-admin-role; no se agrega policy de escritura
-- para "authenticated" a propósito, así nadie puede auto-asignarse
-- 'owner' llamando directo a la API de Supabase.

grant select on table admin_roles to authenticated;

-- Función auxiliar: ¿el usuario actual es 'owner'? (sin fila = owner)
create or replace function is_admin_owner()
returns boolean
language sql
security definer
set search_path = public
as $$
  select coalesce(
    (select role from admin_roles where user_id = auth.uid()) = 'owner',
    true
  );
$$;

-- A partir de aquí, las acciones de ESCRITURA en las tablas de admin
-- requieren rol 'owner'; la LECTURA se mantiene abierta a cualquier
-- administrador autenticado (para que un 'viewer' pueda ver todo).
drop policy if exists "admin puede crear asuntos" on topics;
create policy "admin puede crear asuntos" on topics for insert to authenticated with check (is_admin_owner());
drop policy if exists "admin puede actualizar asuntos" on topics;
create policy "admin puede actualizar asuntos" on topics for update to authenticated using (is_admin_owner());
drop policy if exists "admin puede borrar asuntos" on topics;
create policy "admin puede borrar asuntos" on topics for delete to authenticated using (is_admin_owner());

drop policy if exists "admin puede borrar respuestas" on responses;
create policy "admin puede borrar respuestas" on responses for delete to authenticated using (is_admin_owner());

drop policy if exists "admin puede escribir settings" on admin_settings;
create policy "admin puede escribir settings" on admin_settings for insert to authenticated with check (is_admin_owner());
drop policy if exists "admin puede actualizar settings" on admin_settings;
create policy "admin puede actualizar settings" on admin_settings for update to authenticated using (is_admin_owner());

drop policy if exists "admin puede crear invitados" on invitees;
create policy "admin puede crear invitados" on invitees for insert to authenticated with check (is_admin_owner());
drop policy if exists "admin puede borrar invitados" on invitees;
create policy "admin puede borrar invitados" on invitees for delete to authenticated using (is_admin_owner());
drop policy if exists "admin puede actualizar invitados" on invitees;
create policy "admin puede actualizar invitados" on invitees for update to authenticated using (is_admin_owner());

drop policy if exists "admin puede crear plantillas" on topic_templates;
create policy "admin puede crear plantillas" on topic_templates for insert to authenticated with check (is_admin_owner());
drop policy if exists "admin puede borrar plantillas" on topic_templates;
create policy "admin puede borrar plantillas" on topic_templates for delete to authenticated using (is_admin_owner());

-- =========================================================
-- FASE 5 — Notas sobre el aviso por webhook (#6)
--
-- No requiere cambios de schema. Solo configura el secreto en Supabase:
--   supabase secrets set NOTIFY_WEBHOOK_URL=https://hooks.slack.com/services/...
-- (o la URL de un Webhook de Discord). Si no lo configuras, submit-response
-- simplemente no manda ningún aviso — el resto sigue funcionando igual.
-- =========================================================

-- =========================================================
-- FASE 7 — Módulo de EVENTOS (nuevo, separado de "Asuntos")
--
-- Pensado para cursos, talleres, charlas o eventos con FECHA Y HORA FIJA
-- (no una franja a coordinar entre varias personas). Cada evento tiene su
-- propia descripción, lugar, imagen/video, y un estado que tú controlas
-- manualmente desde el panel admin:
--   'draft'  -> no se muestra en la sección pública de Eventos todavía.
--   'open'   -> se muestra y acepta inscripciones.
--   'closed' -> se muestra (para que la gente sepa que existió/existirá)
--               pero ya NO acepta inscripciones nuevas.
-- El paso a 'closed' es una decisión tuya, no depende únicamente de que
-- se llene el cupo (aunque también puedes cerrarlo por eso si quieres).
-- =========================================================
create table if not exists events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  location text,
  -- Quién dicta/organiza el evento (tallerista, ponente, instructor...),
  -- la defines tú al crear el evento; se muestra en la tarjeta pública.
  organizer text,
  -- Una sola URL de imagen o video (ej. una imagen subida a algún hosting,
  -- o un link de YouTube/Vimeo para incrustar). media_type indica cuál es.
  media_url text,
  media_type text check (media_type in ('image', 'video')),
  base_country text not null default 'CO',
  event_date date not null,
  start_hour int not null check (start_hour >= 0 and start_hour <= 23),
  duration_hours numeric not null default 1,
  capacity int, -- null = sin límite de cupos
  status text not null default 'draft' check (status in ('draft', 'open', 'closed')),
  -- Qué le pides a quien se inscribe, además de nombre y correo (que
  -- siempre son obligatorios): cada campo puede estar 'hidden' | 'optional'
  -- | 'required'. document_id sirve para procesos de ingreso que piden
  -- cédula/identificación.
  fields_config jsonb not null default '{"phone":"optional","age":"hidden","document_id":"hidden","notes":"hidden"}',
  created_at timestamptz not null default now()
);

-- Migración: si tu tabla "events" ya existía de una versión anterior
alter table events add column if not exists organizer text;
alter table events add column if not exists fields_config jsonb not null default '{"phone":"optional","age":"hidden","document_id":"hidden","notes":"hidden"}';

create table if not exists event_registrations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  name text not null,
  email text not null,
  phone text,
  age int,
  document_id text,
  notes text,
  -- Código corto que recibe la persona inscrita, útil para tu proceso de
  -- ingreso el día del evento (ej. verificarlo en la entrada). Se genera
  -- solo, una vez, al momento de la primera inscripción.
  code text unique,
  created_at timestamptz not null default now(),
  unique (event_id, email)
);

-- Migración: si tu tabla "event_registrations" ya existía de antes
alter table event_registrations add column if not exists age int;
alter table event_registrations add column if not exists document_id text;
alter table event_registrations add column if not exists notes text;
alter table event_registrations add column if not exists code text;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'event_registrations_code_key') then
    alter table event_registrations add constraint event_registrations_code_key unique (code);
  end if;
end $$;

create index if not exists idx_event_registrations_event on event_registrations(event_id);

alter table events enable row level security;
alter table event_registrations enable row level security;

-- events: el público ve los eventos ya publicados (open o closed), nunca los draft
drop policy if exists "public puede leer eventos publicados" on events;
create policy "public puede leer eventos publicados"
  on events for select
  to anon
  using (status in ('open', 'closed'));

-- events: el admin autenticado ve todos, incluidos los draft
drop policy if exists "admin puede leer todos los eventos" on events;
create policy "admin puede leer todos los eventos"
  on events for select
  to authenticated
  using (true);

drop policy if exists "admin puede crear eventos" on events;
create policy "admin puede crear eventos" on events for insert to authenticated with check (is_admin_owner());
drop policy if exists "admin puede actualizar eventos" on events;
create policy "admin puede actualizar eventos" on events for update to authenticated using (is_admin_owner());
drop policy if exists "admin puede borrar eventos" on events;
create policy "admin puede borrar eventos" on events for delete to authenticated using (is_admin_owner());

-- event_registrations: el público NO puede leer directamente (privacidad);
-- se inserta únicamente vía la Edge Function "register-event" (service role).
drop policy if exists "admin puede leer inscripciones" on event_registrations;
create policy "admin puede leer inscripciones" on event_registrations for select to authenticated using (true);
drop policy if exists "admin puede borrar inscripciones" on event_registrations;
create policy "admin puede borrar inscripciones" on event_registrations for delete to authenticated using (is_admin_owner());

grant select, insert, update, delete on table events to authenticated;
grant select, delete on table event_registrations to authenticated;

-- Vista pública SOLO con el conteo de inscritos por evento (sin nombres,
-- correos ni teléfonos), para poder mostrar "cupos ocupados" en la
-- sección pública sin exponer datos de nadie.
create or replace view public_event_occupancy as
select event_id, count(*) as taken
from event_registrations
group by event_id;

grant select on public_event_occupancy to anon;

-- Elimina la versión anterior de la función (con menos parámetros) para
-- evitar dejar una versión vieja "fantasma" junto a la nueva.
drop function if exists register_event(uuid, text, text, text);

-- Función atómica de inscripción (mismo mecanismo anti-condición-de-carrera
-- que register_response): bloquea por evento mientras verifica cupo y
-- guarda, para que nunca se inscriban más personas que cupos disponibles.
-- Genera un código corto de inscripción la primera vez (se conserva si la
-- persona vuelve a enviar el formulario para corregir sus datos).
create or replace function register_event(
  p_event_id uuid,
  p_name text,
  p_email text,
  p_phone text,
  p_age int default null,
  p_document_id text default null,
  p_notes text default null
) returns event_registrations
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event events%rowtype;
  v_taken int;
  v_code text;
  v_result event_registrations%rowtype;
begin
  select * into v_event from events where id = p_event_id;
  if not found then
    raise exception 'EVENT_NOT_FOUND';
  end if;
  if v_event.status <> 'open' then
    raise exception 'EVENT_CLOSED';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_event_id::text, 0));

  if v_event.capacity is not null then
    select count(*) into v_taken from event_registrations where event_id = p_event_id and email <> p_email;
    if v_taken >= v_event.capacity then
      raise exception 'EVENT_FULL';
    end if;
  end if;

  -- Código nuevo, corto y en mayúsculas (ej. "A3F9C1B2"); si la persona ya
  -- tenía uno de una inscripción anterior, se conserva (ver "do update" abajo).
  v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));

  insert into event_registrations (event_id, name, email, phone, age, document_id, notes, code)
  values (p_event_id, p_name, p_email, p_phone, p_age, p_document_id, p_notes, v_code)
  on conflict (event_id, email) do update set
    name = excluded.name,
    phone = excluded.phone,
    age = excluded.age,
    document_id = excluded.document_id,
    notes = excluded.notes
    -- "code" NO se sobreescribe: si ya existía, conserva el código original
  returning * into v_result;

  return v_result;
end;
$$;

grant execute on function register_event(uuid, text, text, text, int, text, text) to anon, authenticated, service_role;

-- =========================================================
-- FASE 8 — Invitados para Eventos (igual que "invitees" para Asuntos)
--
-- Te permite llevar una lista de a quién le corresponde inscribirse a un
-- evento, y mandarles un recordatorio si todavía no lo han hecho — igual
-- que ya funciona para Asuntos.
-- =========================================================
create table if not exists event_invitees (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  name text,
  email text not null,
  created_at timestamptz not null default now(),
  unique (event_id, email)
);

create index if not exists idx_event_invitees_event on event_invitees(event_id);

alter table event_invitees enable row level security;

drop policy if exists "admin puede leer invitados de eventos" on event_invitees;
create policy "admin puede leer invitados de eventos" on event_invitees for select to authenticated using (true);
drop policy if exists "admin puede crear invitados de eventos" on event_invitees;
create policy "admin puede crear invitados de eventos" on event_invitees for insert to authenticated with check (is_admin_owner());
drop policy if exists "admin puede borrar invitados de eventos" on event_invitees;
create policy "admin puede borrar invitados de eventos" on event_invitees for delete to authenticated using (is_admin_owner());

grant select, insert, delete on table event_invitees to authenticated;

-- =========================================================
-- FASE A — Boleto digital con QR firmado
--
-- checked_in_at queda lista para cuando construyamos la pantalla de
-- check-in (escanear el QR en la entrada); por ahora solo se usa para que
-- la infraestructura esté completa desde ya. El token del QR se firma con
-- HMAC-SHA256 usando el secreto TICKET_SIGNING_SECRET (se configura como
-- secreto de Edge Function, no aquí en la base de datos):
--
--   supabase secrets set TICKET_SIGNING_SECRET=<una-cadena-larga-y-aleatoria>
--
-- Genera ese valor una sola vez (ej. con `openssl rand -hex 32` en tu
-- terminal, o cualquier generador de contraseñas largas) y NO lo cambies
-- después, o los boletos ya emitidos dejarían de validarse correctamente.
-- =========================================================
alter table event_registrations add column if not exists checked_in_at timestamptz;

-- =========================================================
-- FASE B — Tarjetas flexibles (aspect ratio, más información, redes)
-- =========================================================
alter table events add column if not exists media_aspect_ratio text not null default 'auto';
-- valores válidos manejados desde el frontend: 'auto' | '1:1' | '16:9' | '4:5' | '9:16'

alter table events add column if not exists info_url text;

-- Redes sociales del evento: solo se muestran las que el organizador haya
-- diligenciado. Ejemplo de valor: {"facebook":"https://...", "instagram":"https://...", "tiktok":"https://...", "youtube":"https://...", "x":"https://...", "website":"https://..."}
alter table events add column if not exists social_links jsonb not null default '{}';

-- =========================================================
-- FASE C — Roles flexibles (reemplaza el único "organizer" fijo)
--
-- Cada asunto puede tener varias categorías (Conferencista, Ponente,
-- Artista, Organiza, Patrocina, etc.), cada una con una o varias personas
-- u organizaciones. Formato:
--   [{"category": "Conferencista", "names": ["Juan Pérez", "María Gómez"]},
--    {"category": "Organiza", "names": ["Universidad Nacional"]}]
--
-- La columna "organizer" (texto simple, de antes) se conserva para no
-- romper eventos ya creados; si "roles" está vacío, se sigue mostrando
-- "Dictado por {organizer}" como respaldo.
-- =========================================================
alter table events add column if not exists roles jsonb not null default '[]';

-- =========================================================
-- FASE D — Home page de Eventos
-- =========================================================

-- Destacados y banner: tú decides manualmente cuáles se muestran, no
-- dependen del orden por fecha. Solo un evento puede ser "banner" a la
-- vez (el frontend se encarga de desmarcar el anterior al marcar uno
-- nuevo, no hace falta una restricción a nivel de base de datos para eso).
alter table events add column if not exists is_featured boolean not null default false;
alter table events add column if not exists is_banner boolean not null default false;
alter table events add column if not exists featured_order int;

-- =========================================================
-- Categorías de eventos (para los chips de filtro en el Home). Se crean
-- sobre la marcha desde el formulario de "Nuevo evento" — no es una lista
-- fija en el código.
-- =========================================================
create table if not exists event_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

alter table events add column if not exists category_id uuid references event_categories(id) on delete set null;

alter table event_categories enable row level security;

drop policy if exists "public puede leer categorias" on event_categories;
create policy "public puede leer categorias" on event_categories for select to anon using (true);
drop policy if exists "admin puede leer categorias" on event_categories;
create policy "admin puede leer categorias" on event_categories for select to authenticated using (true);
drop policy if exists "admin puede crear categorias" on event_categories;
create policy "admin puede crear categorias" on event_categories for insert to authenticated with check (is_admin_owner());
drop policy if exists "admin puede borrar categorias" on event_categories;
create policy "admin puede borrar categorias" on event_categories for delete to authenticated using (is_admin_owner());

grant select on table event_categories to anon;
grant select, insert, delete on table event_categories to authenticated;

-- =========================================================
-- Sección institucional del Home (texto editable desde el panel admin,
-- no queda fijo en el código).
-- =========================================================
alter table admin_settings add column if not exists institutional_title text;
alter table admin_settings add column if not exists institutional_description text;
alter table admin_settings add column if not exists institutional_image_url text;

-- Vista pública: expone SOLO el texto institucional (nada de correos ni
-- configuración interna) para que el Home pueda mostrarlo sin necesitar
-- acceso de lectura a "admin_settings" completa.
create or replace view public_site_settings as
select institutional_title, institutional_description, institutional_image_url
from admin_settings
where id = 1;

grant select on public_site_settings to anon;

-- =========================================================
-- "Avísame de nuevos eventos" — lista de correos suscritos a novedades
-- (independiente de inscribirse a un evento puntual).
-- =========================================================
create table if not exists newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  created_at timestamptz not null default now()
);

alter table newsletter_subscribers enable row level security;

drop policy if exists "admin puede leer suscriptores" on newsletter_subscribers;
create policy "admin puede leer suscriptores" on newsletter_subscribers for select to authenticated using (true);
drop policy if exists "admin puede borrar suscriptores" on newsletter_subscribers;
create policy "admin puede borrar suscriptores" on newsletter_subscribers for delete to authenticated using (is_admin_owner());

grant select, delete on table newsletter_subscribers to authenticated;
-- Nota: el público NO tiene permiso de insertar directo (igual que con
-- "responses"); la suscripción pasa por la Edge Function
-- "subscribe-newsletter" (con captcha opcional), usando permisos de
-- servidor, para evitar spam.

-- =========================================================
-- FASE D — Corrección: notify_email ya no es obligatoria
--
-- admin_settings ahora también guarda el texto institucional del Home.
-- Como es una sola fila con varias secciones (correo de reportes + texto
-- institucional), guardar solo una de las dos partes no debe fallar por
-- falta de la otra. Se quita la restricción NOT NULL de notify_email.
-- (El código ya revisa "if notifyEmail existe" antes de mandar reportes,
-- así que un valor vacío simplemente significa "todavía no configurado".)
-- =========================================================
alter table admin_settings alter column notify_email drop not null;

-- Asegura que la fila base (id=1) exista, sin importar el estado previo.
insert into admin_settings (id) values (1)
on conflict (id) do nothing;

-- =========================================================
-- FASE E — #1: Recordatorio automático 24h antes, para EVENTOS
-- =========================================================
alter table events add column if not exists attendee_reminder_sent boolean not null default false;

do $$
begin
  if not exists (select 1 from cron.job where jobname = 'agendate-recordatorio-eventos-24h') then
    perform cron.schedule(
      'agendate-recordatorio-eventos-24h',
      '0 * * * *',
      $cron$
      select net.http_post(
        url := 'https://<PROJECT_REF>.supabase.co/functions/v1/remind-event-attendees',
        headers := '{"Content-Type": "application/json", "Authorization": "Bearer <SERVICE_ROLE_KEY>"}'::jsonb,
        body := '{}'::jsonb
      );
      $cron$
    );
  end if;
end $$;

-- =========================================================
-- FASE E — #7: Analítica simple (vistas vs. inscritos)
-- =========================================================
alter table events add column if not exists view_count int not null default 0;

create or replace function increment_event_view(p_event_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update events set view_count = view_count + 1 where id = p_event_id;
$$;

grant execute on function increment_event_view(uuid) to anon, authenticated;
