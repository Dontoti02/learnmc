'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = 'Inicio de Sesión | Portal Académico Miguel Cortés';
  }, []);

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
        // Verify Password (fallback is student.id just in case, but usually contrasena is set)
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
        // Verify Password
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

      // 4. If credentials don't match
      setError('Credenciales incorrectas. Verifica tu correo y contraseña.');
    } catch (err: any) {
      console.error('Error durante el inicio de sesión:', err);
      setError('Ocurrió un error inesperado al conectar con el servidor.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-surface min-h-screen flex items-center justify-center p-container-padding font-body-md text-on-surface antialiased relative overflow-hidden">
      {/* Decorative Background Element */}
      <div className="absolute inset-0 z-0 pointer-events-none flex items-center justify-center opacity-[0.03]">
        <span
          className="material-symbols-outlined text-on-surface"
          style={{ fontSize: '40rem', fontVariationSettings: "'FILL' 1" }}
        >
          local_library
        </span>
      </div>

      {/* Login Card */}
      <main className="w-full max-w-[420px] bg-surface-container-lowest rounded-xl elevation-1 border border-surface-container-highest z-10 p-8 sm:p-10 flex flex-col relative overflow-hidden">
        {/* Top accent line */}
        <div className="absolute top-0 left-0 w-full h-1 bg-primary" />

        {/* Header / Branding */}
        <header className="flex flex-col items-center mb-8 text-center">
          <div className="w-16 h-16 bg-surface-container-low rounded-full flex items-center justify-center mb-4 border border-surface-container-highest">
            <span
              className="material-symbols-outlined text-3xl text-primary"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              school
            </span>
          </div>
          <h1 className="text-headline-md font-headline-md text-on-surface mb-2 tracking-tight">
            I.E. Teniente Miguel Cortés del Castillo
          </h1>
          <p className="text-body-sm font-body-sm text-on-surface-variant">Portal de Gestión Académica</p>
        </header>

        {/* Error Alert */}
        {error && (
          <div className="mb-5 p-3 bg-error-container text-on-error-container border border-error/15 rounded-lg text-body-sm flex items-start gap-2.5 animate-in fade-in duration-200">
            <span className="material-symbols-outlined text-[20px] text-error flex-shrink-0 mt-0.5">error</span>
            <span>{error}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleLogin} className="flex flex-col gap-5">
          {/* Username */}
          <div className="flex flex-col gap-1.5">
            <label className="text-label-sm font-label-sm text-on-surface-variant" htmlFor="username">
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
                placeholder="correo@iemc.edu.pe"
                className="w-full bg-surface-bright border border-surface-container-highest rounded-DEFAULT py-2.5 pl-10 pr-3 text-body-sm font-body-sm text-on-surface placeholder:text-surface-dim focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all text-on-surface bg-surface"
              />
            </div>
          </div>

          {/* Password */}
          <div className="flex flex-col gap-1.5">
            <label className="text-label-sm font-label-sm text-on-surface-variant" htmlFor="password">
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
                className="w-full bg-surface-bright border border-surface-container-highest rounded-DEFAULT py-2.5 pl-10 pr-3 text-body-sm font-body-sm text-on-surface placeholder:text-surface-dim focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all text-on-surface bg-surface"
              />
            </div>
          </div>

          {/* Remember me + Forgot */}
          <div className="flex items-center justify-between mt-1">
            <label className="flex items-center gap-2 cursor-pointer group">
              <input
                type="checkbox"
                className="rounded-[4px] border-surface-container-highest text-primary focus:ring-primary/20 focus:ring-offset-0 bg-surface-bright w-4 h-4 transition-colors"
              />
              <span className="text-body-sm font-body-sm text-on-surface-variant group-hover:text-on-surface transition-colors">
                Recordarme
              </span>
            </label>
            <a
              href="#"
              onClick={(e) => {
                e.preventDefault();
                alert('Contacta al departamento académico o administrativo para restablecer tu contraseña.');
              }}
              className="text-label-sm font-label-sm text-primary hover:text-on-primary-fixed-variant transition-colors"
            >
              ¿Olvidaste tu contraseña?
            </a>
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={loading}
            className="mt-4 w-full bg-primary text-on-primary py-3 rounded-DEFAULT text-label-md font-label-md flex items-center justify-center gap-2 hover:bg-on-primary-fixed-variant focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 focus:ring-offset-surface-container-lowest transition-all active:scale-[0.98] disabled:opacity-50 cursor-pointer"
          >
            {loading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-2 border-t-transparent border-on-primary" />
                <span>Ingresando...</span>
              </>
            ) : (
              <>
                <span>Ingresar</span>
                <span className="material-symbols-outlined text-[18px]">login</span>
              </>
            )}
          </button>
        </form>

        {/* Footer */}
        <footer className="mt-5 pt-3 text-center">
          <p className="text-[11px] font-label-sm text-surface-dim">
            Acceso restringido a estudiantes y personal de la I.E. Teniente Miguel Cortés del Castillo.
          </p>
        </footer>
      </main>
    </div>
  );
}
