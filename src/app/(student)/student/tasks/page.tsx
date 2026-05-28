import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Mis Tareas | Estudiante' };

const tasks = [
  { title: 'Ecuaciones Cuadráticas — Práctica', subject: 'Matemática', teacher: 'Prof. García', due: '2024-11-12', status: 'Pendiente', instructions: 'Resolver los ejercicios del capítulo 7. Mostrar el procedimiento completo.', urgent: true },
  { title: 'Ensayo: La Independencia del Perú', subject: 'Historia', teacher: 'Prof. Paredes', due: '2024-11-13', status: 'Pendiente', instructions: 'Escribir un ensayo de 3 páginas sobre las causas y consecuencias de la independencia.', urgent: false },
  { title: 'Laboratorio: Reacciones Ácido-Base', subject: 'Ciencias', teacher: 'Prof. Mendoza', due: '2024-11-14', status: 'Pendiente', instructions: 'Completar el informe del laboratorio con resultados y conclusiones.', urgent: false },
  { title: 'Análisis Literario: "El Aleph"', subject: 'Literatura', teacher: 'Prof. Ramirez', due: '2024-11-08', status: 'Entregado', instructions: 'Analizar los recursos literarios utilizados en el cuento de Borges.', urgent: false },
  { title: 'Presentación: Sistema Nervioso', subject: 'Ciencias', teacher: 'Prof. Mendoza', due: '2024-11-05', status: 'Calificado', instructions: 'Preparar una presentación de 10 diapositivas sobre el sistema nervioso central.', urgent: false },
];

const statusStyle: Record<string, string> = {
  'Pendiente': 'bg-error-container text-on-error-container',
  'Entregado': 'bg-tertiary-fixed text-on-tertiary-fixed-variant',
  'Calificado': 'bg-secondary-container/20 text-on-secondary-container',
};

export default function StudentTasksPage() {
  return (
    <div className="flex flex-col gap-section-gap max-w-max-content-width w-full mx-auto">
      <div>
        <h2 className="text-headline-xl font-headline-xl text-on-surface">Mis Tareas</h2>
        <p className="text-body-md font-body-md text-on-surface-variant mt-1">Gestión de tus actividades y entregas académicas.</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 bg-surface-container rounded-xl w-fit">
        {['Todas','Pendientes','Entregadas','Calificadas'].map((tab, i) => (
          <button key={tab} className={`px-4 py-2 rounded-lg text-label-md font-label-md transition-all ${i === 0 ? 'bg-surface-container-lowest shadow-sm text-on-surface' : 'text-on-surface-variant hover:text-on-surface'}`}>{tab}</button>
        ))}
      </div>

      {/* Task list */}
      <div className="flex flex-col gap-3">
        {tasks.map((t, i) => (
          <div key={i} className={`bg-surface-container-lowest rounded-lg border p-5 hover:shadow-md transition-shadow elevation-1 group ${t.urgent ? 'border-error/30' : 'border-surface-container-highest'}`}>
            <div className="flex flex-col sm:flex-row justify-between gap-3">
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-label-sm font-label-sm ${statusStyle[t.status]}`}>{t.status}</span>
                  <span className="text-label-sm text-on-surface-variant bg-surface-container px-2 py-0.5 rounded-full">{t.subject}</span>
                  {t.urgent && <span className="text-label-sm text-error font-semibold flex items-center gap-0.5"><span className="material-symbols-outlined text-[14px]">priority_high</span>Urgente</span>}
                </div>
                <h3 className="text-headline-md font-headline-md text-on-surface mb-1">{t.title}</h3>
                <p className="text-body-sm text-on-surface-variant mb-2">{t.instructions}</p>
                <div className="flex flex-wrap gap-4 text-label-sm text-on-surface-variant">
                  <span className="flex items-center gap-1"><span className="material-symbols-outlined text-[14px]">school</span>{t.teacher}</span>
                  <span className={`flex items-center gap-1 ${t.urgent ? 'text-error font-semibold' : ''}`}>
                    <span className="material-symbols-outlined text-[14px]">calendar_today</span>
                    Vence: {new Date(t.due).toLocaleDateString('es-PE', { day: 'numeric', month: 'long' })}
                  </span>
                </div>
              </div>
              <div className="flex flex-col gap-2 items-end justify-start">
                {t.status === 'Pendiente' && (
                  <button className="flex items-center gap-2 bg-primary text-on-primary px-4 py-2 rounded-DEFAULT text-label-md font-label-md hover:bg-surface-tint transition-colors whitespace-nowrap">
                    <span className="material-symbols-outlined text-[18px]">upload_file</span>Entregar
                  </button>
                )}
                {t.status !== 'Pendiente' && (
                  <button className="flex items-center gap-2 border border-surface-container-highest px-4 py-2 rounded-DEFAULT text-label-md font-label-md text-on-surface-variant hover:bg-surface-container transition-colors whitespace-nowrap">
                    <span className="material-symbols-outlined text-[18px]">visibility</span>Ver entrega
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
