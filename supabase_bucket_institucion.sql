-- ============================================================
-- CREAR SOLO EL BUCKET "institucion" + POLÍTICAS RLS
-- Versión mínima. Ejecutar en el SQL Editor de Supabase.
-- ============================================================

-- 1) Bucket público
insert into storage.buckets (id, name, public)
values ('institucion', 'institucion', true)
on conflict (id) do update set public = true;

-- 2) Lectura pública de las imágenes
drop policy if exists "institucion_storage_select" on storage.objects;
create policy "institucion_storage_select"
on storage.objects
for select
to anon, authenticated
using (bucket_id = 'institucion');

-- 3) Subida desde el panel: solo imágenes, sin borrar ni sobrescribir
drop policy if exists "institucion_storage_insert" on storage.objects;
create policy "institucion_storage_insert"
on storage.objects
for insert
to anon, authenticated
with check (
  bucket_id = 'institucion'
  and lower(name) ~ '\.(png|jpe?g|webp|gif|ico)$'
);

-- 4) Verificación: debe devolver 1 fila
select id, name, public
from storage.buckets
where id = 'institucion';
