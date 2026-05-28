"use client";

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

const COLOR_OPTIONS = [
  { name: 'Rojo Carmesí', class: 'bg-primary-fixed text-primary' },
  { name: 'Verde Bosque', class: 'bg-secondary-fixed text-secondary' },
  { name: 'Azul Educativo', class: 'bg-tertiary-fixed text-tertiary' },
  { name: 'Gris Ejecutivo', class: 'bg-surface-container-highest text-on-surface-variant' },
  { name: 'Rojo Intenso', class: 'bg-primary text-on-primary' },
  { name: 'Verde Intenso', class: 'bg-secondary text-on-secondary' },
];

const SQL_MIGRATION_CODE = `-- Crear tabla de administradores con campo de contraseña
create table if not exists public.administradores (
  id text primary key default 'admin-1',
  nombre text not null default 'Dr. Administrador',
  email text unique not null default 'admin@iemc.edu.pe',
  telefono text default '+51 987 654 321',
  rol text default 'Administrador',
  iniciales text default 'AD',
  color text default 'bg-primary-fixed text-primary',
  contrasena text default 'admin123',
  creado_en timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Agregar la columna contrasena si la tabla ya existe pero no la tiene
alter table public.administradores add column if not exists contrasena text default 'admin123';

-- Deshabilitar RLS temporalmente
alter table public.administradores disable row level security;

-- Insertar un administrador por defecto si no existe
insert into public.administradores (id, nombre, email, telefono, rol, iniciales, color, contrasena)
values ('admin-1', 'Dr. Administrador', 'admin@iemc.edu.pe', '+51 987 654 321', 'Administrador', 'AD', 'bg-primary-fixed text-primary', 'admin123')
on conflict (id) do nothing;`;

