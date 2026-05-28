import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Recuperar Contraseña | Portal Académico Miguel Cortés',
};

export default function ForgotPasswordPage() {
  return (
    <div className="bg-surface min-h-screen flex items-center justify-center p-container-padding font-body-md text-on-surface antialiased relative overflow-hidden">
      <div className="absolute inset-0 z-0 pointer-events-none flex items-center justify-center opacity-[0.03]">
        <span
          className="material-symbols-outlined text-on-surface"
          style={{ fontSize: '40rem', fontVariationSettings: "'FILL' 1" }}
        >
          lock_reset
        </span>
      </div>

      <main className="w-full max-w-[420px] bg-surface-container-lowest rounded-xl elevation-1 border border-surface-container-highest z-10 p-8 sm:p-10 flex flex-col relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-1 bg-primary" />

        <header className="flex flex-col items-center mb-8 text-center">
          <div className="w-16 h-16 bg-surface-container-low rounded-full flex items-center justify-center mb-4 border border-surface-container-highest">
            <span
              className="material-symbols-outlined text-3xl text-primary"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              lock_reset
            </span>
          </div>
          <h1 className="text-headline-md font-headline-md text-on-surface mb-2 tracking-tight">
            Recuperar Contraseña
          </h1>
          <p className="text-body-sm font-body-sm text-on-surface-variant">
            Ingresa tu correo institucional y te enviaremos las instrucciones para restablecer tu contraseña.
          </p>
        </header>

        <form className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <label className="text-label-sm font-label-sm text-on-surface-variant" htmlFor="email">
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
                placeholder="tu.correo@miguel-cortes.edu.pe"
                className="w-full bg-surface-bright border border-surface-container-highest rounded-DEFAULT py-2.5 pl-10 pr-3 text-body-sm font-body-sm text-on-surface placeholder:text-surface-dim focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
              />
            </div>
          </div>

          <button
            type="submit"
            className="mt-2 w-full bg-primary text-on-primary py-3 rounded-DEFAULT text-label-md font-label-md flex items-center justify-center gap-2 hover:bg-on-primary-fixed-variant transition-all active:scale-[0.98]"
          >
            <span>Enviar instrucciones</span>
            <span className="material-symbols-outlined text-[18px]">send</span>
          </button>
        </form>

        <div className="mt-6 text-center">
          <Link
            href="/login"
            className="text-label-sm font-label-sm text-primary hover:text-on-primary-fixed-variant transition-colors flex items-center justify-center gap-1"
          >
            <span className="material-symbols-outlined text-[16px]">arrow_back</span>
            Volver al inicio de sesión
          </Link>
        </div>
      </main>
    </div>
  );
}
