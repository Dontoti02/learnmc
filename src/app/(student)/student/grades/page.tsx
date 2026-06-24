"use client";

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

interface StudentSession {
  id: string; // DNI
  nombre: string;
  email: string;
  grado: string;
  seccion: string;
  role: string;
}

interface GradeRecord {
  id: string;
  estudiante_id: string;
  curso: string;
  nota_1: number | null;
  nota_2: number | null;
  nota_3: number | null;
  promedio: number | null;
  periodo: string; // 1er Bimestre, 2do Bimestre, 3er Bimestre, 4to Bimestre
}

interface TeacherRecord {
  id: string;
  nombre: string;
  cursos: string[];
}

interface CourseGradeRow {
  subject: string;
  teacher: string;
  b1: number | null;
  b2: number | null;
  b3: number | null;
  b4: number | null;
  avg: number;
}

const gradeColor = (n: number | null) => {
  if (n === null) return 'text-on-surface-variant';
  if (n >= 18) return 'text-secondary font-semibold';
  if (n >= 13) return 'text-primary font-semibold';
  if (n >= 11) return 'text-on-surface';
  return 'text-error font-semibold';
};

export default function StudentGradesPage() {
  const [student, setStudent] = useState<StudentSession | null>(null);
  const [loading, setLoading] = useState(true);

  const [courseRows, setCourseRows] = useState<CourseGradeRow[]>([]);
  const [overallAvg, setOverallAvg] = useState('0.0');
  
  // Chart values
  const [bimestreAverages, setBimestreAverages] = useState({
    b1: 0,
    b2: 0,
    b3: 0,
    b4: 0
  });

  const [stats, setStats] = useState({
    cursosAprobados: '0/0',
    mejorCurso: 'Ninguno',
    bimestreActual: '3°'
  });
  const loadGradesData = async (studentId: string) => {
    try {
      setLoading(true);

      // 1. Fetch student's grades
      const { data: gradesData, error: gradesError } = await supabase
        .from('calificaciones')
        .select('*')
        .eq('estudiante_id', studentId);
      if (gradesError) throw gradesError;

      const records: GradeRecord[] = gradesData || [];

      // 2. Fetch teachers
      const { data: teachersData, error: teachersError } = await supabase
        .from('docentes')
        .select('id, nombre, cursos');
      if (teachersError) throw teachersError;

      const resolvedTeachers: TeacherRecord[] = teachersData || [];

      // Get all unique courses that are present in the grades, or a default list
      const dbCourses = Array.from(new Set(records.map(r => r.curso)));
      const defaultCourses = ['Matemática', 'Literatura', 'Historia', 'Ciencias', 'Inglés', 'Ed. Física'];
      const allCourseNames = Array.from(new Set([...dbCourses, ...defaultCourses]));

      // Pivot grades by course and period
      const rows: CourseGradeRow[] = allCourseNames.map(course => {
        const courseRecords = records.filter(r => {
          const normR = r.curso.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
          const normC = course.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
          return normR.includes(normC) || normC.includes(normR);
        });

        const b1Record = courseRecords.find(r => r.periodo === '1er Bimestre');
        const b2Record = courseRecords.find(r => r.periodo === '2do Bimestre');
        const b3Record = courseRecords.find(r => r.periodo === '3er Bimestre');
        const b4Record = courseRecords.find(r => r.periodo === '4to Bimestre');

        const b1 = b1Record?.promedio !== undefined && b1Record?.promedio !== null ? Number(b1Record.promedio) : null;
        const b2 = b2Record?.promedio !== undefined && b2Record?.promedio !== null ? Number(b2Record.promedio) : null;
        const b3 = b3Record?.promedio !== undefined && b3Record?.promedio !== null ? Number(b3Record.promedio) : null;
        const b4 = b4Record?.promedio !== undefined && b4Record?.promedio !== null ? Number(b4Record.promedio) : null;

        const validGrades = [b1, b2, b3, b4].filter((n): n is number => n !== null);
        const avg = validGrades.length > 0 
          ? Math.round((validGrades.reduce((sum, val) => sum + val, 0) / validGrades.length) * 10) / 10
          : 0;

        // Resolve teacher name
        const match = resolvedTeachers.find(t => 
          t.cursos?.some((c: string) => {
            const cNorm = c.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
            const courseNorm = course.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
            return cNorm.includes(courseNorm) || courseNorm.includes(cNorm);
          })
        );
        const teacherName = match ? `Prof. ${match.nombre.split(' ').slice(0, 2).join(' ')}` : 'Docente por asignar';

        return {
          subject: course,
          teacher: teacherName,
          b1,
          b2,
          b3,
          b4,
          avg
        };
      });

      setCourseRows(rows);

      // Overall average
      const courseAverages = rows.map(r => r.avg).filter(a => a > 0);
      const computedOverall = courseAverages.length > 0
        ? (courseAverages.reduce((sum, val) => sum + val, 0) / courseAverages.length).toFixed(1)
        : '0.0';
      setOverallAvg(computedOverall);

      // Computes averages per Bimestre for chart
      const b1List = rows.map(r => r.b1).filter((n): n is number => n !== null);
      const b2List = rows.map(r => r.b2).filter((n): n is number => n !== null);
      const b3List = rows.map(r => r.b3).filter((n): n is number => n !== null);
      const b4List = rows.map(r => r.b4).filter((n): n is number => n !== null);

      const b1Avg = b1List.length > 0 ? Math.round((b1List.reduce((s, v) => s + v, 0) / b1List.length) * 10) / 10 : 0;
      const b2Avg = b2List.length > 0 ? Math.round((b2List.reduce((s, v) => s + v, 0) / b2List.length) * 10) / 10 : 0;
      const b3Avg = b3List.length > 0 ? Math.round((b3List.reduce((s, v) => s + v, 0) / b3List.length) * 10) / 10 : 0;
      const b4Avg = b4List.length > 0 ? Math.round((b4List.reduce((s, v) => s + v, 0) / b4List.length) * 10) / 10 : 0;

      setBimestreAverages({
        b1: b1Avg,
        b2: b2Avg,
        b3: b3Avg,
        b4: b4Avg
      });

      // Stats card helpers
      const approvedCount = rows.filter(r => r.avg >= 11).length;
      const totalCount = rows.length;

      // Mejor curso (highest average)
      let bestSubject = 'Ninguno';
      let maxAvg = 0;
      rows.forEach(r => {
        if (r.avg > maxAvg) {
          maxAvg = r.avg;
          bestSubject = r.subject;
        }
      });

      // Active bimestre
      let activeBim = '3°';
      if (b4List.length > 0) activeBim = '4°';
      else if (b3List.length > 0) activeBim = '3°';
      else if (b2List.length > 0) activeBim = '2°';
      else if (b1List.length > 0) activeBim = '1°';

      setStats({
        cursosAprobados: `${approvedCount}/${totalCount}`,
        mejorCurso: bestSubject,
        bimestreActual: activeBim
      });

    } catch (err) {
      console.error('Error cargando calificaciones del estudiante:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Load student session
    try {
      const raw = localStorage.getItem('session_user');
      if (raw) {
        const parsed: StudentSession = JSON.parse(raw);
        if (parsed.role === 'student') {
          setStudent(parsed);
          loadGradesData(parsed.id);
        } else {
          window.location.href = '/login';
        }
      } else {
        window.location.href = '/login';
      }
    } catch (err) {
      console.error('Error cargando sesión de estudiante en calificaciones:', err);
      window.location.href = '/login';
    }
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
        <p className="text-body-md text-on-surface-variant font-medium animate-pulse">Cargando calificaciones...</p>
      </div>
    );
  }

  if (!student) return null;

  return (
    <div className="flex flex-col gap-section-gap max-w-max-content-width w-full mx-auto animate-in fade-in duration-200">
      <div>
        <h2 className="text-headline-xl font-headline-xl text-on-surface">Mis Calificaciones</h2>
        <p className="text-body-md font-body-md text-on-surface-variant mt-1">Historial de notas por bimestre — Año Académico 2024</p>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-gutter">
        {[
          { label: 'Promedio General', value: overallAvg, color: parseFloat(overallAvg) >= 13 ? 'text-secondary' : parseFloat(overallAvg) >= 11 ? 'text-primary' : 'text-error' },
          { label: 'Cursos Aprobados', value: stats.cursosAprobados, color: 'text-secondary' },
          { label: 'Mejor Curso', value: stats.mejorCurso, color: 'text-secondary' },
          { label: 'Bimestre Actual', value: stats.bimestreActual, color: 'text-on-surface' },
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
              {courseRows.map(g => (
                <tr key={g.subject} className="hover:bg-surface-container-low transition-colors">
                  <td className="py-4 px-5 font-label-md text-on-surface">{g.subject}</td>
                  <td className="py-4 px-5 text-body-sm text-on-surface-variant">{g.teacher}</td>
                  {[g.b1, g.b2, g.b3, g.b4].map((n, i) => (
                    <td key={i} className={`py-4 px-5 text-body-sm ${gradeColor(n)}`}>
                      {n !== null ? (
                        <div className="flex flex-col items-start">
                          <span>{n}</span>
                          <div className="w-8 h-1 bg-surface-container-highest rounded-full mt-1">
                            <div className={`h-full rounded-full ${n >= 18 ? 'bg-secondary' : n >= 13 ? 'bg-primary' : n >= 11 ? 'bg-tertiary' : 'bg-error'}`} style={{ width: `${(n / 20) * 100}%` }} />
                          </div>
                        </div>
                      ) : <span className="text-label-sm text-on-surface-variant/40">—</span>}
                    </td>
                  ))}
                  <td className={`py-4 px-5 text-body-sm font-bold ${gradeColor(g.avg > 0 ? g.avg : null)}`}>
                    {g.avg > 0 ? g.avg.toFixed(1) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-surface-container">
              <tr>
                <td colSpan={2} className="py-3 px-5 text-label-md font-label-md text-on-surface">Promedio General</td>
                <td colSpan={4} />
                <td className={`py-3 px-5 text-body-sm font-bold ${parseFloat(overallAvg) >= 13 ? 'text-secondary' : parseFloat(overallAvg) >= 11 ? 'text-primary' : 'text-error'}`}>{overallAvg}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Chart */}
      <div className="bg-surface-container-lowest rounded-lg border border-surface-container-highest p-6 elevation-1">
        <h3 className="text-headline-md font-headline-md text-on-surface mb-5">Progreso por Bimestre</h3>
        <div className="flex items-end gap-4 h-32 mt-2">
          {[
            { label: '1° Bim', avg: bimestreAverages.b1, color: 'bg-primary' },
            { label: '2° Bim', avg: bimestreAverages.b2, color: 'bg-primary' },
            { label: '3° Bim', avg: bimestreAverages.b3, color: 'bg-secondary' },
            { label: '4° Bim', avg: bimestreAverages.b4, color: 'bg-tertiary' },
          ].map((b, i) => (
            <div key={i} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
              <span className="text-label-sm text-on-surface-variant font-semibold">{b.avg > 0 ? b.avg.toFixed(1) : '—'}</span>
              <div className={`w-full ${b.avg > 0 ? b.color : 'bg-surface-container-highest'} rounded-t-lg transition-all`} style={{ height: b.avg > 0 ? `${(b.avg / 20) * 100}%` : '8px' }} />
              <span className="text-label-sm text-on-surface-variant mt-1">{b.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
