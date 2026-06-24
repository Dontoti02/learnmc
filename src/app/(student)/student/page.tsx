"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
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
  periodo: string;
}

interface AttendanceRecord {
  id: string;
  estudiante_id: string;
  fecha: string;
  estado: string; // P, T, F
}

interface TaskRecord {
  id: string;
  titulo: string;
  descripcion: string;
  curso: string;
  grado_seccion: string;
  fecha_limite: string;
  estado: string; // Activa, Vencida, Borrador
  entregas: number;
}

interface TeacherRecord {
  id: string;
  nombre: string;
  cursos: string[];
}

const COURSE_MAPPING: Record<string, string[]> = {
  'Matemática': ['Matemáticas'],
  'Matemáticas': ['Matemáticas'],
  'Literatura': ['Comunicación'],
  'Comunicación': ['Comunicación'],
  'Historia': ['Ciencias Sociales'],
  'Ciencias Sociales': ['Ciencias Sociales'],
  'Ciencias': ['Ciencia y tecnología'],
  'Ciencia y tecnología': ['Ciencia y tecnología'],
  'Inglés': ['Ingles', 'Inglés'],
  'Ingles': ['Ingles', 'Inglés'],
  'Arte y cultura': ['Arte y cultura'],
  'Desarrollo personal y civica': ['Desarrollo personal y civica'],
  'Educación para el trabajo': ['Educación para el trabajo'],
  'Ed. Física': ['Educación para el trabajo'],
  'Religion': ['Religion'],
};

