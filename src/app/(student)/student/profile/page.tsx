"use client";

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

export default function StudentProfilePage() {
  const [student, setStudent] = useState<any>(null);
  const [form, setForm] = useState({
    nombre: '',
    email: '',
    telefono: '',
    grado: '',
    seccion: '',
    dni: '',
  });
  const [extraInfo, setExtraInfo] = useState({
    promedio: '—',
    asistencia: '—',
    cursos: 0,
  });
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' | 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const loadProfile = async (id: string) => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('estudiantes')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (!error && data) {
        setForm({
          nombre: data.nombre || '',
          email: data.email || '',
          telefono: data.telefono || '',
          grado: data.grado || '',
          seccion: data.seccion || '',
          dni: data.id || id,
        });
      }

      // Load academic statistics
      const [gradesRes, attendanceRes] = await Promise.all([
        supabase.from('calificaciones').select('promedio').eq('estudiante_id', id),
        supabase.from('asistencia').select('estado').eq('estudiante_id', id),
      ]);

      if (gradesRes.data && gradesRes.data.length > 0) {
        const allGrades = gradesRes.data.map(g => g.promedio).filter(p => p !== null) as number[];
        if (allGrades.length > 0) {
          const avg = (allGrades.reduce((a, b) => a + b, 0) / allGrades.length).toFixed(1);
          setExtraInfo(prev => ({ ...prev, promedio: avg, cursos: allGrades.length }));
        }
      }

      if (attendanceRes.data && attendanceRes.data.length > 0) {
        const total = attendanceRes.data.length;
        const present = attendanceRes.data.filter(a => a.estado === 'P' || a.estado === 'T').length;
        const pct = Math.round((present / total) * 100);
        setExtraInfo(prev => ({ ...prev, asistencia: `${pct}%` }));
      }
    } catch (err) {
      console.error('Error cargando perfil del estudiante:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    document.title = 'Mi Perfil | Portal Estudiantil';
    const raw = localStorage.getItem('session_user');
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed.role !== 'student') {
          window.location.href = '/login';
          return;
        }
        setStudent(parsed);
        loadProfile(parsed.id);
      } catch {
        setLoading(false);
      }
    } else {
      window.location.href = '/login';
    }
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!student?.id) return;

    setSaving(true);
    try {
      const { error } = await supabase
        .from('estudiantes')
        .update({
          nombre: form.nombre,
          email: form.email,
          telefono: form.telefono,
        })
        .eq('id', student.id);

      if (error) throw error;

      // Update localStorage
      const updatedSession = { ...student, nombre: form.nombre, email: form.email };
      localStorage.setItem('session_user', JSON.stringify(updatedSession));
      setStudent(updatedSession);
      showToast('Perfil actualizado correctamente.', 'success');
    } catch (err: any) {
      showToast('Error al guardar: ' + (err.message || 'Inténtalo de nuevo.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const getInitials = (name: string) => {
    if (!name) return 'E';
    const parts = name.split(' ').filter(Boolean);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return parts[0]?.[0]?.toUpperCase() || 'E';
  };

  const gradeColor = (g: string) => {
    const n = parseFloat(g);
    if (isNaN(n)) return 'text-on-surface-variant';
    if (n >= 18) return 'text-secondary';
    if (n >= 14) return 'text-tertiary';
    if (n >= 11) return 'text-primary';
    return 'text-error';
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-primary" />
        <span className="text-body-md text-on-surface-variant">Cargando perfil...</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-section-gap max-w-max-content-width w-full mx-auto">
      {/* Toast */}
      {toast && (
        <div className={`fixed top-6 right-6 z-[9999] px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 text-body-sm font-medium animate-in slide-in-from-right duration-300 ${
          toast.type === 'success' ? 'bg-secondary-container text-on-secondary-container' :
          toast.type === 'error' ? 'bg-error-container text-on-error-container' :
          'bg-surface-container-highest text-on-surface'
        }`}>
          <span className="material-symbols-outlined text-[20px]">
            {toast.type === 'success' ? 'check_circle' : toast.type === 'error' ? 'error' : 'info'}
          </span>
          {toast.message}
        </div>
      )}

      {/* Header */}
      <div>
        <h2 className="text-headline-lg font-headline-lg text-on-surface mb-1">Mi Perfil</h2>
        <p className="text-body-md text-on-surface-variant">Tu información académica y datos de contacto.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter">
        {/* Profile Card */}
        <div className="flex flex-col gap-gutter">
          {/* Avatar Card */}
          <div className="bg-surface-container-lowest rounded-2xl border border-surface-container-highest p-6 elevation-1 flex flex-col items-center gap-4 text-center">
            <div className="w-24 h-24 rounded-2xl bg-primary flex items-center justify-center text-on-primary font-bold text-3xl shadow-lg">
              {getInitials(form.nombre)}
            </div>
            <div>
              <p className="text-headline-sm font-headline-sm text-on-surface">{form.nombre || 'Sin nombre'}</p>
              <p className="text-body-sm text-on-surface-variant mt-0.5">{form.email || 'Sin email'}</p>
              <span className="inline-block mt-2 text-label-sm px-3 py-1 rounded-full bg-secondary/10 text-secondary font-semibold">Estudiante</span>
            </div>
            <div className="w-full border-t border-surface-container-highest pt-4 mt-1 space-y-2.5">
              <div className="flex items-center gap-2 text-body-sm text-on-surface-variant">
                <span className="material-symbols-outlined text-[18px] text-primary">school</span>
                <span>{form.grado ? `${form.grado} Grado — Sección ${form.seccion}` : 'Sin grado asignado'}</span>
              </div>
              <div className="flex items-center gap-2 text-body-sm text-on-surface-variant">
                <span className="material-symbols-outlined text-[18px] text-primary">badge</span>
                <span>DNI: {form.dni}</span>
              </div>
            </div>
          </div>

          {/* Stats Card */}
          <div className="bg-surface-container-lowest rounded-2xl border border-surface-container-highest p-5 elevation-1">
            <h4 className="text-label-md font-label-md text-on-surface-variant mb-3 uppercase tracking-wider">Estadísticas</h4>
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[18px] text-tertiary">bar_chart</span>
                  <span className="text-body-sm text-on-surface-variant">Promedio General</span>
                </div>
                <span className={`text-body-sm font-bold ${gradeColor(extraInfo.promedio)}`}>{extraInfo.promedio}</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[18px] text-secondary">event_available</span>
                  <span className="text-body-sm text-on-surface-variant">Asistencia</span>
                </div>
                <span className="text-body-sm font-bold text-secondary">{extraInfo.asistencia}</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[18px] text-primary">menu_book</span>
                  <span className="text-body-sm text-on-surface-variant">Cursos registrados</span>
                </div>
                <span className="text-body-sm font-bold text-on-surface">{extraInfo.cursos}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Edit Form */}
        <div className="md:col-span-2 bg-surface-container-lowest rounded-2xl border border-surface-container-highest p-6 elevation-1">
          <h3 className="text-headline-md font-headline-md text-on-surface mb-1">Editar Información</h3>
          <p className="text-body-sm text-on-surface-variant mb-6">Puedes actualizar tu correo y teléfono de contacto.</p>

          <form onSubmit={handleSave} className="flex flex-col gap-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {/* Read-only fields */}
              <div>
                <label className="block text-label-md font-label-md text-on-surface-variant mb-1.5">Nombre Completo</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 material-symbols-outlined text-[18px] text-on-surface-variant">person</span>
                  <input
                    type="text"
                    value={form.nombre}
                    onChange={e => setForm(f => ({ ...f, nombre: e.target.value }))}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-surface-container border border-surface-container-highest focus:outline-none focus:ring-2 focus:ring-primary/40 text-body-md text-on-surface"
                    placeholder="Tu nombre completo"
                  />
                </div>
              </div>

              <div>
                <label className="block text-label-md font-label-md text-on-surface-variant mb-1.5">DNI</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 material-symbols-outlined text-[18px] text-on-surface-variant">badge</span>
                  <input
                    type="text"
                    value={form.dni}
                    readOnly
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-surface-container-high border border-surface-container-highest text-body-md text-on-surface-variant cursor-not-allowed opacity-70"
                  />
                </div>
                <p className="text-[11px] text-on-surface-variant mt-1">El DNI no puede modificarse.</p>
              </div>

              <div>
                <label className="block text-label-md font-label-md text-on-surface-variant mb-1.5">Correo Electrónico</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 material-symbols-outlined text-[18px] text-on-surface-variant">email</span>
                  <input
                    type="email"
                    value={form.email}
                    onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-surface-container border border-surface-container-highest focus:outline-none focus:ring-2 focus:ring-primary/40 text-body-md text-on-surface"
                    placeholder="tu@email.com"
                  />
                </div>
              </div>

              <div>
                <label className="block text-label-md font-label-md text-on-surface-variant mb-1.5">Teléfono</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 material-symbols-outlined text-[18px] text-on-surface-variant">phone</span>
                  <input
                    type="tel"
                    value={form.telefono}
                    onChange={e => setForm(f => ({ ...f, telefono: e.target.value }))}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-surface-container border border-surface-container-highest focus:outline-none focus:ring-2 focus:ring-primary/40 text-body-md text-on-surface"
                    placeholder="+51 999 000 000"
                  />
                </div>
              </div>

              <div>
                <label className="block text-label-md font-label-md text-on-surface-variant mb-1.5">Grado</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 material-symbols-outlined text-[18px] text-on-surface-variant">school</span>
                  <input
                    type="text"
                    value={form.grado}
                    readOnly
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-surface-container-high border border-surface-container-highest text-body-md text-on-surface-variant cursor-not-allowed opacity-70"
                  />
                </div>
                <p className="text-[11px] text-on-surface-variant mt-1">Asignado por administración.</p>
              </div>

              <div>
                <label className="block text-label-md font-label-md text-on-surface-variant mb-1.5">Sección</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 material-symbols-outlined text-[18px] text-on-surface-variant">groups</span>
                  <input
                    type="text"
                    value={form.seccion}
                    readOnly
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-surface-container-high border border-surface-container-highest text-body-md text-on-surface-variant cursor-not-allowed opacity-70"
                  />
                </div>
                <p className="text-[11px] text-on-surface-variant mt-1">Asignada por administración.</p>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-surface-container-highest mt-2">
              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-2 px-6 py-2.5 bg-primary text-on-primary rounded-xl hover:bg-primary/80 transition-all font-semibold shadow-md disabled:opacity-50 cursor-pointer"
              >
                {saving ? (
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-on-primary border-t-transparent" />
                ) : (
                  <span className="material-symbols-outlined text-[20px]">save</span>
                )}
                <span>{saving ? 'Guardando...' : 'Guardar Cambios'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
