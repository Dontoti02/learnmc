"use client";

import { useEffect, useState, useRef } from 'react';
import { SmtpConfig, DEFAULT_SMTP_CONFIG, getSmtpConfig, saveSmtpConfig } from '@/lib/smtp';
import {
  InstitutionConfig,
  DEFAULT_INSTITUTION_CONFIG,
  InstitutionImageField,
  getInstitutionConfig,
  saveInstitutionConfig,
  uploadInstitutionImage,
} from '@/lib/institution';

const LOGO_PRESETS = [
  { name: 'Insignia Oficial 1', url: '/img/cortes6.png' },
  { name: 'Insignia Oficial 2', url: '/img/cortes5.png' },
  { name: 'Insignia Alternativa', url: '/img/cortes1.png' },
];

const BANNER_PRESETS = [
  { name: 'Frontis Institucional', url: '/img/cortes1.png' },
  { name: 'Instalaciones y Patio', url: '/img/cortes2.jpg' },
  { name: 'Alumnado y Eventos', url: '/img/cortes4.jpeg' },
  { name: 'Escudo Panorámico', url: '/img/cortes5.png' },
];

export default function AdminSettingsPage() {
  const [activeTab, setActiveTab] = useState<'branding' | 'smtp'>('branding');

  // Institution State
  const [instConfig, setInstConfig] = useState<InstitutionConfig>(DEFAULT_INSTITUTION_CONFIG);
  const [savingInst, setSavingInst] = useState(false);
  const [uploadingField, setUploadingField] = useState<InstitutionImageField | null>(null);

  // SMTP State
  const [smtpConfig, setSmtpConfig] = useState<SmtpConfig>(DEFAULT_SMTP_CONFIG);
  const [showPassword, setShowPassword] = useState(false);
  const [savingSmtp, setSavingSmtp] = useState(false);

  // Global State
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  // Test email state
  const [testEmail, setTestEmail] = useState('');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);

  // File upload refs
  const logoFileRef = useRef<HTMLInputElement>(null);
  const faviconFileRef = useRef<HTMLInputElement>(null);
  const bannerFileRef = useRef<HTMLInputElement>(null);

  // SQL helper
  const [showSql, setShowSql] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  const fullSqlCode = `-- ============================================================
-- CONFIGURACIÓN INSTITUCIONAL + STORAGE (ejecutar una vez)
-- Es idempotente: puedes ejecutarlo varias veces sin problema.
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
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'institucion',
  'institucion',
  true,
  4194304,
  array['image/png','image/jpeg','image/webp','image/gif','image/x-icon','image/vnd.microsoft.icon']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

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
  and lower(storage.extension(name)) in ('png','jpg','jpeg','webp','gif','ico')
  and coalesce((metadata->>'size')::bigint, 0) <= 4194304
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
notify pgrst, 'reload schema';`;

  const loadAll = async () => {
    try {
      setLoading(true);
      const [instRes, smtpRes] = await Promise.all([
        getInstitutionConfig(),
        getSmtpConfig(),
      ]);
      setInstConfig(instRes.config);
      setSmtpConfig(smtpRes.config);
    } catch (e) {
      console.error('Error cargando configuraciones:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    document.title = 'Configuración General | Portal Académico Miguel Cortés';
    loadAll();
  }, []);

  const showToastMsg = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Sube la imagen a Supabase Storage y guarda la URL pública en el estado.
  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    field: InstitutionImageField
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToastMsg('El archivo seleccionado no es una imagen válida.', 'error');
      e.target.value = '';
      return;
    }

    if (file.size > 4 * 1024 * 1024) {
      showToastMsg('La imagen seleccionada es mayor a 4 MB. Optimízala e inténtalo de nuevo.', 'error');
      e.target.value = '';
      return;
    }

    try {
      setUploadingField(field);
      const result = await uploadInstitutionImage(file, field);

      if (result.error || !result.url) {
        showToastMsg(result.error || 'No se pudo subir la imagen.', 'error');
        return;
      }

      setInstConfig(prev => ({ ...prev, [field]: result.url! }));
      showToastMsg(
        'Imagen subida a Supabase Storage. Haz clic en "Guardar Identidad Institucional" para aplicar los cambios.',
        'info'
      );
    } finally {
      setUploadingField(null);
      e.target.value = '';
    }
  };

  // Save Institution
  const handleSaveInstitution = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    try {
      setSavingInst(true);
      const res = await saveInstitutionConfig(instConfig);
      if (res.success) {
        showToastMsg('¡Identidad institucional guardada exitosamente en Supabase!', 'success');
      } else {
        showToastMsg(
          `No se pudo guardar en Supabase: ${res.error}. Se conservó una copia solo en este navegador.`,
          'error'
        );
      }
    } catch (err: any) {
      showToastMsg(`Error al guardar institución: ${err.message}`, 'error');
    } finally {
      setSavingInst(false);
    }
  };

  // Save SMTP
  const handleSaveSmtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    try {
      setSavingSmtp(true);
      const res = await saveSmtpConfig(smtpConfig);
      if (res.success) {
        showToastMsg('Configuración SMTP guardada exitosamente.', 'success');
      } else {
        showToastMsg(`Guardado localmente. (Nota de base de datos: ${res.error})`, 'info');
      }
    } catch (err: any) {
      showToastMsg(`Error al guardar SMTP: ${err.message}`, 'error');
    } finally {
      setSavingSmtp(false);
    }
  };

  const handleSecurityChange = (seguridad: 'TLS' | 'SSL' | 'Ninguna') => {
    let puerto = smtpConfig.puerto;
    if (seguridad === 'TLS') puerto = 587;
    else if (seguridad === 'SSL') puerto = 465;
    else if (seguridad === 'Ninguna') puerto = 25;

    setSmtpConfig(prev => ({
      ...prev,
      seguridad,
      puerto,
    }));
  };

  const handleSendTest = async () => {
    if (!testEmail || !testEmail.includes('@')) {
      showToastMsg('Ingresa un correo electrónico válido para enviar la prueba.', 'error');
      return;
    }

    try {
      setTesting(true);
      setTestResult(null);

      const res = await fetch('/api/smtp/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: testEmail.trim(),
          config: smtpConfig,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setTestResult({ success: true, message: data.message });
        showToastMsg('¡Correo de prueba enviado con éxito!', 'success');
      } else {
        setTestResult({ success: false, message: data.error || 'No se pudo conectar al servidor SMTP.' });
        showToastMsg(data.error || 'Error al enviar correo de prueba.', 'error');
      }
    } catch (err: any) {
      setTestResult({ success: false, message: err.message || 'Error de red.' });
      showToastMsg(`Error: ${err.message}`, 'error');
    } finally {
      setTesting(false);
    }
  };

  const handleCopySql = () => {
    navigator.clipboard.writeText(fullSqlCode);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2500);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-20 text-center">
        <div className="animate-spin rounded-full h-10 w-10 border-2 border-primary border-t-transparent" />
        <span className="mt-3 text-body-md text-on-surface-variant">Cargando módulo de configuración...</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 max-w-max-content-width w-full mx-auto pb-14">
      {/* Toast Alert */}
      {toast && (
        <div className={`fixed bottom-6 right-6 z-50 p-4 rounded-xl shadow-xl flex items-center gap-3 transition-all ${
          toast.type === 'success' ? 'bg-secondary text-on-secondary' :
          toast.type === 'error' ? 'bg-error text-on-error' :
          'bg-tertiary text-on-tertiary'
        }`}>
          <span className="material-symbols-outlined text-[20px]">
            {toast.type === 'success' ? 'check_circle' : toast.type === 'error' ? 'error' : 'info'}
          </span>
          <span className="text-body-sm font-medium">{toast.message}</span>
        </div>
      )}

      {/* Page Title */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-headline-xl font-headline-xl text-on-surface font-bold">Configuración del Sistema</h2>
          <p className="text-body-md font-body-md text-on-surface-variant mt-1">
            Personaliza la imagen institucional de la plataforma, credenciales y servicios del sistema.
          </p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex border-b border-surface-container-highest gap-2">
        <button
          onClick={() => setActiveTab('branding')}
          className={`flex items-center gap-2 px-5 py-3 text-body-sm font-semibold border-b-2 transition-all cursor-pointer ${
            activeTab === 'branding'
              ? 'border-primary text-primary'
              : 'border-transparent text-on-surface-variant hover:text-on-surface hover:border-surface-container-highest'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">domain</span>
          <span>Identidad Institucional (Logo, Banner y Nombre)</span>
        </button>

        <button
          onClick={() => setActiveTab('smtp')}
          className={`flex items-center gap-2 px-5 py-3 text-body-sm font-semibold border-b-2 transition-all cursor-pointer ${
            activeTab === 'smtp'
              ? 'border-primary text-primary'
              : 'border-transparent text-on-surface-variant hover:text-on-surface hover:border-surface-container-highest'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">mail</span>
          <span>Correo Saliente (SMTP)</span>
        </button>
      </div>

      {/* ========================================================= */}
      {/* TAB 1: IDENTIDAD INSTITUCIONAL (LOGO, FAVICON, BANNER)    */}
      {/* ========================================================= */}
      {activeTab === 'branding' && (
        <div className="flex flex-col gap-6">
          <form onSubmit={handleSaveInstitution} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Column: Form Inputs */}
            <div className="lg:col-span-7 flex flex-col gap-6">
              <div className="p-3.5 bg-primary/5 border border-primary/15 rounded-xl flex items-start gap-2.5 text-body-sm text-on-surface-variant">
                <span className="material-symbols-outlined text-primary text-[20px] flex-shrink-0">cloud_upload</span>
                <span>
                  Las imágenes se suben al bucket público <strong>institucion</strong> de Supabase Storage y su URL se
                  guarda en la tabla <strong>configuracion_institucion</strong>.
                </span>
              </div>

              {/* Institution Information Card */}
              <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl p-6 shadow-sm flex flex-col gap-5">
                <div className="flex items-center gap-2.5 pb-3 border-b border-surface-container-highest">
                  <span className="material-symbols-outlined text-primary text-[24px]">school</span>
                  <div>
                    <h3 className="text-headline-sm font-bold text-on-surface">Datos del Instituto / Colegio</h3>
                    <p className="text-label-sm text-on-surface-variant">Nombre oficial y textos visibles en encabezados y reportes</p>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-label-sm font-semibold text-on-surface-variant">
                    Nombre Completo del Instituto *
                  </label>
                  <input
                    type="text"
                    required
                    value={instConfig.nombre}
                    onChange={e => setInstConfig(p => ({ ...p, nombre: e.target.value }))}
                    placeholder="Ej: I.E. Teniente Miguel Cortés del Castillo"
                    className="w-full px-3.5 py-2.5 bg-surface-bright border border-surface-container-highest rounded-xl text-body-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary font-medium"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-label-sm font-semibold text-on-surface-variant">
                      Nombre Corto
                    </label>
                    <input
                      type="text"
                      value={instConfig.nombre_corto}
                      onChange={e => setInstConfig(p => ({ ...p, nombre_corto: e.target.value }))}
                      placeholder="Ej: Miguel Cortés"
                      className="w-full px-3.5 py-2.5 bg-surface-bright border border-surface-container-highest rounded-xl text-body-sm text-on-surface focus:outline-none focus:border-primary font-medium"
                    />
                    <span className="text-[11px] text-on-surface-variant">Se muestra en la barra lateral reducida.</span>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-label-sm font-semibold text-on-surface-variant">
                      Siglas / Abreviatura
                    </label>
                    <input
                      type="text"
                      value={instConfig.siglas}
                      onChange={e => setInstConfig(p => ({ ...p, siglas: e.target.value }))}
                      placeholder="Ej: IEMC"
                      className="w-full px-3.5 py-2.5 bg-surface-bright border border-surface-container-highest rounded-xl text-body-sm text-on-surface focus:outline-none focus:border-primary font-mono"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-label-sm font-semibold text-on-surface-variant">
                    Lema o Subtítulo para Login
                  </label>
                  <input
                    type="text"
                    value={instConfig.lema}
                    onChange={e => setInstConfig(p => ({ ...p, lema: e.target.value }))}
                    placeholder="Ej: Portal de Gestión Académica"
                    className="w-full px-3.5 py-2.5 bg-surface-bright border border-surface-container-highest rounded-xl text-body-sm text-on-surface focus:outline-none focus:border-primary"
                  />
                </div>
              </div>

              {/* Logo & Favicon Card */}
              <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl p-6 shadow-sm flex flex-col gap-5">
                <div className="flex items-center gap-2.5 pb-3 border-b border-surface-container-highest">
                  <span className="material-symbols-outlined text-primary text-[24px]">verified</span>
                  <div>
                    <h3 className="text-headline-sm font-bold text-on-surface">Logo Institucional y Favicon</h3>
                    <p className="text-label-sm text-on-surface-variant">Insignia oficial para el portal, menú y pestañas del navegador</p>
                  </div>
                </div>

                {/* Logo Section */}
                <div className="flex flex-col gap-2">
                  <label className="text-label-sm font-semibold text-on-surface-variant">Logo / Insignia Principal</label>
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      type="text"
                      value={instConfig.logo_url}
                      onChange={e => setInstConfig(p => ({ ...p, logo_url: e.target.value }))}
                      placeholder="/img/cortes6.png o URL"
                      className="flex-1 min-w-[200px] px-3.5 py-2.5 bg-surface-bright border border-surface-container-highest rounded-xl text-body-sm text-on-surface focus:outline-none focus:border-primary font-mono text-[13px]"
                    />
                    <input
                      type="file"
                      ref={logoFileRef}
                      onChange={e => void handleFileUpload(e, 'logo_url')}
                      accept="image/png,image/jpeg,image/webp,image/gif,image/x-icon"
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => logoFileRef.current?.click()}
                      disabled={uploadingField !== null}
                      className="px-4 py-2.5 bg-surface-container hover:bg-surface-container-high border border-surface-container-highest rounded-xl text-body-sm font-semibold text-on-surface transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <span className={`material-symbols-outlined text-[18px] ${uploadingField === 'logo_url' ? 'animate-spin' : ''}`}>
                        {uploadingField === 'logo_url' ? 'progress_activity' : 'upload'}
                      </span>
                      <span>{uploadingField === 'logo_url' ? 'Subiendo...' : 'Subir Logo'}</span>
                    </button>
                  </div>

                  {/* Logo Presets */}
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-[12px] text-on-surface-variant">Predefinidos:</span>
                    <div className="flex gap-2">
                      {LOGO_PRESETS.map((lp, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setInstConfig(p => ({ ...p, logo_url: lp.url }))}
                          className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[12px] border transition-all ${
                            instConfig.logo_url === lp.url
                              ? 'bg-primary/10 border-primary text-primary font-bold'
                              : 'bg-surface-bright border-surface-container-highest text-on-surface-variant hover:bg-surface-container'
                          }`}
                        >
                          <img src={lp.url} alt="" className="w-4 h-4 object-contain" />
                          <span>Opción {idx + 1}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Favicon Section */}
                <div className="flex flex-col gap-2 pt-3 border-t border-surface-container-highest">
                  <label className="text-label-sm font-semibold text-on-surface-variant">Favicon (Ícono del Navegador)</label>
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      type="text"
                      value={instConfig.favicon_url}
                      onChange={e => setInstConfig(p => ({ ...p, favicon_url: e.target.value }))}
                      placeholder="/img/cortes6.png o URL"
                      className="flex-1 min-w-[200px] px-3.5 py-2.5 bg-surface-bright border border-surface-container-highest rounded-xl text-body-sm text-on-surface focus:outline-none focus:border-primary font-mono text-[13px]"
                    />
                    <input
                      type="file"
                      ref={faviconFileRef}
                      onChange={e => void handleFileUpload(e, 'favicon_url')}
                      accept="image/png,image/jpeg,image/webp,image/gif,image/x-icon"
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => faviconFileRef.current?.click()}
                      disabled={uploadingField !== null}
                      className="px-4 py-2.5 bg-surface-container hover:bg-surface-container-high border border-surface-container-highest rounded-xl text-body-sm font-semibold text-on-surface transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <span className={`material-symbols-outlined text-[18px] ${uploadingField === 'favicon_url' ? 'animate-spin' : ''}`}>
                        {uploadingField === 'favicon_url' ? 'progress_activity' : 'upload'}
                      </span>
                      <span>{uploadingField === 'favicon_url' ? 'Subiendo...' : 'Subir Favicon'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setInstConfig(p => ({ ...p, favicon_url: p.logo_url }))}
                      className="px-3 py-2.5 text-primary hover:underline text-[12px] font-semibold"
                    >
                      Usar el mismo logo
                    </button>
                  </div>
                </div>
              </div>

              {/* Login Banner Card */}
              <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl p-6 shadow-sm flex flex-col gap-5">
                <div className="flex items-center gap-2.5 pb-3 border-b border-surface-container-highest">
                  <span className="material-symbols-outlined text-primary text-[24px]">image</span>
                  <div>
                    <h3 className="text-headline-sm font-bold text-on-surface">Banner para Pantalla de Login</h3>
                    <p className="text-label-sm text-on-surface-variant">Imagen de portada fotográfica para la pantalla de inicio de sesión</p>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <label className="text-label-sm font-semibold text-on-surface-variant">URL o Imagen del Banner</label>
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      type="text"
                      value={instConfig.banner_login_url}
                      onChange={e => setInstConfig(p => ({ ...p, banner_login_url: e.target.value }))}
                      placeholder="/img/cortes1.png o URL externa"
                      className="flex-1 min-w-[200px] px-3.5 py-2.5 bg-surface-bright border border-surface-container-highest rounded-xl text-body-sm text-on-surface focus:outline-none focus:border-primary font-mono text-[13px]"
                    />
                    <input
                      type="file"
                      ref={bannerFileRef}
                      onChange={e => void handleFileUpload(e, 'banner_login_url')}
                      accept="image/png,image/jpeg,image/webp,image/gif,image/x-icon"
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => bannerFileRef.current?.click()}
                      disabled={uploadingField !== null}
                      className="px-4 py-2.5 bg-surface-container hover:bg-surface-container-high border border-surface-container-highest rounded-xl text-body-sm font-semibold text-on-surface transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <span className={`material-symbols-outlined text-[18px] ${uploadingField === 'banner_login_url' ? 'animate-spin' : ''}`}>
                        {uploadingField === 'banner_login_url' ? 'progress_activity' : 'upload'}
                      </span>
                      <span>{uploadingField === 'banner_login_url' ? 'Subiendo...' : 'Subir Banner'}</span>
                    </button>
                  </div>

                  {/* Banner Presets */}
                  <div className="flex flex-wrap items-center gap-2 mt-1">
                    <span className="text-[12px] text-on-surface-variant">Galería institucional:</span>
                    {BANNER_PRESETS.map((bp, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setInstConfig(p => ({ ...p, banner_login_url: bp.url }))}
                        className={`px-2.5 py-1 rounded-lg text-[12px] border transition-all ${
                          instConfig.banner_login_url === bp.url
                            ? 'bg-primary/10 border-primary text-primary font-bold'
                            : 'bg-surface-bright border-surface-container-highest text-on-surface-variant hover:bg-surface-container'
                        }`}
                      >
                        {bp.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Login Layout Mode */}
                <div className="flex flex-col gap-2 pt-2">
                  <label className="text-label-sm font-semibold text-on-surface-variant">Estilo de Presentación del Login</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className={`p-3.5 rounded-xl border flex items-center gap-3 cursor-pointer transition-all ${
                      instConfig.banner_login_posicion === 'split'
                        ? 'border-primary bg-primary/5 ring-1 ring-primary'
                        : 'border-surface-container-highest bg-surface-bright hover:bg-surface-container'
                    }`}>
                      <input
                        type="radio"
                        name="layout_mode"
                        checked={instConfig.banner_login_posicion === 'split'}
                        onChange={() => setInstConfig(p => ({ ...p, banner_login_posicion: 'split' }))}
                        className="text-primary focus:ring-primary"
                      />
                      <div>
                        <p className="text-body-sm font-bold text-on-surface">Pantalla Dividida (Recomendado)</p>
                        <p className="text-[11px] text-on-surface-variant">Banner a un lado y formulario de acceso al otro.</p>
                      </div>
                    </label>

                    <label className={`p-3.5 rounded-xl border flex items-center gap-3 cursor-pointer transition-all ${
                      instConfig.banner_login_posicion === 'overlay'
                        ? 'border-primary bg-primary/5 ring-1 ring-primary'
                        : 'border-surface-container-highest bg-surface-bright hover:bg-surface-container'
                    }`}>
                      <input
                        type="radio"
                        name="layout_mode"
                        checked={instConfig.banner_login_posicion === 'overlay'}
                        onChange={() => setInstConfig(p => ({ ...p, banner_login_posicion: 'overlay' }))}
                        className="text-primary focus:ring-primary"
                      />
                      <div>
                        <p className="text-body-sm font-bold text-on-surface">Fondo Completo (Inmersivo)</p>
                        <p className="text-[11px] text-on-surface-variant">Banner como fondo completo con tarjeta Glassmorphism.</p>
                      </div>
                    </label>
                  </div>
                </div>
              </div>

              {/* Submit Button */}
              <div>
                <button
                  type="submit"
                  disabled={savingInst}
                  className="px-6 py-3 bg-primary text-on-primary rounded-xl hover:bg-surface-tint font-bold text-body-sm shadow-md flex items-center gap-2 active:scale-95 disabled:opacity-50 cursor-pointer transition-all"
                >
                  <span className="material-symbols-outlined text-[20px]">save</span>
                  <span>{savingInst ? 'Guardando...' : 'Guardar Identidad Institucional'}</span>
                </button>
              </div>
            </div>

            {/* Right Column: Real-Time Interactive Live Previews */}
            <div className="lg:col-span-5 flex flex-col gap-6">
              {/* Preview 1: Browser Tab Favicon */}
              <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl p-5 shadow-sm">
                <span className="text-label-sm font-semibold uppercase tracking-wider text-on-surface-variant block mb-3">
                  Vista Previa en Pestaña del Navegador
                </span>
                <div className="bg-[#202124] text-white rounded-t-xl px-3 pt-2 pb-2.5 flex items-center gap-2">
                  <div className="bg-[#292a2d] px-3 py-1.5 rounded-t-lg flex items-center gap-2 border-b-2 border-primary max-w-[260px] truncate shadow-sm">
                    {instConfig.favicon_url ? (
                      <img src={instConfig.favicon_url} alt="" className="w-4 h-4 object-contain rounded-full flex-shrink-0" />
                    ) : (
                      <span className="material-symbols-outlined text-[16px] text-primary">school</span>
                    )}
                    <span className="text-[12px] truncate font-medium">Portal | {instConfig.nombre_corto || 'Colegio'}</span>
                    <span className="material-symbols-outlined text-[14px] text-gray-400 hover:text-white cursor-pointer ml-auto">close</span>
                  </div>
                  <div className="text-gray-400 text-[14px] cursor-pointer hover:text-white">+</div>
                </div>
                <div className="bg-[#292a2d] p-2 rounded-b-xl flex items-center gap-2 text-[12px] text-gray-300 font-mono">
                  <span className="material-symbols-outlined text-[16px] text-emerald-400">lock</span>
                  <span className="truncate">https://portal.{instConfig.siglas?.toLowerCase() || 'instituto'}.edu.pe/login</span>
                </div>
              </div>

              {/* Preview 2: Sidebar Brand Header */}
              <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl p-5 shadow-sm">
                <span className="text-label-sm font-semibold uppercase tracking-wider text-on-surface-variant block mb-3">
                  Vista Previa en Menú Lateral (Sidebar)
                </span>
                <div className="p-4 bg-surface-bright border border-surface-container-highest rounded-xl flex items-center gap-3 max-w-[280px]">
                  <div className="w-11 h-11 bg-primary/10 rounded-xl flex items-center justify-center p-1 border border-primary/20 flex-shrink-0">
                    {instConfig.logo_url ? (
                      <img src={instConfig.logo_url} alt="Logo" className="w-full h-full object-contain" />
                    ) : (
                      <span className="material-symbols-outlined text-primary text-xl">school</span>
                    )}
                  </div>
                  <div className="overflow-hidden">
                    <p className="text-body-sm font-bold text-on-surface truncate leading-tight">
                      {instConfig.nombre_corto || 'Nombre Corto'}
                    </p>
                    <p className="text-[11px] text-on-surface-variant truncate">
                      Portal Académico
                    </p>
                  </div>
                </div>
              </div>

              {/* Preview 3: Live Interactive Mockup of the Login Screen */}
              <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl p-5 shadow-sm">
                <span className="text-label-sm font-semibold uppercase tracking-wider text-on-surface-variant block mb-3">
                  Maqueta en Vivo de la Pantalla de Login
                </span>
                <div className="border border-surface-container-highest rounded-xl overflow-hidden shadow-inner bg-surface aspect-[4/3] flex relative">
                  {instConfig.banner_login_posicion === 'split' ? (
                    // Split screen mockup
                    <>
                      <div className="w-1/2 h-full relative overflow-hidden bg-emerald-950 flex flex-col justify-end p-3 text-white">
                        {instConfig.banner_login_url ? (
                          <img
                            src={instConfig.banner_login_url}
                            alt=""
                            className="absolute inset-0 w-full h-full object-cover opacity-60"
                          />
                        ) : null}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                        <div className="relative z-10">
                          <p className="text-[11px] font-bold leading-tight">{instConfig.siglas || 'IEMC'}</p>
                          <p className="text-[9px] opacity-80 truncate">{instConfig.lema}</p>
                        </div>
                      </div>
                      <div className="w-1/2 h-full bg-white dark:bg-surface-container-lowest p-3 flex flex-col items-center justify-center text-center">
                        <div className="w-7 h-7 rounded-lg bg-surface-container p-0.5 flex items-center justify-center mb-1 border border-surface-container-highest">
                          {instConfig.logo_url ? (
                            <img src={instConfig.logo_url} alt="" className="w-full h-full object-contain" />
                          ) : (
                            <span className="material-symbols-outlined text-[14px] text-primary">school</span>
                          )}
                        </div>
                        <p className="text-[10px] font-bold text-on-surface leading-tight truncate max-w-full">
                          {instConfig.nombre_corto || 'Colegio'}
                        </p>
                        <div className="w-full space-y-1.5 mt-2">
                          <div className="h-4 bg-surface-container-low rounded border border-surface-container-highest w-full" />
                          <div className="h-4 bg-surface-container-low rounded border border-surface-container-highest w-full" />
                          <div className="h-4 bg-primary rounded w-full flex items-center justify-center text-[8px] text-white font-bold">
                            Ingresar
                          </div>
                        </div>
                      </div>
                    </>
                  ) : (
                    // Overlay background mockup
                    <div className="w-full h-full relative flex items-center justify-center p-4">
                      {instConfig.banner_login_url ? (
                        <img
                          src={instConfig.banner_login_url}
                          alt=""
                          className="absolute inset-0 w-full h-full object-cover"
                        />
                      ) : null}
                      <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" />
                      <div className="relative z-10 bg-white/90 dark:bg-surface-container-lowest/90 backdrop-blur-md p-3 rounded-xl border border-white/30 text-center w-40 shadow-xl">
                        <div className="w-6 h-6 mx-auto mb-1">
                          {instConfig.logo_url ? (
                            <img src={instConfig.logo_url} alt="" className="w-full h-full object-contain" />
                          ) : (
                            <span className="material-symbols-outlined text-[16px] text-primary">school</span>
                          )}
                        </div>
                        <p className="text-[9px] font-bold text-on-surface truncate">{instConfig.nombre_corto || 'Colegio'}</p>
                        <div className="h-3.5 bg-primary rounded mt-2 flex items-center justify-center text-[7px] text-white font-bold">
                          Iniciar Sesión
                        </div>
                      </div>
                    </div>
                  )}
                </div>
                <p className="text-[11px] text-on-surface-variant mt-2 text-center">
                  Esta maqueta refleja exactamente cómo verán los estudiantes y docentes el portal al ingresar.
                </p>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 2: CORREO SALIENTE (SMTP)                              */}
      {/* ========================================================= */}
      {activeTab === 'smtp' && (
        <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl p-6 sm:p-8 elevation-1 shadow-sm">
          {/* Header */}
          <div className="mb-6">
            <h2 className="text-headline-lg font-bold text-on-surface tracking-tight">Correo saliente</h2>
            <p className="text-body-md text-on-surface-variant mt-1">
              Cuenta con la que la plataforma envía credenciales, recuperación de contraseña y notificaciones.
            </p>
          </div>

          {/* Informative Banner */}
          {!smtpConfig.activo ? (
            <div className="p-3.5 bg-[#e0f2fe] dark:bg-sky-950/40 text-[#0369a1] dark:text-sky-300 rounded-xl border border-[#bae6fd] dark:border-sky-800/50 flex items-center gap-2.5 text-body-sm mb-6">
              <span className="material-symbols-outlined text-[20px] text-[#0284c7] flex-shrink-0">info</span>
              <span>El envío está desactivado: la plataforma no envía correos. Actívalo cuando la cuenta esté lista.</span>
            </div>
          ) : (
            <div className="p-3.5 bg-[#dcfce7] dark:bg-emerald-950/40 text-[#15803d] dark:text-emerald-300 rounded-xl border border-[#bbf7d0] dark:border-emerald-800/50 flex items-center gap-2.5 text-body-sm mb-6">
              <span className="material-symbols-outlined text-[20px] text-[#16a34a] flex-shrink-0">check_circle</span>
              <span>El envío está activado: la plataforma enviará correos de recuperación de contraseña y alertas usando esta cuenta.</span>
            </div>
          )}

          {/* Toggle Switch */}
          <div className="flex items-center gap-3 mb-8">
            <button
              type="button"
              role="switch"
              aria-checked={smtpConfig.activo}
              onClick={() => setSmtpConfig(prev => ({ ...prev, activo: !prev.activo }))}
              className={`w-12 h-6 flex items-center rounded-full p-1 transition-colors duration-200 ease-in-out cursor-pointer ${
                smtpConfig.activo ? 'bg-[#4f46e5]' : 'bg-[#cbd5e1] dark:bg-surface-container-high'
              }`}
            >
              <div
                className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform duration-200 ease-in-out ${
                  smtpConfig.activo ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
            <span className="text-body-md font-semibold text-on-surface">Enviar correos</span>
          </div>

          {/* Form Grid */}
          <form onSubmit={handleSaveSmtp} className="space-y-5">
            {/* Row 1: Servidor SMTP, Seguridad, Puerto */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-5 flex flex-col gap-1.5">
                <label className="text-label-sm font-semibold text-on-surface-variant">Servidor SMTP</label>
                <input
                  type="text"
                  value={smtpConfig.servidor}
                  onChange={e => setSmtpConfig(p => ({ ...p, servidor: e.target.value }))}
                  placeholder="smtp.gmail.com"
                  className="w-full px-3.5 py-2.5 bg-surface-bright border border-surface-container-highest rounded-xl text-body-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all font-mono"
                />
              </div>

              <div className="md:col-span-4 flex flex-col gap-1.5">
                <label className="text-label-sm font-semibold text-on-surface-variant">Seguridad</label>
                <div className="relative">
                  <select
                    value={smtpConfig.seguridad}
                    onChange={e => handleSecurityChange(e.target.value as any)}
                    className="w-full appearance-none px-3.5 py-2.5 pr-10 bg-surface-bright border border-surface-container-highest rounded-xl text-body-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all cursor-pointer"
                  >
                    <option value="TLS">TLS (puerto 587)</option>
                    <option value="SSL">SSL (puerto 465)</option>
                    <option value="Ninguna">Ninguna (puerto 25)</option>
                  </select>
                  <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[20px]">
                    expand_more
                  </span>
                </div>
              </div>

              <div className="md:col-span-3 flex flex-col gap-1.5">
                <label className="text-label-sm font-semibold text-on-surface-variant">Puerto</label>
                <input
                  type="number"
                  value={smtpConfig.puerto}
                  onChange={e => setSmtpConfig(p => ({ ...p, puerto: Number(e.target.value) }))}
                  placeholder="587"
                  className="w-full px-3.5 py-2.5 bg-surface-bright border border-surface-container-highest rounded-xl text-body-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all font-mono"
                />
              </div>
            </div>

            {/* Row 2: Usuario, Contraseña */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-label-sm font-semibold text-on-surface-variant">Usuario</label>
                <input
                  type="text"
                  value={smtpConfig.usuario}
                  onChange={e => setSmtpConfig(p => ({ ...p, usuario: e.target.value }))}
                  placeholder="notificaciones@instituto.edu.pe"
                  className="w-full px-3.5 py-2.5 bg-surface-bright border border-surface-container-highest rounded-xl text-body-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all font-mono"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-label-sm font-semibold text-on-surface-variant">Contraseña</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={smtpConfig.contrasena}
                    onChange={e => setSmtpConfig(p => ({ ...p, contrasena: e.target.value }))}
                    placeholder="Contraseña de aplicación"
                    className="w-full px-3.5 py-2.5 pr-11 bg-surface-bright border border-surface-container-highest rounded-xl text-body-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface p-1 rounded-md transition-colors"
                    title={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                  >
                    <span className="material-symbols-outlined text-[20px]">
                      {showPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {/* Row 3: Correo remitente, Nombre del remitente */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-label-sm font-semibold text-on-surface-variant">Correo remitente</label>
                <input
                  type="email"
                  value={smtpConfig.correo_remitente}
                  onChange={e => setSmtpConfig(p => ({ ...p, correo_remitente: e.target.value }))}
                  placeholder="notificaciones@instituto.edu.pe"
                  className="w-full px-3.5 py-2.5 bg-surface-bright border border-surface-container-highest rounded-xl text-body-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all font-mono"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-label-sm font-semibold text-on-surface-variant">Nombre del remitente</label>
                <input
                  type="text"
                  value={smtpConfig.nombre_remitente}
                  onChange={e => setSmtpConfig(p => ({ ...p, nombre_remitente: e.target.value }))}
                  placeholder="Vacío: el nombre de la institución"
                  className="w-full px-3.5 py-2.5 bg-surface-bright border border-surface-container-highest rounded-xl text-body-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                />
              </div>
            </div>

            {/* Instructions note */}
            <p className="text-[13px] text-on-surface-variant leading-relaxed pt-2">
              Con Gmail o Google Workspace usa <strong>smtp.gmail.com</strong>, puerto <strong>587</strong> con <strong>TLS</strong> y una <strong>contraseña de aplicación</strong> (requiere la verificación en dos pasos), no la contraseña normal de la cuenta. El remitente debe ser la misma cuenta del usuario.
            </p>

            {/* Save Button */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={savingSmtp}
                className="px-6 py-2.5 bg-[#4f46e5] text-white rounded-xl hover:bg-[#4338ca] transition-all font-semibold text-body-sm shadow-sm flex items-center gap-2 active:scale-95 disabled:opacity-50 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">save</span>
                <span>{savingSmtp ? 'Guardando...' : 'Guardar'}</span>
              </button>
            </div>
          </form>

          {/* Divider */}
          <hr className="my-8 border-surface-container-highest" />

          {/* Test Email Section */}
          <div>
            <label className="text-label-sm font-semibold text-on-surface-variant block mb-2">
              Enviar un correo de prueba a
            </label>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <input
                type="email"
                value={testEmail}
                onChange={e => setTestEmail(e.target.value)}
                placeholder="tu@correo.com"
                className="w-full sm:w-80 px-3.5 py-2.5 bg-surface-bright border border-surface-container-highest rounded-xl text-body-sm text-on-surface focus:outline-none focus:border-primary font-mono"
              />
              <button
                type="button"
                onClick={handleSendTest}
                disabled={testing}
                className="px-5 py-2.5 bg-[#1e293b] dark:bg-surface-container-high text-white rounded-xl hover:bg-[#0f172a] transition-all font-semibold text-body-sm shadow-sm flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">send</span>
                <span>{testing ? 'Enviando...' : 'Enviar Prueba'}</span>
              </button>
              <span className="text-label-sm text-on-surface-variant flex items-center">
                Activa y guarda antes de probar
              </span>
            </div>

            {/* Test Result Message */}
            {testResult && (
              <div className={`mt-4 p-3.5 rounded-xl border text-body-sm flex items-start gap-2.5 animate-in fade-in duration-200 ${
                testResult.success
                  ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                  : 'bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800'
              }`}>
                <span className="material-symbols-outlined text-[20px] flex-shrink-0">
                  {testResult.success ? 'check_circle' : 'error'}
                </span>
                <div>
                  <p className="font-semibold">{testResult.success ? 'Envío exitoso' : 'Fallo en la prueba SMTP'}</p>
                  <p className="text-[13px] mt-0.5 opacity-90">{testResult.message}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Supabase SQL Migration Info (Collapsible) */}
      <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl p-5 shadow-sm mt-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-primary text-[22px]">database</span>
            <div>
              <h4 className="text-body-md font-bold text-on-surface">Supabase: Tabla de Configuración + Bucket de Imágenes</h4>
              <p className="text-[12px] text-on-surface-variant">
                Ejecuta este script una vez en el editor SQL de Supabase para crear la tabla, el bucket
                <strong> institucion</strong> y sus políticas RLS.
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowSql(!showSql)}
            className="text-label-sm text-primary hover:underline font-semibold flex items-center gap-1 cursor-pointer"
          >
            <span>{showSql ? 'Ocultar SQL' : 'Ver SQL'}</span>
            <span className="material-symbols-outlined text-[16px]">
              {showSql ? 'expand_less' : 'expand_more'}
            </span>
          </button>
        </div>

        {showSql && (
          <div className="mt-4 pt-4 border-t border-surface-container-highest">
            <div className="flex justify-between items-center mb-2">
              <span className="text-[12px] text-on-surface-variant font-mono">Editor SQL de Supabase:</span>
              <button
                onClick={handleCopySql}
                className="text-[12px] text-primary hover:bg-primary/10 px-2 py-1 rounded font-medium flex items-center gap-1 transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[14px]">content_copy</span>
                {copiedSql ? '¡Copiado!' : 'Copiar Script SQL'}
              </button>
            </div>
            <pre className="p-3 bg-surface-container-high rounded-xl text-[12px] font-mono text-on-surface overflow-x-auto border border-surface-container-highest">
              {fullSqlCode}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
