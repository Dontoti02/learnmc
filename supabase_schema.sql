-- ==========================================
-- SCRIPT DE MIGRACIÓN E INICIALIZACIÓN DE BD
-- Ejecuta este script en el editor SQL de Supabase
-- ==========================================

-- 1. Habilitar extensión UUID
create extension if not exists "uuid-ossp";

-- 2. Tabla de Docentes
create table if not exists public.docentes (
  id text primary key, -- DNI
  nombre text not null,
  email text unique not null,
  telefono text,
  departamento text not null,
  cursos text[] default '{}'::text[] not null,
  estado text default 'Activo' check (estado in ('Activo', 'Inactivo')),
  creado_en timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 3. Tabla de Estudiantes
create table if not exists public.estudiantes (
  id text primary key, -- DNI
  nombre text not null,
  email text unique not null,
  grado text not null,
  seccion text not null,
  estado text default 'Activo' check (estado in ('Activo', 'Inactivo', 'Graduado')),
  iniciales text,
  color text,
  creado_en timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 4. Tabla de Grados y Secciones
create table if not exists public.grados_secciones (
  id uuid default uuid_generate_v4() primary key,
  grado text not null,
  seccion text not null,
  docente_id text references public.docentes(id) on delete set null,
  alumnos_count integer default 0,
  turno text check (turno in ('Mañana', 'Tarde')),
  unique (grado, seccion)
);

-- 5. Tabla de Asistencia
create table if not exists public.asistencia (
  id uuid default uuid_generate_v4() primary key,
  estudiante_id text references public.estudiantes(id) on delete cascade not null,
  fecha date default current_date not null,
  estado text not null check (estado in ('P', 'T', 'F')), -- P: Presente, T: Tardanza, F: Falta
  notas text,
  creado_en timestamp with time zone default timezone('utc'::text, now()) not null,
  unique (estudiante_id, fecha)
);

-- 6. Tabla de Calificaciones
create table if not exists public.calificaciones (
  id uuid default uuid_generate_v4() primary key,
  estudiante_id text references public.estudiantes(id) on delete cascade not null,
  curso text not null,
  nota_1 numeric(4,2),
  nota_2 numeric(4,2),
  nota_3 numeric(4,2),
  promedio numeric(4,2),
  periodo text not null,
  creado_en timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 7. Tabla de Tareas
create table if not exists public.tareas (
  id uuid default uuid_generate_v4() primary key,
  titulo text not null,
  descripcion text,
  curso text not null,
  grado_seccion text not null,
  fecha_limite date not null,
  estado text default 'Activa' check (estado in ('Activa', 'Vencida', 'Borrador')),
  entregas integer default 0,
  total_estudiantes integer default 0,
  docente_id text references public.docentes(id) on delete set null,
  archivo_url text,
  creado_en timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 8. Tabla de Comunicados
create table if not exists public.comunicados (
  id uuid default uuid_generate_v4() primary key,
  titulo text not null,
  contenido text,
  categoria text not null check (categoria in ('Académico', 'Administrativo', 'Evento')),
  destinatarios text not null,
  prioridad text default 'Media' check (prioridad in ('Alta', 'Media', 'Baja')),
  vistas integer default 0,
  fecha date default current_date not null,
  creado_en timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 9. Tabla de Biblioteca (Recursos)
create table if not exists public.biblioteca (
  id uuid default uuid_generate_v4() primary key,
  titulo text not null,
  tipo text not null check (tipo in ('PDF', 'Video', 'Documento')),
  curso text not null,
  grado text not null,
  tamano text not null,
  descargas integer default 0,
  icono text not null,
  icono_color text not null,
  portada_url text,
  archivo_url text,
  creado_en timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 10. Tabla de Entregas (Submissions)
create table if not exists public.entregas (
  id uuid default uuid_generate_v4() primary key,
  tarea_id uuid references public.tareas(id) on delete cascade not null,
  estudiante_id text references public.estudiantes(id) on delete cascade not null,
  fecha_entrega timestamp with time zone default timezone('utc'::text, now()) not null,
  respuesta text not null,
  archivo_url text,
  estado text default 'Entregado' check (estado in ('Entregado', 'Calificado')),
  calificacion numeric(4,2),
  unique (tarea_id, estudiante_id)
);

-- Habilitar acceso de lectura libre a todas las tablas (para desarrollo y demostración sencilla)
-- O puedes deshabilitar RLS temporalmente para simplificar la demo:
alter table public.entregas disable row level security;
alter table public.docentes disable row level security;
alter table public.estudiantes disable row level security;
alter table public.grados_secciones disable row level security;
alter table public.asistencia disable row level security;
alter table public.calificaciones disable row level security;
alter table public.tareas disable row level security;
alter table public.comunicados disable row level security;
alter table public.biblioteca disable row level security;

-- ==========================================
-- SEMILLAS DE DATOS INICIALES (SEED DATA)
-- ==========================================

-- Limpiar datos existentes antes de insertar
truncate table public.entregas cascade;
truncate table public.asistencia cascade;
truncate table public.calificaciones cascade;
truncate table public.tareas cascade;
truncate table public.grados_secciones cascade;
truncate table public.estudiantes cascade;
truncate table public.docentes cascade;
truncate table public.comunicados cascade;
truncate table public.biblioteca cascade;

-- Insertar Docentes
insert into public.docentes (id, nombre, email, telefono, departamento, cursos, estado) values
('45892301', 'Elena Rodriguez Salas', 'e.rodriguez@iemc.edu.pe', '+51 987 654 321', 'Dpto. de Matemática', array['Álgebra II', 'Cálculo'], 'Activo'),
('12948573', 'Miguel Ramirez Vega', 'm.ramirez@iemc.edu.pe', '+51 912 345 678', 'Dpto. de Literatura', array['Lit. Universal'], 'Activo'),
('74839201', 'Carlos Mendoza Paz', 'c.mendoza@iemc.edu.pe', '+51 998 877 665', 'Dpto. de Ciencias', array['Biología', 'Química'], 'Activo'),
('38201947', 'Ana Paredes Torres', 'a.paredes@iemc.edu.pe', '+51 956 123 789', 'Dpto. de Historia', array['Historia del Perú', 'CCSS'], 'Activo');

-- Insertar Estudiantes
insert into public.estudiantes (id, nombre, email, grado, seccion, estado, iniciales, color) values
('74839201', 'Valeria Torres Mendez', 'v.torres@iemc.edu.pe', '4°', 'B', 'Activo', 'VT', 'bg-primary-fixed text-primary'),
('75920384', 'Mateo Rojas Silva', 'm.rojas@iemc.edu.pe', '5°', 'A', 'Activo', 'MR', 'bg-tertiary-fixed text-tertiary'),
('72384910', 'Camila Vargas Flores', 'c.vargas@iemc.edu.pe', '3°', 'C', 'Inactivo', 'CV', 'bg-surface-container-high text-on-surface-variant'),
('76102938', 'Diego Alvarado Castillo', 'd.alvarado@iemc.edu.pe', '2°', 'A', 'Activo', 'DA', 'bg-secondary-fixed text-secondary'),
('71928374', 'Sofia Herrera Quispe', 's.herrera@iemc.edu.pe', '1°', 'B', 'Activo', 'SH', 'bg-tertiary-fixed text-tertiary');

-- Insertar Grados y Secciones
insert into public.grados_secciones (grado, seccion, docente_id, alumnos_count, turno) values
('1°', 'A', '45892301', 32, 'Mañana'),
('1°', 'B', '38201947', 30, 'Mañana'),
('1°', 'C', '74839201', 28, 'Tarde'),
('2°', 'A', '12948573', 35, 'Mañana'),
('2°', 'B', '38201947', 33, 'Tarde'),
('3°', 'A', '38201947', 30, 'Mañana'),
('3°', 'B', '74839201', 31, 'Mañana'),
('3°', 'C', '38201947', 29, 'Tarde');

-- Insertar Asistencias
insert into public.asistencia (estudiante_id, fecha, estado) values
('74839201', current_date, 'P'),
('75920384', current_date, 'F'),
('72384910', current_date, 'P'),
('76102938', current_date, 'P'),
('71928374', current_date, 'P');

-- Insertar Tareas
insert into public.tareas (titulo, curso, grado_seccion, fecha_limite, estado, entregas, total_estudiantes) values
('Ensayo sobre la Independencia del Perú', 'Historia', '5° A, B', '2026-06-15', 'Activa', 28, 35),
('Problemas de Ecuaciones Cuadráticas', 'Matemática', '4° B', '2026-06-12', 'Activa', 30, 32),
('Experimento: Reacciones Químicas', 'Química', '3° A, B, C', '2026-05-10', 'Vencida', 29, 29);

-- Insertar Comunicados
insert into public.comunicados (titulo, categoria, destinatarios, prioridad, vistas, fecha) values
('Cronograma de Exámenes Finales 2026', 'Académico', 'Todos', 'Alta', 420, '2026-05-10'),
('Suspensión de Clases — 25 de Mayo', 'Administrativo', 'Docentes, Estudiantes', 'Alta', 380, '2026-05-08');

-- Insertar Biblioteca
insert into public.biblioteca (titulo, tipo, curso, grado, tamano, descargas, icono, icono_color) values
('Álgebra y Geometría — 5° Grado', 'PDF', 'Matemática', '5°', '4.2 MB', 142, 'picture_as_pdf', 'text-error'),
('Historia del Perú: Colonia e Independencia', 'PDF', 'Historia', '4°, 5°', '6.8 MB', 98, 'picture_as_pdf', 'text-error'),
('Introducción a la Química Orgánica', 'Video', 'Química', '4°, 5°', '85 MB', 76, 'video_file', 'text-tertiary');

-- Insertar Calificaciones (Estudiantes: Valeria, Mateo, Camila, Diego, Sofia)
-- Cursos: Matemática, Literatura, Ciencias, Historia
-- Valeria Torres: 18, 16, 17, 15
insert into public.calificaciones (estudiante_id, curso, nota_1, nota_2, nota_3, promedio, periodo) values
('74839201', 'Matemática', 18, 18, 18, 18.0, '1er Bimestre'),
('74839201', 'Literatura', 16, 16, 16, 16.0, '1er Bimestre'),
('74839201', 'Ciencias', 17, 17, 17, 17.0, '1er Bimestre'),
('74839201', 'Historia', 15, 15, 15, 15.0, '1er Bimestre');

-- Mateo Rojas: 14, 19, 15, 17
insert into public.calificaciones (estudiante_id, curso, nota_1, nota_2, nota_3, promedio, periodo) values
('75920384', 'Matemática', 14, 14, 14, 14.0, '1er Bimestre'),
('75920384', 'Literatura', 19, 19, 19, 19.0, '1er Bimestre'),
('75920384', 'Ciencias', 15, 15, 15, 15.0, '1er Bimestre'),
('75920384', 'Historia', 17, 17, 17, 17.0, '1er Bimestre');

-- Camila Vargas: 11, 13, 10, 12
insert into public.calificaciones (estudiante_id, curso, nota_1, nota_2, nota_3, promedio, periodo) values
('72384910', 'Matemática', 11, 11, 11, 11.0, '1er Bimestre'),
('72384910', 'Literatura', 13, 13, 13, 13.0, '1er Bimestre'),
('72384910', 'Ciencias', 10, 10, 10, 10.0, '1er Bimestre'),
('72384910', 'Historia', 12, 12, 12, 12.0, '1er Bimestre');

-- Diego Alvarado: 16, 15, 18, 14
insert into public.calificaciones (estudiante_id, curso, nota_1, nota_2, nota_3, promedio, periodo) values
('76102938', 'Matemática', 16, 16, 16, 16.0, '1er Bimestre'),
('76102938', 'Literatura', 15, 15, 15, 15.0, '1er Bimestre'),
('76102938', 'Ciencias', 18, 18, 18, 18.0, '1er Bimestre'),
('76102938', 'Historia', 14, 14, 14, 14.0, '1er Bimestre');

-- Sofia Herrera: 20, 18, 19, 20
insert into public.calificaciones (estudiante_id, curso, nota_1, nota_2, nota_3, promedio, periodo) values
('71928374', 'Matemática', 20, 20, 20, 20.0, '1er Bimestre'),
('71928374', 'Literatura', 18, 18, 18, 18.0, '1er Bimestre'),
('71928374', 'Ciencias', 19, 19, 19, 19.0, '1er Bimestre'),
('71928374', 'Historia', 20, 20, 20, 20.0, '1er Bimestre');

-- ==========================================
-- TABLA DE ADMINISTRADORES (Añadido)
-- ==========================================
create table if not exists public.administradores (
  id text primary key default 'admin-1', -- ID de administrador
  nombre text not null default 'Dr. Administrador',
  email text unique not null default 'admin@iemc.edu.pe',
  telefono text default '+51 987 654 321',
  rol text default 'Administrador',
  iniciales text default 'AD',
  color text default 'bg-primary-fixed text-primary',
  creado_en timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.administradores disable row level security;

insert into public.administradores (id, nombre, email, telefono, rol, iniciales, color)
values ('admin-1', 'Dr. Administrador', 'admin@iemc.edu.pe', '+51 987 654 321', 'Administrador', 'AD', 'bg-primary-fixed text-primary')
on conflict (id) do nothing;

-- ==========================================
-- MIGRACIÓN DE CONTRASEÑAS (EJECUTAR SI AÚN NO LO HICISTE)
-- ==========================================
-- Agrega la columna "contrasena" a cada tabla si aún no existe.
-- Es seguro ejecutar múltiples veces gracias a "IF NOT EXISTS".

alter table public.docentes    add column if not exists contrasena text default '123456';
alter table public.estudiantes add column if not exists contrasena text default '123456';
alter table public.administradores add column if not exists contrasena text default 'admin123';

-- Verificar que las columnas existen:
-- select column_name, table_name
--   from information_schema.columns
--  where table_schema = 'public'
--    and column_name = 'contrasena'
--  order by table_name;

-- ==========================================
-- POLÍTICAS DE STORAGE (Supabase Storage)
-- ==========================================
-- Ejecuta este bloque en el Editor SQL de Supabase si experimentas
-- "new row violates row-level security policy" al subir archivos.

-- Crear buckets si no existen
insert into storage.buckets (id, name, public) 
values 
  ('tareas', 'tareas', true),
  ('biblioteca', 'biblioteca', true) 
on conflict (id) do update set public = true;

-- Crear política de acceso total para storage.objects (Desarrollo/Demo)
drop policy if exists "Permitir todo en storage.objects" on storage.objects;
create policy "Permitir todo en storage.objects" 
on storage.objects 
for all 
using (true) 
with check (true);

-- ==========================================
-- TABLA DE CURSOS (Añadido)
-- ==========================================
create table if not exists public.cursos (
  id uuid default uuid_generate_v4() primary key,
  nombre text unique not null,
  descripcion text,
  estado text default 'Activo' check (estado in ('Activo', 'Inactivo')),
  creado_en timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.cursos disable row level security;

-- Insertar Cursos iniciales por defecto
insert into public.cursos (nombre, descripcion, estado) values
('Ingles', 'Curso de idioma extranjero Inglés', 'Activo'),
('Comunicación', 'Desarrollo de competencias comunicativas', 'Activo'),
('Matemáticas', 'Desarrollo de competencias de resolución de problemas', 'Activo'),
('Arte y cultura', 'Apreciación y creación artística', 'Activo'),
('Desarrollo personal y civica', 'Formación ciudadana y ética', 'Activo'),
('Educación para el trabajo', 'Preparación técnica e inserción laboral', 'Activo'),
('Ciencia y tecnología', 'Indagación y alfabetización científica', 'Activo'),
('Ciencias Sociales', 'Estudio de procesos históricos y sociales', 'Activo'),
('Religion', 'Educación religiosa', 'Activo')
on conflict (nombre) do nothing;

-- ==========================================
-- TABLA DE ASIGNACIONES DE CURSOS A DOCENTES
-- ==========================================
create table if not exists public.curso_asignaciones (
  id uuid default uuid_generate_v4() primary key,
  curso_id uuid references public.cursos(id) on delete set null,
  curso_nombre text not null,
  docente_id text references public.docentes(id) on delete cascade not null,
  grado text not null,
  seccion text not null,
  turno text default 'Mañana' check (turno in ('Mañana', 'Tarde')),
  creado_en timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.curso_asignaciones disable row level security;

-- Insertar asignaciones de cursos por defecto
insert into public.curso_asignaciones (curso_nombre, docente_id, grado, seccion, turno) values
('Matemáticas', '45892301', '4°', 'B', 'Mañana'),
('Matemáticas', '45892301', '5°', 'A', 'Mañana'),
('Matemáticas', '45892301', '3°', 'C', 'Tarde'),
('Comunicación', '12948573', '2°', 'A', 'Mañana'),
('Ciencia y tecnología', '74839201', '3°', 'C', 'Tarde'),
('Ciencias Sociales', '38201947', '5°', 'A', 'Mañana'),
('Ciencias Sociales', '38201947', '1°', 'B', 'Mañana')
on conflict do nothing;

-- ==========================================
-- TABLA DE ALERTAS INTELIGENTES (PERSISTENCIA Y SEGUIMIENTO)
-- ==========================================
create table if not exists public.alertas_inteligentes (
  id uuid default uuid_generate_v4() primary key,
  estudiante_id text references public.estudiantes(id) on delete cascade not null,
  estudiante_nombre text not null,
  tipo_alerta text not null check (tipo_alerta in ('Bajo rendimiento', 'Inasistencias', 'Tareas pendientes', 'Riesgo académico')),
  detalle text not null,
  nivel text default 'Medio' check (nivel in ('Alto', 'Medio', 'Bajo')),
  curso text,
  grado text not null,
  seccion text not null,
  docente_id text references public.docentes(id) on delete set null,
  estado text default 'Activa' check (estado in ('Activa', 'Revisada', 'Resuelta')),
  creado_en timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.alertas_inteligentes disable row level security;

-- Insertar alertas iniciales de demostración
insert into public.alertas_inteligentes (estudiante_id, estudiante_nombre, tipo_alerta, detalle, nivel, curso, grado, seccion, docente_id) values
('72384910', 'Camila Vargas Flores', 'Bajo rendimiento', 'Promedio menor a 11 en Matemática (11.0) y Ciencias (10.0)', 'Alto', 'Matemáticas', '3°', 'C', '45892301'),
('75920384', 'Mateo Rojas Silva', 'Inasistencias', '5 inasistencias en el último mes', 'Medio', 'Matemáticas', '5°', 'A', '45892301'),
('74839201', 'Valeria Torres Mendez', 'Tareas pendientes', '3 tareas sin entregar en Problemas de Ecuaciones Cuadráticas', 'Medio', 'Matemáticas', '4°', 'B', '45892301'),
('72384910', 'Camila Vargas Flores', 'Bajo rendimiento', 'Promedio de 10.0 en Ciencias', 'Alto', 'Ciencia y tecnología', '3°', 'C', '74839201'),
('75920384', 'Mateo Rojas Silva', 'Inasistencias', '4 inasistencias en el último mes', 'Medio', 'Ciencias Sociales', '5°', 'A', '38201947')
on conflict do nothing;

-- ==========================================
-- TABLA DE CONFIGURACIÓN SMTP (CORREO SALIENTE)
-- ==========================================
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

alter table public.configuracion_smtp disable row level security;

insert into public.configuracion_smtp (id, activo, servidor, seguridad, puerto, usuario, contrasena, correo_remitente, nombre_remitente)
values ('smtp-config', false, 'smtp.gmail.com', 'TLS', 587, '', '', '', '')
on conflict (id) do nothing;

-- ==========================================
-- TABLA DE CONFIGURACIÓN INSTITUCIONAL (IDENTIDAD, LOGO, BANNER, FAVICON)
-- ==========================================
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

alter table public.configuracion_institucion disable row level security;

insert into public.configuracion_institucion (id, nombre, nombre_corto, siglas, logo_url, favicon_url, banner_login_url, banner_login_posicion, lema)
values ('institucion-config', 'I.E. Teniente Miguel Cortés del Castillo', 'Miguel Cortés', 'IEMC', '/img/cortes6.png', '/img/cortes6.png', '/img/cortes1.png', 'split', 'Portal de Gestión Académica')
on conflict (id) do nothing;