export default function StudentDashboardPage() {
  const [student, setStudent] = useState<StudentSession | null>(null);
  const [loading, setLoading] = useState(true);
  
  // Dashboard statistics & lists
  const [kpiStats, setKpiStats] = useState({
    promedioGeneral: '0.0',
    asistenciaPct: '100%',
    tareasPendientes: '0',
    librosGrado: '0'
  });

  const [gradesSummary, setGradesSummary] = useState<any[]>([]);
  const [pendingTasks, setPendingTasks] = useState<TaskRecord[]>([]);
  const [currentDateString, setCurrentDateString] = useState('');

  const loadDashboardData = async (studentUser: StudentSession) => {
    try {
      setLoading(true);

      // 1. Fetch Qualifications
      const { data: gradesData, error: gradesError } = await supabase
        .from('calificaciones')
        .select('*')
        .eq('estudiante_id', studentUser.id);
      if (gradesError) throw gradesError;

      // 2. Fetch Attendance
      const { data: attendanceData, error: attendanceError } = await supabase
        .from('asistencia')
        .select('*')
        .eq('estudiante_id', studentUser.id);
      if (attendanceError) throw attendanceError;

      // 3. Fetch Tasks for student
      const { data: tasksData, error: tasksError } = await supabase
        .from('tareas')
        .select('*')
        .eq('estado', 'Activa')
        .order('fecha_limite', { ascending: true });
      if (tasksError) throw tasksError;

      // Robust matching helper
      const isTaskForStudent = (taskGradoSeccion: string, studentGrado: string, studentSeccion: string) => {
        if (!taskGradoSeccion) return false;
        const normalizeText = (text: string) => {
          return text
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[°º]/g, "")
            .replace(/\s+/g, "")
            .replace(/o|er|do|er|to/g, "");
        };
        const normTask = normalizeText(taskGradoSeccion);
        const normGrade = normalizeText(studentGrado);
        const normSection = normalizeText(studentSeccion);
        if (normTask.startsWith(normGrade)) {
          const sectionPart = normTask.substring(normGrade.length);
          const sections = sectionPart.split(/[^a-z0-9]/i);
          return sections.includes(normSection);
        }
        return false;
      };

      const filteredTasksData = (tasksData || []).filter(t => 
        isTaskForStudent(t.grado_seccion, studentUser.grado, studentUser.seccion)
      );

      // 4. Fetch Library resources for student's grade
      const { data: libraryData, error: libraryError } = await supabase
        .from('biblioteca')
        .select('*')
        .or(`grado.eq.${studentUser.grado},grado.eq.Todos`);
      if (libraryError) throw libraryError;

      // 5. Fetch Teachers to resolve names
      const { data: teachersData, error: teachersError } = await supabase
        .from('docentes')
        .select('id, nombre, cursos');
      if (teachersError) throw teachersError;

      // --- Aggregations & KPIs ---
      
      // Promedio general (average of all graded rows)
      const allGrades = (gradesData || []).map(g => g.promedio).filter((p): p is number => p !== null);
      const avgGeneral = allGrades.length > 0 
        ? (allGrades.reduce((sum, val) => sum + val, 0) / allGrades.length).toFixed(1)
        : '0.0';

      // Attendance percentage
      const totalDays = (attendanceData || []).length;
      const attendedDays = (attendanceData || []).filter(r => r.estado === 'P' || r.estado === 'T').length;
      const attendancePctVal = totalDays > 0 ? Math.round((attendedDays / totalDays) * 100) : 100;

      // Read locally submitted tasks
      const submittedTasksKey = `submitted_tasks_${studentUser.id}`;
      let submittedIds: string[] = [];
      try {
        const localData = localStorage.getItem(submittedTasksKey);
        if (localData) {
          const parsedLocal = JSON.parse(localData);
          submittedIds = Object.keys(parsedLocal);
        }
      } catch (e) {
        console.error('Error leyendo tareas entregadas locales:', e);
      }

      // Filter tasks that are pending (not submitted)
      const activeTasks = filteredTasksData;
      const pendingTasksList = activeTasks.filter(t => !submittedIds.includes(t.id));

      setKpiStats({
        promedioGeneral: avgGeneral,
        asistenciaPct: `${attendancePctVal}%`,
        tareasPendientes: pendingTasksList.length.toString(),
        librosGrado: (libraryData || []).length.toString()
      });

      // --- Course Summary ---
      // We will show grades from the latest period. Let's find which periods exist in DB.
      // Default to "3er Bimestre", or the highest available.
      const periods = Array.from(new Set((gradesData || []).map(g => g.periodo)));
      let activePeriod = '3er Bimestre';
      if (periods.includes('4to Bimestre')) activePeriod = '4to Bimestre';
      else if (periods.includes('3er Bimestre')) activePeriod = '3er Bimestre';
      else if (periods.includes('2do Bimestre')) activePeriod = '2do Bimestre';
      else if (periods.includes('1er Bimestre')) activePeriod = '1er Bimestre';

      const periodGrades = (gradesData || []).filter(g => g.periodo === activePeriod);

      const resolvedTeachers = teachersData || [];
      
      const defaultCourses = ['Matemática', 'Literatura', 'Historia', 'Ciencias', 'Inglés'];
      const summaryList = defaultCourses.map(course => {
        const record = periodGrades.find(g => {
          const normG = g.curso.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
          const normC = course.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
          return normG.includes(normC) || normC.includes(normG);
        });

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
          grade: record?.promedio ?? null,
          max: 20
        };
      });

      setGradesSummary(summaryList);

      // Pending tasks listing
      setPendingTasks(pendingTasksList.slice(0, 3)); // show top 3 pending tasks

    } catch (err) {
      console.error('Error cargando información del dashboard del estudiante:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Current date format
    const today = new Date();
    const options: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
    const dateFormatted = today.toLocaleDateString('es-PE', options);
    setCurrentDateString(dateFormatted.charAt(0).toUpperCase() + dateFormatted.slice(1));

    // Load session
    try {
      const raw = localStorage.getItem('session_user');
      if (raw) {
        const parsed: StudentSession = JSON.parse(raw);
        if (parsed.role === 'student') {
          setStudent(parsed);
          loadDashboardData(parsed);
        } else {
          window.location.href = '/login';
        }
      } else {
        window.location.href = '/login';
      }
    } catch (err) {
      console.error('Error al iniciar sesión del estudiante en dashboard:', err);
      window.location.href = '/login';
    }
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
        <p className="text-body-md text-on-surface-variant font-medium animate-pulse">Cargando panel de control...</p>
      </div>
    );
  }

  if (!student) return null;

  return (
    <div className="flex flex-col gap-section-gap max-w-max-content-width w-full mx-auto animate-in fade-in duration-200">
      {/* Welcome */}
      <div className="flex justify-between items-end flex-wrap gap-4">
        <div>
          <h2 className="text-headline-lg font-headline-lg text-on-surface mb-1">¡Hola, {student.nombre.split(' ')[0]}!</h2>
          <p className="text-body-md font-body-md text-on-surface-variant">{student.grado} Grado — Sección {student.seccion} · Año Académico 2024</p>
        </div>
        <div className="text-label-sm font-label-sm text-on-surface-variant bg-surface-container-low px-3 py-1 rounded-full flex items-center gap-2 border border-surface-container-highest">
          <span className="material-symbols-outlined text-[14px]">calendar_today</span>
          {currentDateString}
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter">
        {[
          { 
            label: 'Promedio General', 
            value: kpiStats.promedioGeneral, 
            icon: 'bar_chart', 
            color: parseFloat(kpiStats.promedioGeneral) >= 13 ? 'text-secondary' : parseFloat(kpiStats.promedioGeneral) >= 11 ? 'text-primary' : 'text-error', 
            trend: parseFloat(kpiStats.promedioGeneral) >= 13 ? 'Buen rendimiento' : 'Requiere atención' 
          },
          { 
            label: '% Asistencia', 
            value: kpiStats.asistenciaPct, 
            icon: 'event_available', 
            color: 'text-secondary', 
            trend: parseInt(kpiStats.asistenciaPct) >= 90 ? 'Excelente' : 'Alerta de faltas' 
          },
          { 
            label: 'Tareas Pendientes', 
            value: kpiStats.tareasPendientes, 
            icon: 'assignment', 
            color: parseInt(kpiStats.tareasPendientes) > 0 ? 'text-error' : 'text-success', 
            trend: parseInt(kpiStats.tareasPendientes) > 0 ? `${kpiStats.tareasPendientes} por entregar` : 'Al día' 
          },
          { 
            label: 'Biblioteca', 
            value: kpiStats.librosGrado, 
            icon: 'menu_book', 
            color: 'text-tertiary', 
            trend: 'Recursos para ti' 
          },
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
            <h3 className="text-headline-md font-headline-md text-on-surface">Mis Calificaciones</h3>
            <Link href="/student/grades" className="text-label-sm text-primary hover:underline flex items-center gap-1">
              Ver todo <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
            </Link>
          </div>
          {gradesSummary.length === 0 ? (
            <p className="text-body-sm text-on-surface-variant italic py-8 text-center">No hay calificaciones registradas.</p>
          ) : (
            <div className="space-y-4">
              {gradesSummary.map(s => (
                <div key={s.subject} className="flex items-center gap-4">
                  <div className="min-w-[120px]">
                    <p className="text-body-sm font-label-md text-on-surface">{s.subject}</p>
                    <p className="text-label-sm text-on-surface-variant truncate">{s.teacher}</p>
                  </div>
                  <div className="flex-1 h-2 bg-surface-container-highest rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${s.grade === null ? 'bg-surface-variant' : s.grade >= 18 ? 'bg-secondary' : s.grade >= 14 ? 'bg-tertiary' : s.grade >= 11 ? 'bg-primary' : 'bg-error'}`}
                      style={{ width: `${s.grade !== null ? (s.grade / s.max) * 100 : 0}%` }}
                    />
                  </div>
                  <span className={`text-body-sm font-semibold w-8 text-right ${s.grade === null ? 'text-on-surface-variant/40' : s.grade >= 18 ? 'text-secondary' : s.grade >= 14 ? 'text-tertiary' : s.grade >= 11 ? 'text-primary' : 'text-error'}`}>
                    {s.grade !== null ? s.grade : '—'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right column */}
        <div className="md:col-span-4 flex flex-col gap-gutter">
          {/* Pending tasks */}
          <div className="bg-surface-container-lowest rounded-lg border border-surface-container-highest p-6 elevation-1 flex-1">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-headline-md font-headline-md text-on-surface">Mis Tareas</h3>
              <Link href="/student/tasks" className="text-label-sm text-primary hover:underline">Ver todo</Link>
            </div>
            {pendingTasks.length === 0 ? (
              <div className="flex flex-col items-center justify-center text-center py-6 text-on-surface-variant gap-2">
                <span className="material-symbols-outlined text-success text-[36px]" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                <p className="text-body-sm font-medium text-success">¡Estás al día!</p>
                <p className="text-[11px] text-on-surface-variant">No tienes tareas pendientes por entregar.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {pendingTasks.map((t) => {
                  const todayDate = new Date();
                  todayDate.setHours(0,0,0,0);
                  const limitDate = new Date(t.fecha_limite + 'T00:00:00');
                  const timeDiff = limitDate.getTime() - todayDate.getTime();
                  const diffDays = Math.ceil(timeDiff / (1000 * 3600 * 24));
                  
                  let dateLabel = '';
                  let urgent = false;
                  if (diffDays === 0) {
                    dateLabel = 'Hoy';
                    urgent = true;
                  } else if (diffDays === 1) {
                    dateLabel = 'Mañana';
                    urgent = true;
                  } else if (diffDays < 0) {
                    dateLabel = 'Vencida';
                    urgent = true;
                  } else {
                    dateLabel = limitDate.toLocaleDateString('es-PE', { day: 'numeric', month: 'short' });
                  }

                  return (
                    <div key={t.id} className={`p-3 rounded-lg border ${urgent ? 'bg-error-container/30 border-error/20' : 'bg-surface-container border-surface-container-highest'}`}>
                      <p className={`text-body-sm font-label-md truncate ${urgent ? 'text-error' : 'text-on-surface'}`}>{t.titulo}</p>
                      <div className="flex justify-between mt-1">
                        <span className="text-label-sm text-on-surface-variant">{t.curso}</span>
                        <span className={`text-label-sm ${urgent ? 'text-error font-semibold' : 'text-on-surface-variant'}`}>{dateLabel}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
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
