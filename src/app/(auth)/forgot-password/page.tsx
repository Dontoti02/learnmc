"use client";

import { useState } from 'react';
import Link from 'next/link';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string; isSmtpDisabled?: boolean } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !email.includes('@')) return;

    try {
      setLoading(true);
      setResult(null);

      const res = await fetch('/api/auth/recover-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });

      const data = await res.json();
      if (data.success) {
        setResult({ success: true, message: data.message });
      } else {
        setResult({
          success: false,
          message: data.error || 'Ocurrió un error al procesar la solicitud.',
          isSmtpDisabled: data.isSmtpDisabled,
        });
      }
    } catch (err: any) {
      setResult({
        success: false,
        message: err.message || 'Error de conexión con el servidor.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-surface min-h-screen flex items-center justify-center p-container-padding font-body-md text-on-surface antialiased relative overflow-hidden">
      {/* Back to Home Button */}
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

      <div className="absolute inset-0 z-0 pointer-events-none flex items-center justify-center opacity-[0.03]">
        <span
          className="material-symbols-outlined text-on-surface"
          style={{ fontSize: '40rem', fontVariationSettings: "'FILL' 1" }}
        >
          lock_reset
        </span>
      </div>

      <main className="w-full max-w-[440px] bg-surface-container-lowest rounded-2xl elevation-1 border border-surface-container-highest z-10 p-8 sm:p-10 flex flex-col relative overflow-hidden shadow-lg">
        <div className="absolute top-0 left-0 w-full h-1.5 bg-primary" />

        <header className="flex flex-col items-center mb-6 text-center">
          <div className="w-16 h-16 bg-surface-container-low rounded-2xl flex items-center justify-center mb-4 border border-surface-container-highest shadow-sm">
            <span
              className="material-symbols-outlined text-3xl text-primary"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              lock_reset
            </span>
          </div>
          <h1 className="text-headline-md font-headline-md text-on-surface mb-2 font-bold tracking-tight">
            Recuperar Contraseña
          </h1>
          <p className="text-body-sm font-body-sm text-on-surface-variant">
            Ingresa tu correo institucional registrado y te enviaremos tus datos de acceso vía correo electrónico.
          </p>
        </header>

        {result && (
          <div className={`mb-5 p-4 rounded-xl border text-body-sm flex items-start gap-3 animate-in fade-in duration-200 ${
            result.success
              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800'
              : 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-800'
          }`}>
            <span className="material-symbols-outlined text-[22px] flex-shrink-0 mt-0.5">
              {result.success ? 'check_circle' : 'error'}
            </span>
            <div>
              <p className="font-semibold">{result.success ? '¡Correo Enviado!' : 'Atención'}</p>
              <p className="text-[13px] mt-0.5 opacity-90 leading-relaxed">{result.message}</p>
              {result.isSmtpDisabled && (
                <p className="text-[12px] mt-2 font-medium bg-rose-100/70 dark:bg-rose-900/50 p-2 rounded-lg">
                  💡 Administrador: Ingresa a tu panel de control &gt; <strong>Configuración</strong> para activar el servicio de correo saliente (SMTP).
                </p>
              )}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <label className="text-label-sm font-semibold text-on-surface-variant" htmlFor="email">
              Correo Institucional
            </label>
            <div className="relative">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">
                mail
              </span>
              <input
                id="email"
                name="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ej: tu.correo@iemc.edu.pe"
                className="w-full bg-surface-bright border border-surface-container-highest rounded-xl py-2.5 pl-10 pr-3 text-body-sm font-body-sm text-on-surface placeholder:text-surface-dim focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all font-mono"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-2 w-full bg-primary text-on-primary py-3 rounded-xl text-label-md font-semibold flex items-center justify-center gap-2 hover:bg-surface-tint transition-all active:scale-[0.98] disabled:opacity-50 shadow-sm cursor-pointer"
          >
            {loading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-2 border-on-primary border-t-transparent" />
                <span>Buscando y enviando...</span>
              </>
            ) : (
              <>
                <span>Enviar credenciales por correo</span>
                <span className="material-symbols-outlined text-[18px]">send</span>
              </>
            )}
          </button>
        </form>

        <div className="mt-6 text-center pt-4 border-t border-surface-container-highest flex flex-col items-center gap-2.5">
          <Link
            href="/login"
            className="text-label-sm font-semibold text-primary hover:underline transition-colors inline-flex items-center justify-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[16px]">arrow_back</span>
            Volver al inicio de sesión
          </Link>
          <Link
            href="/"
            className="text-label-sm text-on-surface-variant hover:text-primary transition-colors inline-flex items-center justify-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[16px]">home</span>
            Ir a la web principal del colegio
          </Link>
        </div>
      </main>
    </div>
  );
}
