import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Biblioteca Virtual | Estudiante' };

const books = [
  { title: 'Álgebra y Geometría — 5° Grado', type: 'PDF', subject: 'Matemática', author: 'MINEDU', size: '4.2 MB', icon: 'picture_as_pdf', iconColor: 'text-error', bg: 'bg-error-container/30' },
  { title: 'Historia del Perú: Independencia', type: 'PDF', subject: 'Historia', author: 'Editorial San Marcos', size: '6.8 MB', icon: 'picture_as_pdf', iconColor: 'text-error', bg: 'bg-error-container/30' },
  { title: 'Introducción a la Química Orgánica', type: 'Video', subject: 'Química', author: 'Prof. Mendoza', size: '85 MB', icon: 'video_file', iconColor: 'text-tertiary', bg: 'bg-tertiary-fixed/30' },
  { title: 'Comprensión Lectora — 4° Grado', type: 'PDF', subject: 'Literatura', author: 'MINEDU', size: '2.1 MB', icon: 'picture_as_pdf', iconColor: 'text-error', bg: 'bg-error-container/30' },
  { title: 'Biología Celular — Animaciones', type: 'Video', subject: 'Ciencias', author: 'Khan Academy ES', size: '120 MB', icon: 'video_file', iconColor: 'text-tertiary', bg: 'bg-tertiary-fixed/30' },
  { title: 'Guía de Inglés B1 — Cambridge', type: 'PDF', subject: 'Inglés', author: 'Cambridge', size: '8.4 MB', icon: 'picture_as_pdf', iconColor: 'text-error', bg: 'bg-error-container/30' },
];

export default function StudentLibraryPage() {
  return (
    <div className="flex flex-col gap-section-gap max-w-max-content-width w-full mx-auto">
      <div>
        <h2 className="text-headline-xl font-headline-xl text-on-surface">Biblioteca Virtual</h2>
        <p className="text-body-md font-body-md text-on-surface-variant mt-1">Catálogo de recursos educativos disponibles para tu grado.</p>
      </div>

      {/* Search */}
      <div className="flex flex-wrap gap-3 p-4 bg-surface-container-lowest rounded-lg border border-surface-container-highest">
        <div className="relative flex-1 min-w-[200px]">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]">search</span>
          <input className="w-full pl-9 pr-3 py-2 border border-surface-container-highest rounded-DEFAULT text-body-sm focus:outline-none focus:border-primary" placeholder="Buscar libros, videos, documentos..." />
        </div>
        <div className="relative">
          <select className="appearance-none pl-3 pr-8 py-2 border border-surface-container-highest rounded-DEFAULT text-body-sm focus:outline-none focus:border-primary bg-surface-container-lowest">
            <option>Todos los cursos</option>
            {['Matemática','Literatura','Historia','Ciencias','Inglés'].map(s => <option key={s}>{s}</option>)}
          </select>
          <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">arrow_drop_down</span>
        </div>
        <div className="flex gap-2">
          {['Todo','PDF','Video','Documento'].map((t, i) => (
            <button key={t} className={`px-3 py-2 rounded-DEFAULT text-label-sm font-label-sm transition-all ${i === 0 ? 'bg-primary text-on-primary' : 'border border-surface-container-highest text-on-surface-variant hover:bg-surface-container'}`}>{t}</button>
          ))}
        </div>
      </div>

      {/* Resources */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-gutter">
        {books.map((b, i) => (
          <div key={i} className="bg-surface-container-lowest rounded-lg border border-surface-container-highest p-5 hover:shadow-md transition-all elevation-1 group flex flex-col">
            <div className="flex items-start gap-3 mb-4">
              <div className={`w-12 h-12 ${b.bg} rounded-xl flex items-center justify-center flex-shrink-0`}>
                <span className={`material-symbols-outlined text-2xl ${b.iconColor}`} style={{ fontVariationSettings: "'FILL' 1" }}>{b.icon}</span>
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-body-md font-label-md text-on-surface leading-tight mb-1">{b.title}</h3>
                <div className="flex flex-wrap gap-1">
                  <span className="text-label-sm text-on-surface-variant bg-surface-container px-1.5 py-0.5 rounded">{b.type}</span>
                  <span className="text-label-sm text-tertiary bg-tertiary-fixed/30 px-1.5 py-0.5 rounded">{b.subject}</span>
                </div>
              </div>
            </div>
            <div className="flex justify-between text-label-sm text-on-surface-variant mt-auto pt-3 border-t border-surface-container-highest mb-3">
              <span className="flex items-center gap-1"><span className="material-symbols-outlined text-[14px]">person</span>{b.author}</span>
              <span className="flex items-center gap-1"><span className="material-symbols-outlined text-[14px]">storage</span>{b.size}</span>
            </div>
            <button className="w-full flex items-center justify-center gap-2 py-2 bg-primary text-on-primary text-label-md font-label-md rounded-DEFAULT hover:bg-surface-tint transition-colors opacity-0 group-hover:opacity-100">
              <span className="material-symbols-outlined text-[18px]">download</span>Descargar
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
