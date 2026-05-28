import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Mi Asistencia | Estudiante' };

const months = [
  { month: 'Agosto', present: 22, late: 1, absent: 0, total: 23, pct: 96 },
  { month: 'Setiembre', present: 20, late: 2, absent: 1, total: 23, pct: 87 },
  { month: 'Octubre', present: 23, late: 0, absent: 0, total: 23, pct: 100 },
  { month: 'Noviembre', present: 8, late: 1, absent: 0, total: 9, pct: 89 },
];

const recentDays = [
  { date: 'Lun 11 Nov', status: 'Presente' },
  { date: 'Mar 12 Nov', status: 'Presente' },
  { date: 'Mié 06 Nov', status: 'Tardanza' },
  { date: 'Jue 07 Nov', status: 'Presente' },
  { date: 'Vie 08 Nov', status: 'Presente' },
  { date: 'Lun 04 Nov', status: 'Presente' },
  { date: 'Mar 05 Nov', status: 'Falta' },
];

const statusStyle: Record<string, string> = {
  'Presente': 'bg-secondary-container/20 text-on-secondary-container',
  'Tardanza': 'bg-tertiary-fixed text-on-tertiary-fixed-variant',
  'Falta': 'bg-error-container text-on-error-container',
};

export default function StudentAttendancePage() {
  return (
    <div className="flex flex-col gap-section-gap max-w-max-content-width w-full mx-auto">
      <div>
        <h2 className="text-headline-xl font-headline-xl text-on-surface">Mi Asistencia</h2>
        <p className="text-body-md font-body-md text-on-surface-variant mt-1">Registro de tu asistencia durante el año académico 2024.</p>
      </div>

      {/* Overall stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-gutter">
        {[
          { label: 'Días Presentes', value: '73', icon: 'check_circle', color: 'text-secondary', bg: 'bg-secondary-fixed' },
          { label: 'Tardanzas', value: '4', icon: 'schedule', color: 'text-tertiary', bg: 'bg-tertiary-fixed' },
          { label: 'Faltas', value: '1', icon: 'cancel', color: 'text-error', bg: 'bg-error-container' },
          { label: '% Asistencia', value: '96%', icon: 'bar_chart', color: 'text-tertiary', bg: 'bg-surface-container' },
        ].map(k => (
          <div key={k.label} className={`${k.bg} rounded-lg p-4 border border-surface-container-highest elevation-1`}>
            <div className="flex justify-between mb-2">
              <span className="text-label-sm font-label-sm text-on-surface-variant">{k.label}</span>
              <span className={`material-symbols-outlined text-[20px] ${k.color}`} style={{ fontVariationSettings: "'FILL' 1" }}>{k.icon}</span>
            </div>
            <span className={`text-headline-xl font-headline-xl ${k.color}`}>{k.value}</span>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter">
        {/* Monthly summary */}
        <div className="md:col-span-7 bg-surface-container-lowest rounded-lg border border-surface-container-highest p-6 elevation-1">
          <h3 className="text-headline-md font-headline-md text-on-surface mb-5">Resumen Mensual</h3>
          <div className="space-y-5">
            {months.map(m => (
              <div key={m.month}>
                <div className="flex justify-between text-body-sm mb-2">
                  <span className="font-label-md text-on-surface">{m.month}</span>
                  <div className="flex gap-4 text-label-sm text-on-surface-variant">
                    <span className="text-secondary">{m.present}P</span>
                    <span className="text-tertiary">{m.late}T</span>
                    <span className="text-error">{m.absent}F</span>
                    <span className="font-semibold text-on-surface">{m.pct}%</span>
                  </div>
                </div>
                <div className="h-2.5 bg-surface-container-highest rounded-full overflow-hidden flex">
                  <div className="h-full bg-secondary" style={{ width: `${(m.present / m.total) * 100}%` }} />
                  <div className="h-full bg-tertiary" style={{ width: `${(m.late / m.total) * 100}%` }} />
                  <div className="h-full bg-error" style={{ width: `${(m.absent / m.total) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
          <div className="flex gap-4 mt-4 text-label-sm text-on-surface-variant">
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-secondary inline-block" />Presente</span>
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-tertiary inline-block" />Tardanza</span>
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-error inline-block" />Falta</span>
          </div>
        </div>

        {/* Recent days */}
        <div className="md:col-span-5 bg-surface-container-lowest rounded-lg border border-surface-container-highest p-6 elevation-1">
          <h3 className="text-headline-md font-headline-md text-on-surface mb-4">Días Recientes</h3>
          <div className="space-y-3">
            {recentDays.map((d, i) => (
              <div key={i} className="flex justify-between items-center py-2 border-b border-surface-container-highest last:border-0">
                <span className="text-body-sm text-on-surface">{d.date}</span>
                <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-label-sm font-label-sm ${statusStyle[d.status]}`}>{d.status}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
