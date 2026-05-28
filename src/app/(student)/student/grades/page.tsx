import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Mis Calificaciones | Estudiante' };

const grades = [
  { subject: 'Matemática', teacher: 'Prof. García López', b1: 17, b2: 16, b3: 18, b4: null, avg: 17.0 },
  { subject: 'Literatura', teacher: 'Prof. Ramirez Vega', b1: 15, b2: 16, b3: 16, b4: null, avg: 15.7 },
  { subject: 'Historia', teacher: 'Prof. Paredes Torres', b1: 14, b2: 15, b3: 15, b4: null, avg: 14.7 },
  { subject: 'Ciencias', teacher: 'Prof. Mendoza Paz', b1: 18, b2: 17, b3: 17, b4: null, avg: 17.3 },
  { subject: 'Inglés', teacher: 'Prof. Torres Quispe', b1: 13, b2: 14, b3: 14, b4: null, avg: 13.7 },
  { subject: 'Ed. Física', teacher: 'Prof. Ramos Díaz', b1: 18, b2: 18, b3: 19, b4: null, avg: 18.3 },
];

const gradeColor = (n: number | null) => {
  if (n === null) return 'text-on-surface-variant';
  if (n >= 18) return 'text-secondary font-semibold';
  if (n >= 14) return 'text-on-surface';
  return 'text-error font-semibold';
};

export default function StudentGradesPage() {
  const overallAvg = (grades.reduce((a, g) => a + g.avg, 0) / grades.length).toFixed(1);
  return (
    <div className="flex flex-col gap-section-gap max-w-max-content-width w-full mx-auto">
      <div>
        <h2 className="text-headline-xl font-headline-xl text-on-surface">Mis Calificaciones</h2>
        <p className="text-body-md font-body-md text-on-surface-variant mt-1">Historial de notas por bimestre — Año Académico 2024</p>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-gutter">
        {[
          { label: 'Promedio General', value: overallAvg, color: 'text-tertiary' },
          { label: 'Cursos Aprobados', value: '6/6', color: 'text-secondary' },
          { label: 'Mejor Curso', value: 'Ed. Física', color: 'text-secondary' },
          { label: 'Bimestre Actual', value: '3°', color: 'text-on-surface' },
        ].map(k => (
          <div key={k.label} className="bg-surface-container-lowest rounded-lg p-4 border border-surface-container-highest elevation-1">
            <p className="text-label-sm font-label-sm text-on-surface-variant mb-2">{k.label}</p>
            <span className={`text-headline-xl font-headline-xl ${k.color}`}>{k.value}</span>
          </div>
        ))}
      </div>

      {/* Grades table */}
      <div className="bg-surface-container-lowest rounded-lg border border-surface-container-highest overflow-hidden elevation-1">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface-container-low">
              <tr>
                {['Curso','Docente','1° Bim','2° Bim','3° Bim','4° Bim','Promedio'].map(h => (
                  <th key={h} className="py-3 px-5 text-label-md font-label-md text-on-surface-variant border-b border-surface-container-highest">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-container-highest">
              {grades.map(g => (
                <tr key={g.subject} className="hover:bg-surface-container-low transition-colors">
                  <td className="py-4 px-5 font-label-md text-on-surface">{g.subject}</td>
                  <td className="py-4 px-5 text-body-sm text-on-surface-variant">{g.teacher}</td>
                  {[g.b1, g.b2, g.b3, g.b4].map((n, i) => (
                    <td key={i} className={`py-4 px-5 text-body-sm ${gradeColor(n)}`}>
                      {n !== null ? (
                        <div className="flex flex-col items-start">
                          <span>{n}</span>
                          <div className="w-8 h-1 bg-surface-container-highest rounded-full mt-1">
                            <div className={`h-full rounded-full ${n >= 18 ? 'bg-secondary' : n >= 14 ? 'bg-tertiary' : 'bg-error'}`} style={{ width: `${(n / 20) * 100}%` }} />
                          </div>
                        </div>
                      ) : <span className="text-label-sm text-on-surface-variant/50">—</span>}
                    </td>
                  ))}
                  <td className={`py-4 px-5 text-body-sm font-bold ${gradeColor(g.avg)}`}>{g.avg.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-surface-container">
              <tr>
                <td colSpan={2} className="py-3 px-5 text-label-md font-label-md text-on-surface">Promedio General</td>
                <td colSpan={4} />
                <td className="py-3 px-5 text-body-sm font-bold text-tertiary">{overallAvg}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Chart */}
      <div className="bg-surface-container-lowest rounded-lg border border-surface-container-highest p-6 elevation-1">
        <h3 className="text-headline-md font-headline-md text-on-surface mb-5">Progreso por Bimestre</h3>
        <div className="flex items-end gap-4 h-32">
          {[
            { label: '1° Bim', avg: parseFloat((grades.reduce((a, g) => a + g.b1, 0) / grades.length).toFixed(1)), color: 'bg-tertiary' },
            { label: '2° Bim', avg: parseFloat((grades.reduce((a, g) => a + g.b2, 0) / grades.length).toFixed(1)), color: 'bg-tertiary' },
            { label: '3° Bim', avg: parseFloat((grades.reduce((a, g) => a + g.b3, 0) / grades.length).toFixed(1)), color: 'bg-secondary' },
            { label: '4° Bim', avg: 0, color: 'bg-surface-container-highest' },
          ].map((b, i) => (
            <div key={i} className="flex-1 flex flex-col items-center gap-2">
              <span className="text-label-sm text-on-surface-variant">{b.avg > 0 ? b.avg : '—'}</span>
              <div className={`w-full ${b.color} rounded-t-lg transition-all`} style={{ height: b.avg > 0 ? `${(b.avg / 20) * 100}%` : '8px' }} />
              <span className="text-label-sm text-on-surface-variant">{b.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
