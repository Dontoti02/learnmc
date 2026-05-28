import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Dashboard | Estudiante' };

export default function StudentDashboardPage() {
  return (
    <div className="flex flex-col gap-section-gap max-w-max-content-width w-full mx-auto">
      {/* Welcome */}
      <div className="flex justify-between items-end flex-wrap gap-4">
        <div>
          <h2 className="text-headline-lg font-headline-lg text-on-surface mb-1">¡Hola, Estudiante!</h2>
          <p className="text-body-md font-body-md text-on-surface-variant">4° Grado — Sección B · Año Académico 2024</p>
        </div>
        <div className="text-label-sm font-label-sm text-on-surface-variant bg-surface-container-low px-3 py-1 rounded-full flex items-center gap-2 border border-surface-container-highest">
          <span className="material-symbols-outlined text-[14px]">calendar_today</span>
          Martes, 12 de Noviembre 2024
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter">
        {[
          { label: 'Promedio General', value: '16.2', icon: 'bar_chart', color: 'text-tertiary', trend: 'Buen rendimiento' },
          { label: '% Asistencia', value: '96%', icon: 'event_available', color: 'text-secondary', trend: 'Excelente' },
          { label: 'Tareas Pendientes', value: '3', icon: 'assignment', color: 'text-error', trend: '1 vence hoy' },
          { label: 'Libros Leídos', value: '8', icon: 'menu_book', color: 'text-tertiary', trend: 'Este bimestre' },
        ].map(k => (
          <div key={k.label} className="bg-surface-container-lowest rounded-lg p-4 border border-surface-container-highest elevation-1 hover:shadow-md transition-shadow">
            <div className="flex justify-between items-start mb-4">
              <span className="text-label-sm font-label-sm text-on-surface-variant uppercase tracking-wider">{k.label}</span>
              <span className={`material-symbols-outlined ${k.color}`} style={{ fontVariationSettings: "'FILL' 1" }}>{k.icon}</span>
            </div>
            <span className={`text-headline-xl font-headline-xl ${k.color}`}>{k.value}</span>
            <p className="text-label-sm text-on-surface-variant mt-1">{k.trend}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter">
        {/* Grades summary */}
        <div className="md:col-span-8 bg-surface-container-lowest rounded-lg border border-surface-container-highest p-6 elevation-1">
          <div className="flex justify-between items-center mb-5">
            <h3 className="text-headline-md font-headline-md text-on-surface">Mis Calificaciones — 3er Bimestre</h3>
            <Link href="/student/grades" className="text-label-sm text-primary hover:underline flex items-center gap-1">
              Ver todo <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
            </Link>
          </div>
          <div className="space-y-4">
            {[
              { subject: 'Matemática', teacher: 'Prof. García López', grade: 18, max: 20 },
              { subject: 'Literatura', teacher: 'Prof. Ramirez Vega', grade: 16, max: 20 },
              { subject: 'Historia', teacher: 'Prof. Paredes Torres', grade: 15, max: 20 },
              { subject: 'Ciencias', teacher: 'Prof. Mendoza Paz', grade: 17, max: 20 },
              { subject: 'Inglés', teacher: 'Prof. Torres Quispe', grade: 14, max: 20 },
            ].map(s => (
              <div key={s.subject} className="flex items-center gap-4">
                <div className="min-w-[120px]">
                  <p className="text-body-sm font-label-md text-on-surface">{s.subject}</p>
                  <p className="text-label-sm text-on-surface-variant truncate">{s.teacher}</p>
                </div>
                <div className="flex-1 h-2 bg-surface-container-highest rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${s.grade >= 18 ? 'bg-secondary' : s.grade >= 14 ? 'bg-tertiary' : 'bg-error'}`}
                    style={{ width: `${(s.grade / s.max) * 100}%` }}
                  />
                </div>
                <span className={`text-body-sm font-semibold w-8 text-right ${s.grade >= 18 ? 'text-secondary' : s.grade >= 14 ? 'text-tertiary' : 'text-error'}`}>{s.grade}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right column */}
        <div className="md:col-span-4 flex flex-col gap-gutter">
          {/* Pending tasks */}
          <div className="bg-surface-container-lowest rounded-lg border border-surface-container-highest p-6 elevation-1">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-headline-md font-headline-md text-on-surface">Mis Tareas</h3>
              <Link href="/student/tasks" className="text-label-sm text-primary hover:underline">Ver todo</Link>
            </div>
            <div className="space-y-3">
              {[
                { title: 'Ecuaciones Cuadráticas', subject: 'Matemática', due: 'Hoy', urgent: true },
                { title: 'Ensayo: Independencia', subject: 'Historia', due: 'Mañana', urgent: false },
                { title: 'Lab. Química', subject: 'Ciencias', due: 'Jueves', urgent: false },
              ].map((t, i) => (
                <div key={i} className={`p-3 rounded-lg border ${t.urgent ? 'bg-error-container/30 border-error/20' : 'bg-surface-container border-surface-container-highest'}`}>
                  <p className={`text-body-sm font-label-md ${t.urgent ? 'text-error' : 'text-on-surface'}`}>{t.title}</p>
                  <div className="flex justify-between mt-1">
                    <span className="text-label-sm text-on-surface-variant">{t.subject}</span>
                    <span className={`text-label-sm ${t.urgent ? 'text-error font-semibold' : 'text-on-surface-variant'}`}>{t.due}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Quick links */}
          <div className="bg-surface-container-lowest rounded-lg border border-surface-container-highest p-6 elevation-1">
            <h3 className="text-headline-md font-headline-md text-on-surface mb-4">Acceso Rápido</h3>
            <div className="flex flex-col gap-2">
              {[
                { label: 'Ver mi Asistencia', href: '/student/attendance', icon: 'event_available', color: 'text-secondary' },
                { label: 'Mis Calificaciones', href: '/student/grades', icon: 'bar_chart', color: 'text-tertiary' },
                { label: 'Biblioteca Virtual', href: '/student/library', icon: 'menu_book', color: 'text-tertiary' },
              ].map(link => (
                <Link key={link.href} href={link.href} className="flex items-center gap-3 p-3 bg-surface-container hover:bg-surface-container-high rounded-lg transition-colors">
                  <span className={`material-symbols-outlined text-[20px] ${link.color}`}>{link.icon}</span>
                  <span className="text-body-sm font-label-md text-on-surface">{link.label}</span>
                  <span className="material-symbols-outlined text-[16px] text-on-surface-variant ml-auto">arrow_forward</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