export default function AdminProfilePage() {
  const [form, setForm] = useState({
    nombre: 'Dr. Administrador',
    email: 'admin@iemc.edu.pe',
    telefono: '+51 987 654 321',
    rol: 'Administrador',
    iniciales: 'AD',
    color: 'bg-primary-fixed text-primary',
    contrasena: 'admin123',
  });

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [supabaseConnected, setSupabaseConnected] = useState<boolean | null>(null);
  const [showSQLHelper, setShowSQLHelper] = useState(false);
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  // Set document title
  useEffect(() => {
    document.title = 'Mi Perfil | Portal Académico Miguel Cortés';
  }, []);

  // Fetch / Init profile
  const loadProfile = async () => {
    try {
      setLoading(true);
      
      // 1. Try reading from Supabase
      const { data, error } = await supabase
        .from('administradores')
        .select('*')
        .eq('id', 'admin-1')
        .maybeSingle();

      if (error) {
        // Table probably doesn't exist
        console.warn('No se pudo acceder a Supabase, activando fallback local:', error.message);
        setSupabaseConnected(false);
        loadLocalProfile();
      } else if (data) {
        setSupabaseConnected(true);
        setForm({
          nombre: data.nombre,
          email: data.email,
          telefono: data.telefono || '',
          rol: data.rol || 'Administrador',
          iniciales: data.iniciales || 'AD',
          color: data.color || 'bg-primary-fixed text-primary',
          contrasena: data.contrasena || 'admin123',
        });
        localStorage.setItem('admin_profile', JSON.stringify(data));
      } else {
        // Table exists but no record yet
        setSupabaseConnected(true);
        // Try inserting default
        const defaultProfile = {
          id: 'admin-1',
          nombre: 'Dr. Administrador',
          email: 'admin@iemc.edu.pe',
          telefono: '+51 987 654 321',
          rol: 'Administrador',
          iniciales: 'AD',
          color: 'bg-primary-fixed text-primary',
          contrasena: 'admin123',
        };
        await supabase.from('administradores').insert([defaultProfile]);
        localStorage.setItem('admin_profile', JSON.stringify(defaultProfile));
      }
    } catch (err) {
      setSupabaseConnected(false);
      loadLocalProfile();
    } finally {
      setLoading(false);
    }
  };

  const loadLocalProfile = () => {
    const cached = localStorage.getItem('admin_profile');
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        setForm({
          nombre: parsed.nombre || 'Dr. Administrador',
          email: parsed.email || 'admin@iemc.edu.pe',
          telefono: parsed.telefono || '+51 987 654 321',
          rol: parsed.rol || 'Administrador',
          iniciales: parsed.iniciales || 'AD',
          color: parsed.color || 'bg-primary-fixed text-primary',
          contrasena: parsed.contrasena || 'admin123',
        });
      } catch (e) {
        // Ignore
      }
    } else {
      // Save default locally
      localStorage.setItem('admin_profile', JSON.stringify(form));
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const handleCopySQL = () => {
    navigator.clipboard.writeText(SQL_MIGRATION_CODE);
    setCopied(true);
    showToast('Código SQL copiado al portapapeles', 'info');
    setTimeout(() => setCopied(false), 2000);
  };

  const showToast = (message: string, type: 'success' | 'error' | 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Generate initials automatically when name changes
  const handleNameChange = (val: string) => {
    const cleanVal = val.trim();
    let newInitials = form.iniciales;
    if (cleanVal.length > 0) {
      const parts = cleanVal.split(/\s+/);
      newInitials = parts.map(p => p[0]).join('').slice(0, 2).toUpperCase();
    }
    setForm(prev => ({
      ...prev,
      nombre: val,
      iniciales: newInitials,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nombre || !form.email) {
      showToast('Por favor, completa los campos obligatorios.', 'error');
      return;
    }

    if (newPassword) {
      if (newPassword !== confirmPassword) {
        showToast('Las contraseñas no coinciden.', 'error');
        return;
      }
      if (newPassword.length < 4) {
        showToast('La contraseña debe tener al menos 4 caracteres.', 'error');
        return;
      }
    }
    
    setSaving(true);
    try {
      const updatedPassword = newPassword || form.contrasena;

      if (supabaseConnected) {
        // Save to Supabase
        const { error } = await supabase
          .from('administradores')
          .upsert({
            id: 'admin-1',
            nombre: form.nombre,
            email: form.email,
            telefono: form.telefono,
            rol: form.rol,
            iniciales: form.iniciales,
            color: form.color,
            contrasena: updatedPassword,
          });

        if (error) {
          // If PostgreSQL column undefined error (42703) or message references contrasena
          if (error.code === '42703' || error.message?.includes('contrasena')) {
            console.warn('La columna "contrasena" no existe en Supabase. Reintentando sin contrasena...');
            const { error: retryError } = await supabase
              .from('administradores')
              .upsert({
                id: 'admin-1',
                nombre: form.nombre,
                email: form.email,
                telefono: form.telefono,
                rol: form.rol,
                iniciales: form.iniciales,
                color: form.color,
              });

            if (retryError) throw retryError;

            // Cache locally so login fallback can still use this password
            localStorage.setItem('admin_profile', JSON.stringify({
              id: 'admin-1',
              ...form,
              contrasena: updatedPassword,
            }));

            showToast('Perfil guardado. Ejecuta el script SQL abajo para habilitar contraseñas remotas.', 'info');
            setShowSQLHelper(true);
          } else {
            throw error;
          }
        } else {
          showToast('Perfil y contraseña actualizados correctamente.', 'success');
        }
      } else {
        // Save to localStorage
        localStorage.setItem('admin_profile', JSON.stringify({
          id: 'admin-1',
          ...form,
          contrasena: updatedPassword,
        }));
        showToast('Perfil guardado localmente (en caché del navegador).', 'success');
      }

      setForm(prev => ({ ...prev, contrasena: updatedPassword }));
      setNewPassword('');
      setConfirmPassword('');

      // Notify Sidebar to update instantly
      window.dispatchEvent(new Event('admin_profile_updated'));
    } catch (err: any) {
      console.error(err);
      const updatedPassword = newPassword || form.contrasena;
      // Fallback save
      localStorage.setItem('admin_profile', JSON.stringify({
        id: 'admin-1',
        ...form,
        contrasena: updatedPassword,
      }));
      window.dispatchEvent(new Event('admin_profile_updated'));
      showToast(`Guardado en el navegador localmente. Nota: ${err.message || 'Error Supabase'}`, 'info');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-24 text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
        <span className="mt-4 text-body-md text-on-surface-variant">Cargando datos de perfil...</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 max-w-max-content-width w-full mx-auto pb-10">
      {/* Title */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-headline-xl font-headline-xl text-on-surface">Mi Perfil</h2>
          <p className="text-body-md font-body-md text-on-surface-variant mt-1">Administra tus datos personales, preferencias de visualización y credenciales de acceso.</p>
        </div>
      </div>

      {/* Toast Alert */}
      {toast && (
        <div className={`fixed bottom-6 right-6 z-50 p-4 rounded-lg shadow-lg flex items-center gap-3 animate-fade-in transition-all ${
          toast.type === 'success' ? 'bg-secondary text-on-secondary' :
          toast.type === 'error' ? 'bg-error text-on-error' :
          'bg-tertiary text-on-tertiary'
        }`}>
          <span className="material-symbols-outlined">
            {toast.type === 'success' ? 'check_circle' : toast.type === 'error' ? 'error' : 'info'}
          </span>
          <span className="text-label-md font-label-md">{toast.message}</span>
        </div>
      )}

      {/* Connection Warning Banner */}
      {supabaseConnected === false && (
        <div className="p-4 bg-error-container text-on-error-container rounded-xl border border-error/20 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shadow-sm">
          <div className="flex gap-3 items-start">
            <span className="material-symbols-outlined text-error text-2xl mt-0.5">warning</span>
            <div>
              <h4 className="font-semibold text-body-md text-on-error-container">Modo Sin Base de Datos Activo</h4>
              <p className="text-body-sm text-on-error-container/80 mt-0.5">
                No existe la tabla <code className="bg-error-container/80 px-1.5 py-0.5 rounded font-mono text-[13px]">public.administradores</code> en Supabase.
                Los cambios se guardarán en la memoria local (`localStorage`) de tu navegador de forma segura.
              </p>
            </div>
          </div>
          <button 
            onClick={() => setShowSQLHelper(!showSQLHelper)}
            className="flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 bg-error text-on-error hover:bg-error-container hover:text-on-error-container rounded-lg text-label-sm font-label-sm transition-all border border-transparent hover:border-error"
          >
            <span className="material-symbols-outlined text-[16px]">database</span>
            <span>{showSQLHelper ? 'Ocultar SQL' : '¿Cómo solucionarlo?'}</span>
          </button>
        </div>
      )}

      {/* SQL Helper Box */}
      {supabaseConnected === false && showSQLHelper && (
        <div className="p-6 bg-surface-container rounded-xl border border-surface-container-highest flex flex-col gap-4 shadow-sm animate-fade-in">
          <div>
            <h4 className="text-headline-md font-semibold text-on-surface">Crear tabla de Administradores en Supabase</h4>
            <p className="text-body-sm text-on-surface-variant mt-1">
              Ejecuta el siguiente script en el **SQL Editor** de tu consola de Supabase para registrar y persistir el usuario administrador en la base de datos remota:
            </p>
          </div>
          <div className="relative">
            <pre className="p-4 bg-surface-container-lowest text-on-surface border border-surface-container-highest rounded-lg text-body-sm overflow-x-auto font-mono select-all max-h-[250px] leading-relaxed">
              {SQL_MIGRATION_CODE}
            </pre>
            <button 
              onClick={handleCopySQL}
              className="absolute top-2 right-2 p-2 bg-surface-container hover:bg-surface-container-high text-on-surface-variant rounded-lg transition-colors border border-surface-container-highest flex items-center gap-1"
              title="Copiar código SQL"
            >
              <span className="material-symbols-outlined text-[18px]">{copied ? 'done' : 'content_copy'}</span>
              <span className="text-label-sm">{copied ? 'Copiado' : 'Copiar'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left Column: Visual Settings */}
        <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl p-6 shadow-sm flex flex-col items-center gap-6">
          <div className="text-center">
            <h3 className="text-label-md font-label-md text-on-surface-variant mb-1">VISTA PREVIA</h3>
            <p className="text-body-sm text-surface-dim">Así se verá tu perfil institucional</p>
          </div>

          {/* Avatar Preview */}
          <div className={`w-28 h-28 rounded-full ${form.color} flex items-center justify-center font-bold text-headline-xl border-4 border-surface-container shadow-inner transition-all duration-300 relative group`}>
            <span>{form.iniciales || 'AD'}</span>
            <div className="absolute inset-0 bg-black/40 rounded-full opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity cursor-pointer">
              <span className="material-symbols-outlined text-white text-3xl">photo_camera</span>
            </div>
          </div>

          <div className="text-center">
            <h4 className="text-headline-md font-semibold text-on-surface leading-tight">{form.nombre || 'Nombre del Administrador'}</h4>
            <p className="text-label-sm font-label-sm text-primary bg-primary/10 px-3 py-1 rounded-full mt-2 inline-block">
              {form.rol}
            </p>
          </div>

          {/* Avatar Color Selector */}
          <div className="w-full border-t border-surface-container-highest pt-4">
            <label className="text-label-sm font-label-sm text-on-surface-variant mb-3 block">Color del Avatar</label>
            <div className="grid grid-cols-3 gap-2">
              {COLOR_OPTIONS.map((opt) => (
                <button
                  key={opt.name}
                  type="button"
                  onClick={() => setForm(p => ({ ...p, color: opt.class }))}
                  className={`flex flex-col items-center gap-1.5 p-2 rounded-xl border text-center transition-all ${
                    form.color === opt.class 
                      ? 'border-primary bg-primary-fixed/20 shadow-sm' 
                      : 'border-surface-container-highest hover:bg-surface-container hover:border-surface-dim'
                  }`}
                >
                  <div className={`w-6 h-6 rounded-full ${opt.class} border border-black/10`} />
                  <span className="text-[10px] font-medium text-on-surface-variant truncate w-full">{opt.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Initials Input */}
          <div className="w-full border-t border-surface-container-highest pt-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-label-sm font-label-sm text-on-surface-variant" htmlFor="iniciales">
                Iniciales del Avatar (máx. 2 letras)
              </label>
              <input
                id="iniciales"
                type="text"
                maxLength={2}
                value={form.iniciales}
                onChange={e => setForm(p => ({ ...p, iniciales: e.target.value.toUpperCase() }))}
                className="w-full bg-surface-bright border border-surface-container-highest rounded-lg py-2 px-3 text-body-sm font-body-sm text-on-surface text-center focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 transition-all font-bold"
              />
            </div>
          </div>
        </div>

        {/* Right Column: Profile Form */}
        <div className="lg:col-span-2 bg-surface-container-lowest border border-surface-container-highest rounded-2xl p-6 shadow-sm">
          <div className="border-b border-surface-container-highest pb-4 mb-6">
            <h3 className="text-headline-md font-semibold text-on-surface">Datos de la Cuenta</h3>
            <p className="text-body-sm text-on-surface-variant mt-1">Completa los campos para actualizar la información de tu perfil.</p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* ID (DNI / Admin Code) */}
              <div className="flex flex-col gap-1.5">
                <label className="text-label-sm font-label-sm text-on-surface-variant" htmlFor="adminId">
                  Código de Identificación
                </label>
                <input
                  id="adminId"
                  type="text"
                  disabled
                  value="admin-1 (Principal)"
                  className="w-full bg-surface-container border border-surface-container-highest rounded-lg py-2.5 px-3 text-body-sm font-body-sm text-on-surface-variant cursor-not-allowed"
                />
              </div>

              {/* Rol/Cargo */}
              <div className="flex flex-col gap-1.5">
                <label className="text-label-sm font-label-sm text-on-surface-variant" htmlFor="rol">
                  Cargo Institucional
                </label>
                <div className="relative">
                  <select
                    id="rol"
                    value={form.rol}
                    onChange={e => setForm(p => ({ ...p, rol: e.target.value }))}
                    className="w-full bg-surface-bright border border-surface-container-highest rounded-lg py-2.5 pl-3 pr-8 text-body-sm font-body-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 transition-all cursor-pointer appearance-none"
                  >
                    <option value="Administrador">Administrador</option>
                    <option value="Director">Director(a)</option>
                    <option value="Sub-Director">Sub-Director(a)</option>
                    <option value="Secretario Académico">Secretario(a) Académico(a)</option>
                  </select>
                  <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[20px]">
                    arrow_drop_down
                  </span>
                </div>
              </div>

              {/* Nombre Completo */}
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <label className="text-label-sm font-label-sm text-on-surface-variant" htmlFor="nombre">
                  Nombre Completo *
                </label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">
                    person
                  </span>
                  <input
                    id="nombre"
                    type="text"
                    required
                    value={form.nombre}
                    onChange={e => handleNameChange(e.target.value)}
                    placeholder="Ej: Carlos Alberto Ríos Pérez"
                    className="w-full bg-surface-bright border border-surface-container-highest rounded-lg py-2.5 pl-10 pr-3 text-body-sm font-body-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 transition-all"
                  />
                </div>
              </div>

              {/* Correo Institucional */}
              <div className="flex flex-col gap-1.5">
                <label className="text-label-sm font-label-sm text-on-surface-variant" htmlFor="email">
                  Correo Electrónico *
                </label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">
                    mail
                  </span>
                  <input
                    id="email"
                    type="email"
                    required
                    value={form.email}
                    onChange={e => setForm(p => ({ ...p, email: e.target.value }))}
                    placeholder="ejemplo@iemc.edu.pe"
                    className="w-full bg-surface-bright border border-surface-container-highest rounded-lg py-2.5 pl-10 pr-3 text-body-sm font-body-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 transition-all"
                  />
                </div>
              </div>

              {/* Teléfono */}
              <div className="flex flex-col gap-1.5">
                <label className="text-label-sm font-label-sm text-on-surface-variant" htmlFor="telefono">
                  Teléfono de Contacto
                </label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">
                    call
                  </span>
                  <input
                    id="telefono"
                    type="text"
                    value={form.telefono}
                    onChange={e => setForm(p => ({ ...p, telefono: e.target.value }))}
                    placeholder="+51 987 654 321"
                    className="w-full bg-surface-bright border border-surface-container-highest rounded-lg py-2.5 pl-10 pr-3 text-body-sm font-body-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 transition-all"
                  />
                </div>
              </div>
            </div>

            {/* Password Section */}
            <div className="border-t border-surface-container-highest pt-5 mt-2">
              <h4 className="text-body-md font-semibold text-on-surface mb-3 flex items-center gap-2">
                <span className="material-symbols-outlined text-[20px] text-primary">lock</span>
                <span>Cambiar Contraseña</span>
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-label-sm font-label-sm text-on-surface-variant" htmlFor="newPassword">
                    Nueva Contraseña
                  </label>
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">
                      lock_open
                    </span>
                    <input
                      id="newPassword"
                      type="password"
                      value={newPassword}
                      onChange={e => setNewPassword(e.target.value)}
                      placeholder="Dejar en blanco para no cambiar"
                      className="w-full bg-surface-bright border border-surface-container-highest rounded-lg py-2.5 pl-10 pr-3 text-body-sm font-body-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 transition-all"
                    />
                  </div>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-label-sm font-label-sm text-on-surface-variant" htmlFor="confirmPassword">
                    Confirmar Nueva Contraseña
                  </label>
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">
                      gpp_good
                    </span>
                    <input
                      id="confirmPassword"
                      type="password"
                      value={confirmPassword}
                      onChange={e => setConfirmPassword(e.target.value)}
                      placeholder="Confirmar contraseña"
                      className="w-full bg-surface-bright border border-surface-container-highest rounded-lg py-2.5 pl-10 pr-3 text-body-sm font-body-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 transition-all"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-surface-container-highest">
              <button
                type="button"
                onClick={loadProfile}
                className="px-4 py-2 border border-outline-variant rounded-lg text-label-md font-label-md text-on-surface hover:bg-surface-container-low transition-colors"
              >
                Descartar Cambios
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 bg-primary text-on-primary rounded-lg hover:bg-surface-tint transition-all text-label-md font-label-md disabled:opacity-50 flex items-center gap-2 hover:scale-[1.01] active:scale-[0.99] shadow-sm cursor-pointer"
              >
                {saving ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-t-transparent border-on-primary" />
                    <span>Guardando...</span>
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-[18px]">save</span>
                    <span>Guardar Perfil</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
