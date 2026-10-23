-- ============================================================
-- CONFIGURACIÓN INSTITUCIONAL + STORAGE
-- Ejecutar una vez en el SQL Editor de Supabase.
-- Es idempotente: se puede ejecutar varias veces sin problema.
--
-- Crea:
--   1. public.configuracion_institucion con RLS
--   2. Bucket público "institucion" para logo/favicon/banner
--   3. Políticas RLS para el bucket
--   4. Políticas equivalentes para tareas y biblioteca
--   5. Tabla SMTP existente (sin cambios de comportamiento)
-- ============================================================

-- 1) TABLA DE CONFIGURACIÓN INSTITUCIONAL
create table if not exists public.configuracion_institucion (
  id text primary key default 'institucion-config',
  nombre text default 'I.E. Teniente Miguel Cortés del Castillo',
  nombre_corto text default 'Miguel Cortés',
  siglas text default 'IEMC',
  logo_url text default '/img/cortes6.png',
  favicon_url text default '/img/cortes6.png',
  banner_login_url text default '/img/cortes1.png',
  banner_login_posicion text default 'split',
  lema text default 'Portal de Gestión Académica',
  actualizado_en timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.configuracion_institucion enable row level security;

-- Lectura pública: el login necesita mostrar logo y banner sin sesión.
drop policy if exists "institucion_config_select_public" on public.configuracion_institucion;
create policy "institucion_config_select_public"
on public.configuracion_institucion
for select
to anon, authenticated
using (true);

-- Escritura desde el panel admin. La app usa la anon key (login propio,
-- no Supabase Auth); por eso se permite a anon, pero solo la fila fija.
-- Si migras el login a Supabase Auth, cambia "to anon, authenticated" por "to authenticated".
drop policy if exists "institucion_config_insert_panel" on public.configuracion_institucion;
create policy "institucion_config_insert_panel"
on public.configuracion_institucion
for insert
to anon, authenticated
with check (id = 'institucion-config');

drop policy if exists "institucion_config_update_panel" on public.configuracion_institucion;
create policy "institucion_config_update_panel"
on public.configuracion_institucion
for update
to anon, authenticated
using (id = 'institucion-config')
with check (id = 'institucion-config');

insert into public.configuracion_institucion (id, nombre, nombre_corto, siglas, logo_url, favicon_url, banner_login_url, banner_login_posicion, lema)
values ('institucion-config', 'I.E. Teniente Miguel Cortés del Castillo', 'Miguel Cortés', 'IEMC', '/img/cortes6.png', '/img/cortes6.png', '/img/cortes1.png', 'split', 'Portal de Gestión Académica')
on conflict (id) do nothing;

-- 2) BUCKET PÚBLICO PARA LAS IMÁGENES INSTITUCIONALES
-- Inserto mínimo: funciona en cualquier versión de Supabase.
insert into storage.buckets (id, name, public)
values ('institucion', 'institucion', true)
on conflict (id) do update set public = true;

-- Límites opcionales. Si tu versión no los soporta, no rompen el script.
do $$
begin
  update storage.buckets
     set file_size_limit = 4194304,
         allowed_mime_types = array[
           'image/png','image/jpeg','image/webp','image/gif',
           'image/x-icon','image/vnd.microsoft.icon'
         ]
   where id = 'institucion';
exception when others then
  raise notice 'No se pudieron aplicar limites al bucket institucion: %', sqlerrm;
end $$;

-- 3) POLÍTICAS RLS DEL BUCKET "institucion"
-- Elimina la política antigua que abría todo el storage (si existe).
drop policy if exists "Permitir todo en storage.objects" on storage.objects;

drop policy if exists "institucion_storage_select" on storage.objects;
create policy "institucion_storage_select"
on storage.objects
for select
to anon, authenticated
using (bucket_id = 'institucion');

-- Solo imágenes, máximo 4 MB. No se permite sobrescribir ni borrar.
drop policy if exists "institucion_storage_insert" on storage.objects;
create policy "institucion_storage_insert"
on storage.objects
for insert
to anon, authenticated
with check (
  bucket_id = 'institucion'
  and lower(name) ~ '\.(png|jpe?g|webp|gif|ico)$'
);

-- 4) CONSERVAR LOS BUCKETS DE TAREAS Y BIBLIOTECA
-- La app solo necesita leer y subir; no se permiten borrados desde el cliente.
insert into storage.buckets (id, name, public)
values ('tareas', 'tareas', true), ('biblioteca', 'biblioteca', true)
on conflict (id) do nothing;

drop policy if exists "tareas_biblioteca_storage_select" on storage.objects;
create policy "tareas_biblioteca_storage_select"
on storage.objects
for select
to anon, authenticated
using (bucket_id in ('tareas','biblioteca'));

drop policy if exists "tareas_biblioteca_storage_insert" on storage.objects;
create policy "tareas_biblioteca_storage_insert"
on storage.objects
for insert
to anon, authenticated
with check (bucket_id in ('tareas','biblioteca'));

-- 5) TABLA SMTP (mantiene el comportamiento actual del panel)
create table if not exists public.configuracion_smtp (
  id text primary key default 'smtp-config',
  activo boolean default false,
  servidor text default 'smtp.gmail.com',
  seguridad text default 'TLS',
  puerto integer default 587,
  usuario text default '',
  contrasena text default '',
  correo_remitente text default '',
  nombre_remitente text default '',
  actualizado_en timestamp with time zone default timezone('utc'::text, now()) not null
);

-- La configuración SMTP contiene credenciales. Para producción conviene
-- moverla a un endpoint server-side; por ahora se mantiene como estaba.
alter table public.configuracion_smtp disable row level security;

insert into public.configuracion_smtp (id, activo, servidor, seguridad, puerto, usuario, contrasena, correo_remitente, nombre_remitente)
values ('smtp-config', false, 'smtp.gmail.com', 'TLS', 587, '', '', '', '')
on conflict (id) do nothing;

-- 6) RECARGAR EL CACHÉ DE POSTGREST
notify pgrst, 'reload schema';

-- 7) VERIFICACIÓN (debe devolver 1 fila)
select id, name, public, file_size_limit
from storage.buckets
where id = 'institucion';
