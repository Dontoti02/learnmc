"use client";

import { useEffect, useState } from 'react';
import { SmtpConfig, DEFAULT_SMTP_CONFIG, getSmtpConfig, saveSmtpConfig } from '@/lib/smtp';

export default function AdminSettingsPage() {
  const [config, setConfig] = useState<SmtpConfig>(DEFAULT_SMTP_CONFIG);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  // Test email state
  const [testEmail, setTestEmail] = useState('');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);

  // SQL helper modal/banner
  const [isFromDb, setIsFromDb] = useState<boolean>(true);
  const [showSql, setShowSql] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  const sqlCode = `-- Crear tabla de configuración SMTP en Supabase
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
on conflict (id) do nothing;`;

  useEffect(() => {
    document.title = 'Configuración SMTP | Portal Académico Miguel Cortés';
    loadConfig();
  }, []);

  const loadConfig = async () => {
    try {
      setLoading(true);
      const res = await getSmtpConfig();
      setConfig(res.config);
      setIsFromDb(res.isFromSupabase);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const showToastMsg = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const handleSecurityChange = (seguridad: 'TLS' | 'SSL' | 'Ninguna') => {
    let puerto = config.puerto;
    if (seguridad === 'TLS') puerto = 587;
    else if (seguridad === 'SSL') puerto = 465;
    else if (seguridad === 'Ninguna') puerto = 25;

    setConfig(prev => ({
      ...prev,
      seguridad,
      puerto
    }));
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    try {
      setSaving(true);
      const res = await saveSmtpConfig(config);
      if (res.success) {
        showToastMsg('Configuración guardada exitosamente.', 'success');
        setIsFromDb(true);
      } else {
        showToastMsg(`Guardado localmente. (Nota de base de datos: ${res.error})`, 'info');
        setIsFromDb(false);
      }
    } catch (err: any) {
      showToastMsg(`Error al guardar: ${err.message}`, 'error');
    } finally {
      setSaving(false);
    }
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
          config: config
        })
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
    navigator.clipboard.writeText(sqlCode);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2500);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-20 text-center">
        <div className="animate-spin rounded-full h-10 w-10 border-2 border-primary border-t-transparent" />
        <span className="mt-3 text-body-md text-on-surface-variant">Cargando configuración de correo...</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 max-w-max-content-width w-full mx-auto pb-12">
      {/* Toast Notification */}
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

      {/* Main Card (Matches user provided model) */}
      <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl p-6 sm:p-8 elevation-1 shadow-sm">
        {/* Header */}
        <div className="mb-6">
          <h2 className="text-headline-lg font-bold text-on-surface tracking-tight">Correo saliente</h2>
          <p className="text-body-md text-on-surface-variant mt-1">
            Cuenta con la que la plataforma envía credenciales, recuperación de contraseña y notificaciones.
          </p>
        </div>

        {/* Informative Banner */}
        {!config.activo ? (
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
            aria-checked={config.activo}
            onClick={() => setConfig(prev => ({ ...prev, activo: !prev.activo }))}
            className={`w-12 h-6 flex items-center rounded-full p-1 transition-colors duration-200 ease-in-out cursor-pointer ${
              config.activo ? 'bg-[#4f46e5]' : 'bg-[#cbd5e1] dark:bg-surface-container-high'
            }`}
          >
            <div
              className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform duration-200 ease-in-out ${
                config.activo ? 'translate-x-6' : 'translate-x-0'
              }`}
            />
          </button>
          <span className="text-body-md font-semibold text-on-surface">Enviar correos</span>
        </div>

        {/* Form Grid */}
        <form onSubmit={handleSave} className="space-y-5">
          {/* Row 1: Servidor SMTP, Seguridad, Puerto */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-5 flex flex-col gap-1.5">
              <label className="text-label-sm font-semibold text-on-surface-variant">Servidor SMTP</label>
              <input
                type="text"
                value={config.servidor}
                onChange={e => setConfig(p => ({ ...p, servidor: e.target.value }))}
                placeholder="smtp.gmail.com"
                className="w-full px-3.5 py-2.5 bg-surface-bright border border-surface-container-highest rounded-xl text-body-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
              />
            </div>

            <div className="md:col-span-4 flex flex-col gap-1.5">
              <label className="text-label-sm font-semibold text-on-surface-variant">Seguridad</label>
              <div className="relative">
                <select
                  value={config.seguridad}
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
                value={config.puerto}
                onChange={e => setConfig(p => ({ ...p, puerto: Number(e.target.value) }))}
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
                value={config.usuario}
                onChange={e => setConfig(p => ({ ...p, usuario: e.target.value }))}
                placeholder="notificaciones@instituto.edu.pe"
                className="w-full px-3.5 py-2.5 bg-surface-bright border border-surface-container-highest rounded-xl text-body-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all font-mono"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-label-sm font-semibold text-on-surface-variant">Contraseña</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={config.contrasena}
                  onChange={e => setConfig(p => ({ ...p, contrasena: e.target.value }))}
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
                value={config.correo_remitente}
                onChange={e => setConfig(p => ({ ...p, correo_remitente: e.target.value }))}
                placeholder="notificaciones@instituto.edu.pe"
                className="w-full px-3.5 py-2.5 bg-surface-bright border border-surface-container-highest rounded-xl text-body-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all font-mono"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-label-sm font-semibold text-on-surface-variant">Nombre del remitente</label>
              <input
                type="text"
                value={config.nombre_remitente}
                onChange={e => setConfig(p => ({ ...p, nombre_remitente: e.target.value }))}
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
              disabled={saving}
              className="px-6 py-2.5 bg-[#4f46e5] text-white rounded-xl hover:bg-[#4338ca] transition-all font-semibold text-body-sm shadow-sm flex items-center gap-2 active:scale-95 disabled:opacity-50 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">save</span>
              <span>{saving ? 'Guardando...' : 'Guardar'}</span>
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

      {/* Supabase SQL Migration Info (Collapsible) */}
      <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-primary text-[22px]">database</span>
            <div>
              <h4 className="text-body-md font-bold text-on-surface">Base de Datos Supabase (Tabla configuracion_smtp)</h4>
              <p className="text-[12px] text-on-surface-variant">
                {isFromDb ? 'Tabla sincronizada en Supabase.' : 'Guarda de forma segura en Supabase ejecutando este script.'}
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowSql(!showSql)}
            className="text-label-sm text-primary hover:underline font-semibold flex items-center gap-1"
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
                className="text-[12px] text-primary hover:bg-primary/10 px-2 py-1 rounded font-medium flex items-center gap-1 transition-colors"
              >
                <span className="material-symbols-outlined text-[14px]">content_copy</span>
                {copiedSql ? '¡Copiado!' : 'Copiar Script SQL'}
              </button>
            </div>
            <pre className="p-3 bg-surface-container-high rounded-xl text-[12px] font-mono text-on-surface overflow-x-auto border border-surface-container-highest">
              {sqlCode}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
