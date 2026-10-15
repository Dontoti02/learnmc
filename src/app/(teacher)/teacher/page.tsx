"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { CourseAssignment, getCourseAssignments } from '@/lib/courseAssignments';
import SmartAlertsWidget from '@/components/teacher/SmartAlertsWidget';

interface TeacherSession {
  id: string;
  nombre: string;
  email: string;
  departamento: string;
  cursos: string[];
  role: string;
}

interface MySection {
  id: string;
  grado: string;
  seccion: string;
  turno: string;
  alumnos_count: number;
}

interface MyTask {
  id: string;
  titulo: string;
  curso: string;
  grado_seccion: string;
  fecha_limite: string;
  estado: string;
  entregas: number;
  total_estudiantes: number;
}

export default function TeacherDashboardPage() {
  const [teacher, setTeacher] = useState<TeacherSession | null>(null);
  const [assignedCourses, setAssignedCourses] = useState<CourseAssignment[]>([]);
  const [tutorSections, setTutorSections] = useState<MySection[]>([]);
  const [tasks, setTasks] = useState<MyTask[]>([]);
  const [totalStudents, setTotalStudents] = useState(0);
  const [attendanceToday, setAttendanceToday] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [today, setToday] = useState('');

  const loadData = async (docenteId: string) => {
    try {
      setLoading(true);

      // 1. Cargar cursos asignados con grado y sección
      const { data: courseAssignments } = await getCourseAssignments(docenteId);
      setAssignedCourses(courseAssignments);

      // 2. Cargar tutorías de aula asignadas en grados_secciones
      const { data: sectData } = await supabase
        .from('grados_secciones')
        .select('id, grado, seccion, turno, alumnos_count')
        .eq('docente_id', docenteId)
        .order('grado')
        .order('seccion');

      const myTutorSections: MySection[] = sectData || [];
      setTutorSections(myTutorSections);

      // 3. Recopilar combinaciones únicas de grado y sección que atiende el docente
      const sectionKeys = new Set<string>();
      const combinedSections: { grado: string; seccion: string }[] = [];

      courseAssignments.forEach(ca => {
        const key = `${ca.grado}-${ca.seccion}`;
        if (!sectionKeys.has(key)) {
          sectionKeys.add(key);
          combinedSections.push({ grado: ca.grado, seccion: ca.seccion });
        }
      });

      myTutorSections.forEach(s => {
        const key = `${s.grado}-${s.seccion}`;
        if (!sectionKeys.has(key)) {
          sectionKeys.add(key);
          combinedSections.push({ grado: s.grado, seccion: s.seccion });
        }
      });

      // Calcular cantidad de estudiantes (únicamente datos reales)
      if (combinedSections.length > 0) {
        const sectionFilters = combinedSections
          .map(s => `and(grado.eq.${s.grado},seccion.eq.${s.seccion})`)
          .join(',');

        const { data: studentsData } = await supabase
          .from('estudiantes')
          .select('id')
          .or(sectionFilters);

        const count = studentsData?.length || 0;
        setTotalStudents(count);

        // 4. Asistencia de hoy (solo con registros reales de asistencia en la base de datos)
        if (studentsData && studentsData.length > 0) {
          const todayStr = new Date().toISOString().split('T')[0];
          const studentIds = studentsData.map(s => s.id);

          const { data: attendanceRecords } = await supabase
            .from('asistencia')
            .select('estudiante_id, estado')
            .in('estudiante_id', studentIds)
            .eq('fecha', todayStr);

          if (attendanceRecords && attendanceRecords.length > 0) {
            const presentCount = attendanceRecords.filter(a => a.estado === 'P').length;
            const pct = Math.round((presentCount / attendanceRecords.length) * 100);
            setAttendanceToday(pct);
          } else {
            setAttendanceToday(null);
          }
        } else {
          setAttendanceToday(null);
        }
      } else {
        setTotalStudents(0);
        setAttendanceToday(null);
      }

      // 5. Cargar tareas activas del docente
      const { data: tasksData } = await supabase
        .from('tareas')
        .select('id, titulo, curso, grado_seccion, fecha_limite, estado, entregas, total_estudiantes')
        .eq('docente_id', docenteId)
        .order('fecha_limite', { ascending: true });

      if (tasksData && tasksData.length > 0) {
        setTasks(tasksData);
      } else {
        // Fallback a tareas generales del curso si docente_id no está asociado
        const courseNames = courseAssignments.map(c => c.curso_nombre);
        if (courseNames.length > 0) {
          const { data: genTasks } = await supabase
            .from('tareas')
            .select('id, titulo, curso, grado_seccion, fecha_limite, estado, entregas, total_estudiantes')
            .in('curso', courseNames)
            .order('fecha_limite', { ascending: true });
          setTasks(genTasks || []);
        } else {
          setTasks([]);
        }
      }

    } catch (err) {
      console.error('Error cargando dashboard del docente:', err);
    } finally {
      setLoading(false);
    }
  };

  // Cargar sesión y datos iniciales
  useEffect(() => {
    const now = new Date();
    setToday(now.toLocaleDateString('es-PE', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
    }));

    const initSession = async () => {
      try {
        const raw = localStorage.getItem('session_user');
        if (raw) {
          const parsed: TeacherSession = JSON.parse(raw);
          setTeacher(parsed);
          await loadData(parsed.id);
        } else {
          // Intentar obtener el primer docente real registrado en la base de datos
          const { data: firstDoc } = await supabase.from('docentes').select('*').limit(1).maybeSingle();
          if (firstDoc) {
            const defaultTeacher: TeacherSession = {
              id: firstDoc.id,
              nombre: firstDoc.nombre,
              email: firstDoc.email,
              departamento: firstDoc.departamento,
              cursos: firstDoc.cursos || [],
              role: 'teacher'
            };
            setTeacher(defaultTeacher);
            await loadData(defaultTeacher.id);
          } else {
            setTeacher(null);
          }
        }
      } catch (e) {
        console.error('Error al inicializar sesión docente:', e);
        setTeacher(null);
      } finally {
        setLoading(false);
      }
    };

    initSession();
  }, []);

  const activeTasks = tasks.filter(t => t.estado === 'Activa');
  const pendingReview = tasks.filter(t => t.entregas < t.total_estudiantes && t.estado === 'Activa');

  const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-primary" />
        <span className="ml-3 text-body-md text-on-surface-variant">Cargando dashboard del docente...</span>
      </div>
    );
  }

  if (!teacher) {
    return (
      <div className="flex flex-col items-center justify-center p-12 bg-surface-container-lowest rounded-2xl border border-surface-container-highest max-w-lg mx-auto text-center mt-12 shadow-sm">
        <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mb-4">
          <span className="material-symbols-outlined text-4xl">school</span>
        </div>
        <h3 className="text-headline-md font-bold text-on-surface">No hay docentes registrados</h3>
        <p className="text-body-sm text-on-surface-variant mt-2 mb-6">
          Actualmente no hay cuentas de docentes en la base de datos de Supabase. Registra docentes en el Panel Administrativo para visualizar este portal con datos reales.
        </p>
        <Link
          href="/admin/teachers"
          className="px-5 py-2.5 bg-primary text-on-primary rounded-xl text-body-sm font-semibold hover:bg-surface-tint flex items-center gap-2 transition-all shadow-sm active:scale-95"
        >
          <span className="material-symbols-outlined text-[18px]">person_add</span>
          Registrar Docente en Administración
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-section-gap max-w-max-content-width w-full mx-auto">
      {/* Header */}
      <div className="flex justify-between items-end flex-wrap gap-4">
        <div>
          <h2 className="text-headline-lg font-headline-lg text-on-surface mb-1 font-bold">
            Bienvenido, {teacher ? `Prof. ${teacher.nombre}` : 'Docente'}
          </h2>
          <p className="text-body-md font-body-md text-on-surface-variant">
            {teacher?.departamento || 'Departamento Académico'}
            {assignedCourses.length > 0 && ` — ${assignedCourses.map(a => a.curso_nombre).filter((v, i, a) => a.indexOf(v) === i).join(', ')}`}
          </p>
        </div>
        <div className="text-label-sm font-label-sm text-on-surface-variant bg-surface-container-low px-3 py-1 rounded-full flex items-center gap-2 border border-surface-container-highest">
          <span className="material-symbols-outlined text-[14px]">calendar_today</span>
          {today ? capitalize(today) : '...'}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter">
        {[
          {
            label: 'Cursos Asignados',
            value: assignedCourses.length.toString(),
            icon: 'menu_book',
            color: 'text-primary',
            trend: assignedCourses.length === 0
              ? '0 secciones asignadas'
              : `${assignedCourses.length} ${assignedCourses.length === 1 ? 'sección asignada' : 'secciones asignadas'}`
          },
          {
            label: 'Mis Estudiantes',
            value: totalStudents.toString(),
            icon: 'groups',
            color: 'text-tertiary',
            trend: totalStudents > 0 ? 'En tus secciones y cursos' : 'Sin estudiantes asignados'
          },
          {
            label: 'Asistencia Hoy',
            value: attendanceToday !== null ? `${attendanceToday}%` : '--',
            icon: 'event_available',
            color: 'text-secondary',
            trend: attendanceToday !== null ? 'Estudiantes presentes' : 'Sin registros hoy'
          },
          {
            label: 'Tareas Activas',
            value: activeTasks.length.toString(),
            icon: 'assignment',
            color: 'text-primary',
            trend: `${pendingReview.length} pendientes de revisar`
          },
        ].map(k => (
          <div key={k.label} className="bg-surface-container-lowest rounded-xl p-4 border border-surface-container-highest elevation-1 hover:shadow-md transition-shadow relative overflow-hidden group">
            <div className="flex justify-between items-start mb-3">
              <span className="text-label-sm font-label-sm text-on-surface-variant uppercase tracking-wider font-semibold">{k.label}</span>
              <span className={`material-symbols-outlined ${k.color} text-[24px]`}>{k.icon}</span>
            </div>
            <span className="text-headline-xl font-headline-xl text-on-surface font-bold">{k.value}</span>
            <p className="text-label-sm text-on-surface-variant mt-1">{k.trend}</p>
          </div>
        ))}
      </div>

      {/* SMART ALERTS WIDGET (EL APARTADO SOLICITADO) */}
      <SmartAlertsWidget teacherId={teacher?.id} />

      {/* TWO COLUMNS: ASSIGNED COURSES & TASKS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter">
        {/* Left Column: Cursos Asignados con Grado y Sección */}
        <div className="lg:col-span-7 flex flex-col gap-gutter">
          <div className="bg-surface-container-lowest rounded-xl border border-surface-container-highest p-6 elevation-1">
            <div className="flex justify-between items-center mb-4">
              <div>
                <h3 className="text-headline-md font-headline-md text-on-surface font-bold flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary">school</span>
                  Mis Cursos Asignados
                </h3>
                <p className="text-body-sm text-on-surface-variant">Cursos con sus respectivos grados y secciones a tu cargo</p>
              </div>
              <span className="text-label-sm font-semibold text-primary bg-primary/10 px-2.5 py-1 rounded-full">
                {assignedCourses.length} {assignedCourses.length === 1 ? 'curso' : 'cursos'}
              </span>
            </div>

            {assignedCourses.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center bg-surface-container-low rounded-xl p-6">
                <span className="material-symbols-outlined text-surface-dim text-5xl mb-2">menu_book</span>
                <p className="text-body-sm font-medium text-on-surface">No tienes cursos asignados actualmente.</p>
                <p className="text-label-sm text-on-surface-variant mt-1">
                  El administrador debe asignarte cursos con grado y sección en el panel de Cursos.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {assignedCourses.map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-surface-bright rounded-xl border border-surface-container-highest/70 hover:border-primary/40 hover:shadow-sm transition-all"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-11 h-11 rounded-xl bg-[#6366f1]/10 text-[#6366f1] flex items-center justify-center flex-shrink-0 font-bold">
                        <span className="material-symbols-outlined text-[24px]">menu_book</span>
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-body-md font-bold text-on-surface">{c.curso_nombre}</h4>
                          <span className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${
                            c.turno === 'Mañana' ? 'bg-amber-100 text-amber-800' : 'bg-purple-100 text-purple-800'
                          }`}>
                            Turno {c.turno}
                          </span>
                        </div>
                        <p className="text-label-md font-semibold text-primary mt-0.5">
                          {c.grado} Grado — Sección {c.seccion}
                        </p>
                        <p className="text-[12px] text-on-surface-variant">
                          {c.alumnos_count ?? 0} estudiantes matriculados
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <Link
                        href={`/teacher/grades`}
                        className="px-3 py-1.5 text-[12px] font-semibold text-primary hover:bg-primary/10 rounded-lg border border-primary/20 transition-colors flex items-center gap-1"
                        title="Ver calificaciones de este curso"
                      >
                        <span className="material-symbols-outlined text-[15px]">grade</span>
                        Notas
                      </Link>
                      <Link
                        href={`/teacher/attendance`}
                        className="px-3 py-1.5 text-[12px] font-semibold text-secondary hover:bg-secondary/10 rounded-lg border border-secondary/20 transition-colors flex items-center gap-1"
                        title="Tomar asistencia en esta sección"
                      >
                        <span className="material-symbols-outlined text-[15px]">event_available</span>
                        Asistencia
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Homeroom tutoring if any */}
            {tutorSections.length > 0 && (
              <div className="mt-6 pt-5 border-t border-surface-container-highest">
                <h4 className="text-label-md font-bold text-on-surface mb-3 flex items-center gap-1.5 text-on-surface-variant">
                  <span className="material-symbols-outlined text-[18px]">supervisor_account</span>
                  Tutoría de Aula Asignada
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {tutorSections.map(s => (
                    <div key={s.id} className="p-3 bg-surface-container-low rounded-lg border border-surface-container-highest flex items-center justify-between">
                      <div>
                        <p className="text-body-sm font-semibold text-on-surface">{s.grado} Grado — Sección {s.seccion}</p>
                        <p className="text-[12px] text-on-surface-variant">{s.alumnos_count} alumnos · {s.turno}</p>
                      </div>
                      <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                        Tutor
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Pending Tasks to Review */}
          <div className="bg-surface-container-lowest rounded-xl border border-surface-container-highest p-6 elevation-1">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-headline-md font-headline-md text-on-surface font-bold">Tareas Pendientes de Revisar</h3>
              <Link href="/teacher/tasks" className="text-label-sm text-primary hover:underline flex items-center gap-1 font-semibold">
                Ver todo <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
              </Link>
            </div>
            {pendingReview.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-6 text-center">
                <span className="material-symbols-outlined text-secondary text-4xl mb-2" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                <p className="text-body-sm text-on-surface-variant">No hay tareas pendientes de revisar.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {pendingReview.slice(0, 4).map(t => {
                  const dueDate = new Date(t.fecha_limite + 'T00:00:00');
                  const todayDate = new Date();
                  todayDate.setHours(0, 0, 0, 0);
                  const diffDays = Math.ceil((dueDate.getTime() - todayDate.getTime()) / (1000 * 60 * 60 * 24));
                  const dueLabel = diffDays === 0 ? 'Hoy' : diffDays === 1 ? 'Mañana' : diffDays < 0 ? 'Vencida' : `${diffDays} días`;
                  const pending = t.total_estudiantes - t.entregas;
                  return (
                    <div key={t.id} className="flex items-center justify-between p-3.5 bg-surface-bright border border-surface-container-highest rounded-lg">
                      <div>
                        <p className="text-body-sm font-semibold text-on-surface">{t.titulo}</p>
                        <p className="text-label-sm text-on-surface-variant">{pending} sin entregar · {t.grado_seccion} · {t.curso}</p>
                      </div>
                      <span className={`text-[12px] font-semibold px-2.5 py-1 rounded-full ${
                        diffDays < 0 ? 'bg-rose-100 text-rose-700' : diffDays <= 1 ? 'bg-amber-100 text-amber-800' : 'bg-surface-container text-on-surface-variant'
                      }`}>
                        {dueLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: All Tasks and Quick Actions */}
        <div className="lg:col-span-5 flex flex-col gap-gutter">
          <div className="bg-surface-container-lowest rounded-xl border border-surface-container-highest p-6 elevation-1">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-headline-md font-headline-md text-on-surface font-bold">Mis Tareas</h3>
              <Link href="/teacher/tasks" className="text-label-sm text-primary hover:underline flex items-center gap-1 font-semibold">
                Gestionar <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
              </Link>
            </div>
            {tasks.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <span className="material-symbols-outlined text-surface-dim text-5xl mb-2">assignment</span>
                <p className="text-body-sm text-on-surface-variant">No tienes tareas registradas.</p>
                <Link
                  href="/teacher/tasks"
                  className="mt-3 px-3 py-1.5 bg-primary text-on-primary rounded-lg text-body-sm font-medium hover:bg-surface-tint"
                >
                  Crear mi primera tarea
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {tasks.slice(0, 5).map(t => {
                  const pct = t.total_estudiantes > 0 ? Math.round((t.entregas / t.total_estudiantes) * 100) : 0;
                  return (
                    <div key={t.id} className="p-3 bg-surface-bright border border-surface-container-highest rounded-lg">
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div>
                          <p className="text-body-sm font-semibold text-on-surface line-clamp-1">{t.titulo}</p>
                          <p className="text-label-sm text-on-surface-variant">{t.curso} · {t.grado_seccion}</p>
                        </div>
                        <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full flex-shrink-0 ${
                          t.estado === 'Activa' ? 'bg-emerald-100 text-emerald-800' : t.estado === 'Vencida' ? 'bg-rose-100 text-rose-800' : 'bg-surface-container text-on-surface-variant'
                        }`}>
                          {t.estado}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-surface-container rounded-full overflow-hidden">
                          <div
                            className="h-full bg-primary rounded-full transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-[12px] font-medium text-on-surface-variant">{t.entregas}/{t.total_estudiantes}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Quick Access Card */}
          <div className="bg-gradient-to-br from-indigo-50 to-blue-50 dark:from-surface-container dark:to-surface-container-high rounded-xl border border-indigo-100 dark:border-surface-container-highest p-5">
            <h4 className="text-body-md font-bold text-on-surface mb-2 flex items-center gap-2">
              <span className="material-symbols-outlined text-[#6366f1]">bolt</span>
              Acciones Rápidas
            </h4>
            <div className="grid grid-cols-2 gap-2 mt-3">
              <Link
                href="/teacher/grades"
                className="p-3 bg-white dark:bg-surface-container-lowest rounded-lg border border-surface-container-highest hover:border-primary text-center transition-all hover:shadow-xs group"
              >
                <span className="material-symbols-outlined text-primary text-[24px] group-hover:scale-110 transition-transform">edit_note</span>
                <p className="text-[12px] font-bold text-on-surface mt-1">Calificar Alumnos</p>
              </Link>
              <Link
                href="/teacher/attendance"
                className="p-3 bg-white dark:bg-surface-container-lowest rounded-lg border border-surface-container-highest hover:border-primary text-center transition-all hover:shadow-xs group"
              >
                <span className="material-symbols-outlined text-secondary text-[24px] group-hover:scale-110 transition-transform">checklist</span>
                <p className="text-[12px] font-bold text-on-surface mt-1">Pasar Lista</p>
              </Link>
              <Link
                href="/teacher/tasks"
                className="p-3 bg-white dark:bg-surface-container-lowest rounded-lg border border-surface-container-highest hover:border-primary text-center transition-all hover:shadow-xs group"
              >
                <span className="material-symbols-outlined text-tertiary text-[24px] group-hover:scale-110 transition-transform">add_task</span>
                <p className="text-[12px] font-bold text-on-surface mt-1">Nueva Tarea</p>
              </Link>
              <Link
                href="/teacher/students"
                className="p-3 bg-white dark:bg-surface-container-lowest rounded-lg border border-surface-container-highest hover:border-primary text-center transition-all hover:shadow-xs group"
              >
                <span className="material-symbols-outlined text-indigo-500 text-[24px] group-hover:scale-110 transition-transform">badge</span>
                <p className="text-[12px] font-bold text-on-surface mt-1">Mis Alumnos</p>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
