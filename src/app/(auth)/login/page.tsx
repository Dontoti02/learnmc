'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { useInstitutionConfig } from '@/lib/useInstitution';

export default function LoginPage() {
  const router = useRouter();
  const { config: institution } = useInstitutionConfig();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = `Inicio de Sesión | ${institution.nombre_corto || 'Portal Académico'}`;
  }, [institution.nombre_corto]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !password) {
      setError('Por favor, ingresa tus credenciales.');
      return;
    }

    setLoading(true);
    setError('');

    const normalizedUser = username.trim().toLowerCase();

    try {
      // 1. Check Admin Credentials
      if (normalizedUser === 'admin' || normalizedUser === 'admin@iemc.edu.pe') {
        let adminName = 'Dr. Administrador';
        let adminColor = 'bg-primary-fixed text-primary';
        let adminInitials = 'AD';
        let adminPass = 'admin123'; // Default fallback
        let isMatch = false;

        try {
          // Attempt to get credentials from Supabase
          const { data, error } = await supabase
            .from('administradores')
            .select('*')
            .eq('id', 'admin-1')
            .single();
          if (data && !error) {
            adminName = data.nombre;
            adminColor = data.color || adminColor;
            adminInitials = data.iniciales || adminInitials;
            adminPass = data.contrasena || adminPass;
          }
        } catch (e) {}

        // Fallback to localStorage if offline or not in DB
        if (typeof window !== 'undefined') {
          const cached = localStorage.getItem('admin_profile');
          if (cached) {
            try {
              const parsed = JSON.parse(cached);
              if (parsed.contrasena) {
                adminPass = parsed.contrasena;
              }
            } catch (e) {}
          }
        }

        // Allow 'admin' (emergency backup) or the configured password
        if (password === 'admin' || password === adminPass) {
          isMatch = true;
        }

        if (isMatch) {
          const adminSession = { nombre: adminName, color: adminColor, iniciales: adminInitials, role: 'admin' };
          localStorage.setItem('session_user', JSON.stringify(adminSession));
          localStorage.setItem('session_role', 'admin');
          window.dispatchEvent(new Event('session_updated'));
          router.push('/admin');
          return;
        }
      }

      // 2. Check Students Table in Supabase
      const { data: student, error: studentErr } = await supabase
        .from('estudiantes')
        .select('*')
        .eq('email', normalizedUser)
        .maybeSingle();

      if (student && !studentErr) {
        const expectedPassword = student.contrasena || student.id;
        if (password === expectedPassword) {
          localStorage.setItem('session_user', JSON.stringify({
            id: student.id,
            nombre: student.nombre,
            email: student.email,
            grado: student.grado,
            seccion: student.seccion,
            iniciales: student.iniciales || student.nombre.slice(0, 2).toUpperCase(),
            color: student.color || 'bg-primary-container text-on-primary',
            role: 'student'
          }));
          localStorage.setItem('session_role', 'student');
          window.dispatchEvent(new Event('session_updated'));
          router.push('/student');
          return;
        }
      }

      // 3. Check Teachers Table in Supabase
      const { data: teacher, error: teacherErr } = await supabase
        .from('docentes')
        .select('*')
        .eq('email', normalizedUser)
        .maybeSingle();

      if (teacher && !teacherErr) {
        const expectedPassword = teacher.contrasena || teacher.id;
        if (password === expectedPassword) {
          localStorage.setItem('session_user', JSON.stringify({
            id: teacher.id,
            nombre: teacher.nombre,
            email: teacher.email,
            departamento: teacher.departamento,
            cursos: teacher.cursos,
            role: 'teacher'
          }));
          localStorage.setItem('session_role', 'teacher');
          window.dispatchEvent(new Event('session_updated'));
          router.push('/teacher');
          return;
        }
      }

      // 4. Invalid credentials
      setError('Credenciales incorrectas. Verifica tu correo y contraseña.');
    } catch (err: any) {
      console.error('Error de autenticación:', err);
      setError('Error al procesar el inicio de sesión. Inténtalo de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  const isSplitLayout = institution.banner_login_posicion === 'split';

  return (
    <div className={`min-h-screen flex items-center justify-center font-body-md text-on-surface antialiased relative overflow-hidden ${
      isSplitLayout ? 'bg-surface p-4 sm:p-6 lg:p-8' : 'p-4'
    }`}>
      {/* Back to Landing Page Button */}
      <Link
        href="/"
        className="fixed top-5 left-5 z-30 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-surface-container-lowest/90 hover:bg-surface-container-lowest backdrop-blur-md border border-surface-container-highest text-on-surface hover:text-primary text-body-sm font-semibold shadow-md hover:shadow-lg transition-all group cursor-pointer"
        title="Volver a la página principal"
      >
        <span className="material-symbols-outlined text-[18px] text-primary group-hover:-translate-x-1 transition-transform">
          arrow_back
        </span>
        <span>Volver al inicio</span>
      </Link>
      {/* Background for Full Overlay Mode */}
      {!isSplitLayout && institution.banner_login_url && (
        <>
          <img
            src={institution.banner_login_url}
            alt=""
            className="absolute inset-0 w-full h-full object-cover z-0"
          />
          <div className="absolute inset-0 bg-black/60 backdrop-blur-[3px] z-0" />
        </>
      )}

      {/* Decorative SVG for Split / Normal Mode */}
      {isSplitLayout && (
        <div className="absolute inset-0 z-0 pointer-events-none flex items-center justify-center opacity-[0.03]">
          <span
            className="material-symbols-outlined text-on-surface"
            style={{ fontSize: '40rem', fontVariationSettings: "'FILL' 1" }}
          >
            local_library
          </span>
        </div>
      )}

      {/* Main Container */}
      <main className={`w-full z-10 overflow-hidden shadow-2xl transition-all ${
        isSplitLayout
          ? 'max-w-4xl bg-surface-container-lowest rounded-3xl border border-surface-container-highest grid grid-cols-1 md:grid-cols-12'
          : 'max-w-[440px] bg-surface-container-lowest/95 backdrop-blur-md rounded-2xl border border-white/20 p-8 sm:p-10 flex flex-col relative'
      }`}>
        {/* Split Left Column: Institutional Hero Banner */}
        {isSplitLayout && (
          <div className="hidden md:flex md:col-span-5 relative overflow-hidden bg-emerald-950 flex-col justify-between p-8 text-white">
            {institution.banner_login_url ? (
              <img
                src={institution.banner_login_url}
                alt={institution.nombre}
                className="absolute inset-0 w-full h-full object-cover opacity-50 transition-transform duration-700 hover:scale-105"
              />
            ) : null}
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/20" />

            {/* Top Logo Badge */}
            <div className="relative z-10 flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-white/10 backdrop-blur-md p-1.5 flex items-center justify-center border border-white/20 shadow-md">
                {institution.logo_url ? (
                  <img src={institution.logo_url} alt="Logo" className="w-full h-full object-contain" />
                ) : (
                  <span className="material-symbols-outlined text-2xl text-white">school</span>
                )}
              </div>
              <div>
                <p className="font-bold text-body-md leading-tight tracking-wide">{institution.siglas || 'IEMC'}</p>
                <p className="text-[12px] opacity-80">Portal Académico</p>
              </div>
            </div>

            {/* Bottom Slogan & Identity */}
            <div className="relative z-10 space-y-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider bg-primary/80 text-white px-2.5 py-1 rounded-full">
                Educación y Excelencia
              </span>
              <h2 className="text-headline-md font-bold leading-tight drop-shadow-md">
                {institution.nombre}
              </h2>
              <p className="text-body-sm opacity-90 leading-relaxed drop-shadow">
                {institution.lema || 'Acceso a notas, asistencias, biblioteca y gestión académica en tiempo real.'}
              </p>
            </div>
          </div>
        )}

        {/* Right / Main Form Column */}
        <div className={`flex flex-col justify-center ${isSplitLayout ? 'md:col-span-7 p-8 sm:p-10' : ''}`}>
          {/* Accent line for overlay mode */}
          {!isSplitLayout && <div className="absolute top-0 left-0 w-full h-1.5 bg-primary rounded-t-2xl" />}

          {/* Header / Branding */}
          <header className="flex flex-col items-center mb-6 text-center">
            <div className="w-16 h-16 bg-surface-container-low rounded-2xl flex items-center justify-center mb-3.5 border border-surface-container-highest p-2 shadow-sm">
              {institution.logo_url ? (
                <img src={institution.logo_url} alt="Logo" className="w-full h-full object-contain" />
              ) : (
                <span className="material-symbols-outlined text-3xl text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>
                  school
                </span>
              )}
            </div>
            <h1 className="text-headline-md font-headline-md text-on-surface font-bold tracking-tight">
              {institution.nombre}
            </h1>
            <p className="text-body-sm font-body-sm text-on-surface-variant mt-0.5">
              {institution.lema || 'Portal de Gestión Académica'}
            </p>
          </header>

          {/* Error Alert */}
          {error && (
            <div className="mb-5 p-3.5 bg-error-container text-on-error-container border border-error/15 rounded-xl text-body-sm flex items-start gap-2.5 animate-in fade-in duration-200">
              <span className="material-symbols-outlined text-[20px] text-error flex-shrink-0 mt-0.5">error</span>
              <span>{error}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleLogin} className="flex flex-col gap-4">
            {/* Username */}
            <div className="flex flex-col gap-1.5">
              <label className="text-label-sm font-semibold text-on-surface-variant" htmlFor="username">
                Correo Institucional
              </label>
              <div className="relative">
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">
                  person
                </span>
                <input
                  id="username"
                  name="username"
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="ej: correo@iemc.edu.pe"
                  className="w-full bg-surface-bright border border-surface-container-highest rounded-xl py-2.5 pl-10 pr-3 text-body-sm font-body-sm text-on-surface placeholder:text-surface-dim focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all font-mono"
                />
              </div>
            </div>

            {/* Password */}
            <div className="flex flex-col gap-1.5">
              <label className="text-label-sm font-semibold text-on-surface-variant" htmlFor="password">
                Contraseña
              </label>
              <div className="relative">
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">
                  lock
                </span>
                <input
                  id="password"
                  name="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-surface-bright border border-surface-container-highest rounded-xl py-2.5 pl-10 pr-3 text-body-sm font-body-sm text-on-surface placeholder:text-surface-dim focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all font-mono"
                />
              </div>
            </div>

            {/* Remember me + Forgot Password Link */}
            <div className="flex items-center justify-between mt-0.5">
              <label className="flex items-center gap-2 cursor-pointer group">
                <input
                  type="checkbox"
                  className="rounded-[4px] border-surface-container-highest text-primary focus:ring-primary/20 focus:ring-offset-0 bg-surface-bright w-4 h-4 transition-colors cursor-pointer"
                />
                <span className="text-body-sm text-on-surface-variant group-hover:text-on-surface transition-colors">
                  Recordarme
                </span>
              </label>
              <Link
                href="/forgot-password"
                className="text-label-sm font-semibold text-primary hover:underline transition-colors"
              >
                ¿Olvidaste tu contraseña?
              </Link>
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="mt-2 w-full bg-primary text-on-primary py-3 rounded-xl text-label-md font-semibold flex items-center justify-center gap-2 hover:bg-surface-tint transition-all active:scale-[0.98] disabled:opacity-50 shadow-sm cursor-pointer"
            >
              {loading ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-t-transparent border-on-primary" />
                  <span>Ingresando al sistema...</span>
                </>
              ) : (
                <>
                  <span>Iniciar Sesión</span>
                  <span className="material-symbols-outlined text-[18px]">login</span>
                </>
              )}
            </button>
          </form>

          {/* Footer */}
          <footer className="mt-6 pt-4 text-center border-t border-surface-container-highest flex flex-col items-center gap-2">
            <Link
              href="/"
              className="text-label-sm font-semibold text-primary hover:underline inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <span className="material-symbols-outlined text-[16px]">arrow_back</span>
              <span>Volver a la página principal</span>
            </Link>
            <p className="text-[11px] text-on-surface-variant">
              Acceso institucional exclusivo para personal y estudiantes de {institution.nombre_corto || 'la institución'}.
            </p>
          </footer>
        </div>
      </main>
    </div>
  );
}
