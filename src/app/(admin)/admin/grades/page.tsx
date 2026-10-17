"use client";

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

interface DbGrade {
  estudiante_id: string;
  curso: string;
  promedio: number;
  periodo: string;
}

interface DbStudent {
  id: string;
  nombre: string;
  grado: string;
  seccion: string;
}

interface StudentGradeRow {
  id: string;
  name: string;
  grade: string;
  gradeSolo: string;
  math: number | string;
  lit: number | string;
  sci: number | string;
  hist: number | string;
  avg: number;
  status: string;
}

const statusStyle: Record<string, string> = {
  'Aprobado': 'bg-secondary-container/20 text-on-secondary-container',
  'En Riesgo': 'bg-error-container text-on-error-container',
  'Sobresaliente': 'bg-tertiary-fixed text-on-tertiary-fixed-variant',
  'Sin Registro': 'bg-surface-container text-on-surface-variant',
};

const gradeColor = (n: number | string) => {
  if (typeof n === 'string') return 'text-on-surface-variant';
  return n >= 18 ? 'text-secondary font-semibold' : n >= 11 ? 'text-on-surface' : 'text-error font-semibold';
};

export default function GradesPage() {
  const [students, setStudents] = useState<DbStudent[]>([]);
  const [grades, setGrades] = useState<DbGrade[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGrade, setSelectedGrade] = useState('');
  const [selectedPeriod, setSelectedPeriod] = useState('1er Bimestre');

  useEffect(() => {
    async function loadGradesData() {
      try {
        setLoading(true);
        // Load students
        const { data: studentsData, error: studentErr } = await supabase
          .from('estudiantes')
          .select('id, nombre, grado, seccion')
          .order('nombre', { ascending: true });

        if (studentErr) throw studentErr;

        // Load grades for selected period
        const { data: gradesData, error: gradeErr } = await supabase
          .from('calificaciones')
          .select('estudiante_id, curso, promedio, periodo')
          .eq('periodo', selectedPeriod);

        if (gradeErr) throw gradeErr;

        if (studentsData) setStudents(studentsData);
        if (gradesData) setGrades(gradesData as unknown as DbGrade[]);
      } catch (err) {
        console.error('Error cargando calificaciones:', err);
      } finally {
        setLoading(false);
      }
    }

    loadGradesData();
  }, [selectedPeriod]);

  // Pivot and assemble student rows
  const rows: StudentGradeRow[] = students.map((s) => {
    const studentGrades = grades.filter(g => g.estudiante_id === s.id);
    
    const mathGrade = studentGrades.find(g => g.curso === 'Matemática')?.promedio ?? '-';
    const litGrade = studentGrades.find(g => g.curso === 'Literatura')?.promedio ?? '-';
    const sciGrade = studentGrades.find(g => g.curso === 'Ciencias')?.promedio ?? '-';
    const histGrade = studentGrades.find(g => g.curso === 'Historia')?.promedio ?? '-';

    // Calculate dynamic average
    const validGrades = [mathGrade, litGrade, sciGrade, histGrade].filter((n): n is number => typeof n === 'number');
    const hasGrades = validGrades.length > 0;
    const numAvg = hasGrades ? validGrades.reduce((a, b) => a + b, 0) / validGrades.length : 0;
    const finalAvg = hasGrades ? Math.round(numAvg * 10) / 10 : '-';

    let status = 'Sin Registro';
    if (hasGrades) {
      if (numAvg >= 18) status = 'Sobresaliente';
      else if (numAvg < 11) status = 'En Riesgo';
      else status = 'Aprobado';
    }

    return {
      id: s.id,
      name: s.nombre,
      grade: `${s.grado} ${s.seccion}`,
      gradeSolo: s.grado,
      math: mathGrade,
      lit: litGrade,
      sci: sciGrade,
      hist: histGrade,
      avg: finalAvg as any,
      status
    };
  });

  // Filter rows
  const filteredRows = rows.filter((row) => {
    const matchesSearch = row.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesGrade = selectedGrade === '' || row.gradeSolo === selectedGrade;
    return matchesSearch && matchesGrade;
  });

  // Calculate dynamic stats
  const rowsWithAvg = filteredRows.filter(r => typeof r.avg === 'number');
  const totalAvg = rowsWithAvg.length > 0 ? (rowsWithAvg.reduce((sum, r) => sum + (r.avg as number), 0) / rowsWithAvg.length).toFixed(1) : '0.0';
  const approvedCount = filteredRows.filter(r => r.status === 'Aprobado' || r.status === 'Sobresaliente').length;
  const atRiskCount = filteredRows.filter(r => r.status === 'En Riesgo').length;
  const outstandingCount = filteredRows.filter(r => r.status === 'Sobresaliente').length;

  return (
    <div className="flex flex-col gap-section-gap max-w-max-content-width w-full mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-headline-xl font-headline-xl text-on-surface">Registro de Calificaciones</h2>
          <p className="text-body-md font-body-md text-on-surface-variant mt-1">Gestión y seguimiento del rendimiento académico por bimestre.</p>
        </div>
        <div className="flex gap-3">
          <div className="relative">
            <select 
              className="appearance-none pl-3 pr-8 py-2 border border-surface-container-highest rounded-DEFAULT text-body-sm focus:outline-none focus:border-primary bg-surface-container-lowest text-on-surface cursor-pointer"
              value={selectedPeriod}
              onChange={(e) => setSelectedPeriod(e.target.value)}
            >
              <option value="1er Bimestre">1er Bimestre</option>
              <option value="2do Bimestre">2do Bimestre</option>
              <option value="3er Bimestre">3er Bimestre</option>
              <option value="4to Bimestre">4to Bimestre</option>
            </select>
            <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">arrow_drop_down</span>
          </div>
          <button className="flex items-center gap-2 bg-primary text-on-primary px-4 py-2 rounded-DEFAULT text-label-md font-label-md hover:bg-surface-tint transition-colors">
            <span className="material-symbols-outlined text-[18px]">save</span>Guardar Cambios
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-gutter">
        {[
          { label: 'Promedio General', value: loading ? '...' : totalAvg, icon: 'bar_chart', color: 'text-tertiary' },
          { label: 'Aprobados', value: loading ? '...' : approvedCount.toString(), icon: 'check_circle', color: 'text-secondary' },
          { label: 'En Riesgo', value: loading ? '...' : atRiskCount.toString(), icon: 'warning', color: 'text-error' },
          { label: 'Sobresalientes', value: loading ? '...' : outstandingCount.toString(), icon: 'star', color: 'text-tertiary' },
        ].map(k => (
          <div key={k.label} className="bg-surface-container-lowest rounded-lg p-4 border border-surface-container-highest elevation-1">
            <div className="flex justify-between mb-2">
              <span className="text-label-sm font-label-sm text-on-surface-variant">{k.label}</span>
              <span className={`material-symbols-outlined text-[20px] ${k.color}`} style={{ fontVariationSettings: "'FILL' 1" }}>{k.icon}</span>
            </div>
            <span className={`text-headline-xl font-headline-xl ${k.color}`}>{k.value}</span>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="bg-surface-container-lowest rounded-lg border border-surface-container-highest overflow-hidden elevation-1">
        <div className="p-4 border-b border-surface-container-highest flex gap-4 bg-surface-bright">
          <div className="relative flex-1">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]">search</span>
            <input 
              className="w-full pl-9 pr-3 py-2 border border-surface-container-highest rounded-DEFAULT text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright" 
              placeholder="Buscar estudiante..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="relative">
            <select 
              className="appearance-none pl-3 pr-8 py-2 border border-surface-container-highest rounded-DEFAULT text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer"
              value={selectedGrade}
              onChange={(e) => setSelectedGrade(e.target.value)}
            >
              <option value="">Todos los Grados</option>
              {['1°','2°','3°','4°','5°'].map(g => <option key={g} value={g}>{g} Grado</option>)}
            </select>
            <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">arrow_drop_down</span>
          </div>
        </div>
        <div className="overflow-x-auto">
          {loading ? (
            <div className="flex items-center justify-center p-12">
              <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary"></div>
              <span className="ml-3 text-body-md text-on-surface-variant">Cargando calificaciones...</span>
            </div>
          ) : filteredRows.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-center">
              <span className="material-symbols-outlined text-surface-dim text-6xl mb-3">edit_document</span>
              <h3 className="text-headline-md font-headline-md text-on-surface">No se encontraron calificaciones</h3>
              <p className="text-body-md text-on-surface-variant mt-1">Intenta ajustando el periodo o el término de búsqueda.</p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse min-w-[750px]">
              <thead className="bg-surface-container-low">
                <tr>
                  {['Estudiante','Grado','Matemática','Literatura','Ciencias','Historia','Promedio','Estado','Acciones'].map(h => (
                    <th key={h} className="py-3 px-4 text-label-md font-label-md text-on-surface-variant border-b border-surface-container-highest">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container-highest text-body-sm text-on-surface">
                {filteredRows.map(row => (
                  <tr key={row.id} className="hover:bg-surface-container-low transition-colors group">
                    <td className="py-3 px-4 font-medium text-on-surface">{row.name}</td>
                    <td className="py-3 px-4 text-on-surface-variant">{row.grade}</td>
                    <td className={`py-3 px-4 ${gradeColor(row.math)}`}>{row.math}</td>
                    <td className={`py-3 px-4 ${gradeColor(row.lit)}`}>{row.lit}</td>
                    <td className={`py-3 px-4 ${gradeColor(row.sci)}`}>{row.sci}</td>
                    <td className={`py-3 px-4 ${gradeColor(row.hist)}`}>{row.hist}</td>
                    <td className={`py-3 px-4 font-semibold ${gradeColor(row.avg)}`}>{typeof row.avg === 'number' ? row.avg.toFixed(1) : row.avg}</td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-label-sm font-label-sm ${statusStyle[row.status]}`}>{row.status}</span>
                    </td>
                    <td className="py-3 px-4">
                      <button className="opacity-0 group-hover:opacity-100 transition-opacity text-on-surface-variant hover:text-primary p-1" title="Editar calificaciones"><span className="material-symbols-outlined text-[18px]">edit</span></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
