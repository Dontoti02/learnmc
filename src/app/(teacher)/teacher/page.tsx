"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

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
  const [sections, setSections] = useState<MySection[]>([]);
  const [tasks, setTasks] = useState<MyTask[]>([]);
  const [totalStudents, setTotalStudents] = useState(0);
  const [attendanceToday, setAttendanceToday] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [today, setToday] = useState('');

  const loadData = async (docenteId: string) => {
    try {
      setLoading(true);

      // 1. Load sections assigned to this teacher
      const { data: sectData } = await supabase
        .from('grados_secciones')
        .select('id, grado, seccion, turno, alumnos_count')
        .eq('docente_id', docenteId)
        .order('grado')
        .order('seccion');

      const mySecions: MySection[] = sectData || [];
      setSections(mySecions);

      // Total students from their sections
      const total = mySecions.reduce((sum, s) => sum + (s.alumnos_count || 0), 0);
      setTotalStudents(total);

      // 2. Load active tasks for this teacher
      const { data: tasksData } = await supabase
        .from('tareas')
        .select('id, titulo, curso, grado_seccion, fecha_limite, estado, entregas, total_estudiantes')
        .eq('docente_id', docenteId)
        .order('fecha_limite', { ascending: true });

      setTasks(tasksData || []);

      // 3. Attendance today: get student IDs from teacher's sections, then count presence
      if (mySecions.length > 0) {
        const todayStr = new Date().toISOString().split('T')[0];

        // Build OR query for all grade+section combos
        const sectionFilters = mySecions
          .map(s => `and(grado.eq.${s.grado},seccion.eq.${s.seccion})`)
          .join(',');

        const { data: studentsInSections } = await supabase
          .from('estudiantes')
          .select('id')
          .or(sectionFilters);

        if (studentsInSections && studentsInSections.length > 0) {
          const studentIds = studentsInSections.map(s => s.id);

          const { data: presentToday } = await supabase
            .from('asistencia')
            .select('estudiante_id')
            .in('estudiante_id', studentIds)
            .eq('fecha', todayStr)
            .eq('estado', 'P');

          const pct = studentsInSections.length > 0
            ? Math.round(((presentToday?.length || 0) / studentsInSections.length) * 100)
            : 0;
          setAttendanceToday(pct);
        }
      }
    } catch (err) {
      console.error('Error cargando dashboard del docente:', err);
    } finally {
      setLoading(false);
    }
  };

  // Load session and data
  useEffect(() => {
    // Format today's date in Spanish
    const now = new Date();
    setToday(now.toLocaleDateString('es-PE', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
    }));

    // Read session from localStorage
    try {
      const raw = localStorage.getItem('session_user');
      if (raw) {
        const parsed: TeacherSession = JSON.parse(raw);
        setTeacher(parsed);
        loadData(parsed.id);
      }
    } catch {
      setLoading(false);
    }
  }, []);

  const activeTasks = tasks.filter(t => t.estado === 'Activa');
  const pendingReview = tasks.filter(t => t.entregas < t.total_estudiantes && t.estado === 'Activa');

  const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-primary" />
        <span className="ml-3 text-body-md text-on-surface-variant">Cargando dashboard...</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-section-gap max-w-max-content-width w-full mx-auto">
      {/* Header */}
      <div className="flex justify-between items-end flex-wrap gap-4">
        <div>
          <h2 className="text-headline-lg font-headline-lg text-on-surface mb-1">
            Bienvenido, {teacher ? `Prof. ${teacher.nombre.split(' ')[0]}` : 'Docente'}
          </h2>
          <p className="text-body-md font-body-md text-on-surface-variant">
            {teacher?.departamento || 'Sin departamento asignado'}
            {teacher?.cursos && teacher.cursos.length > 0 && ` — ${teacher.cursos.slice(0, 2).join(', ')}`}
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
            label: 'Mis Estudiantes',
            value: totalStudents.toString(),
            icon: 'group',
            color: 'text-tertiary',
            trend: `${sections.length} sección${sections.length !== 1 ? 'es' : ''} asignada${sections.length !== 1 ? 's' : ''}`
          },
          {
            label: 'Asistencia Hoy',
            value: attendanceToday !== null ? `${attendanceToday}%` : 'N/D',
            icon: 'event_available',
            color: 'text-secondary',
            trend: 'Estudiantes presentes'
          },
          {
            label: 'Tareas Activas',
            value: activeTasks.length.toString(),
            icon: 'assignment',
            color: 'text-primary',
            trend: `${pendingReview.length} pendientes de revisar`
          },
          {
            label: 'Mis Cursos',
            value: (teacher?.cursos?.length || 0).toString(),
            icon: 'menu_book',
            color: 'text-tertiary',
            trend: teacher?.cursos?.slice(0, 1).join('') || 'Sin cursos'
          },
        ].map(k => (
          <div key={k.label} className="bg-surface-container-lowest rounded-lg p-4 border border-surface-container-highest elevation-1 hover:shadow-md transition-shadow relative overflow-hidden group">
            <div className="flex justify-between items-start mb-4">
              <span className="text-label-sm font-label-sm text-on-surface-variant uppercase tracking-wider">{k.label}</span>
              <span className={`material-symbols-outlined ${k.color}`} style={{ fontVariationSettings: "'FILL' 1" }}>{k.icon}</span>
            </div>
            <span className="text-headline-xl font-headline-xl text-on-surface">{k.value}</span>
            <p className="text-label-sm text-on-surface-variant mt-1">{k.trend}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter">
        {/* My Sections */}
        <div className="md:col-span-7 flex flex-col gap-gutter">
          <div className="bg-surface-container-lowest rounded-lg border border-surface-container-highest p-6 elevation-1">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-headline-md font-headline-md text-on-surface">Mis Secciones</h3>
              <span className="text-label-sm text-on-surface-variant">{sections.length} asignadas</span>
            </div>
            {sections.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <span className="material-symbols-outlined text-surface-dim text-5xl mb-2">groups</span>
                <p className="text-body-sm text-on-surface-variant">No tienes secciones asignadas aún.</p>
                <p className="text-label-sm text-on-surface-variant mt-1">El administrador debe asignarte en Grados y Secciones.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {sections.map(s => (
                  <div key={s.id} className="flex items-center gap-4 p-4 bg-surface-container rounded-lg hover:bg-surface-container-high transition-colors">
                    <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center flex-shrink-0">
                      <span className="material-symbols-outlined text-on-primary text-[20px]">groups</span>
                    </div>
                    <div className="flex-1">
                      <p className="text-body-sm font-label-md text-on-surface">
                        {s.grado} Grado — Sección {s.seccion}
                      </p>
                      <p className="text-label-sm text-on-surface-variant">
                        {s.alumnos_count} estudiantes · Turno {s.turno}
                      </p>
                    </div>
                    <span className={`text-label-sm px-2 py-0.5 rounded-full font-label-sm ${s.turno === 'Mañana' ? 'bg-tertiary-fixed text-on-tertiary-fixed-variant' : 'bg-secondary-fixed text-on-secondary-fixed-variant'}`}>
                      {s.turno}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Pending tasks */}
          <div className="bg-surface-container-lowest rounded-lg border border-surface-container-highest p-6 elevation-1">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-headline-md font-headline-md text-on-surface">Tareas Pendientes de Revisar</h3>
              <Link href="/teacher/tasks" className="text-label-sm text-primary hover:underline flex items-center gap-1">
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
                  const today = new Date();
                  today.setHours(0, 0, 0, 0);
                  const diffDays = Math.ceil((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
                  const dueLabel = diffDays === 0 ? 'Hoy' : diffDays === 1 ? 'Mañana' : diffDays < 0 ? 'Vencida' : `${diffDays} días`;
                  const pending = t.total_estudiantes - t.entregas;
                  return (
                    <div key={t.id} className="flex items-center justify-between p-3 bg-surface-container rounded-lg">
                      <div>
                        <p className="text-body-sm font-label-md text-on-surface">{t.titulo}</p>
                        <p className="text-label-sm text-on-surface-variant">{pending} sin entregar · {t.grado_seccion} · Vence: {dueLabel}</p>
                      </div>
                      <span className={`text-label-sm px-2 py-0.5 rounded-full ${diffDays < 0 ? 'bg-error-container text-on-error-container' : diffDays <= 1 ? 'bg-tertiary-fixed text-on-tertiary-fixed-variant' : 'bg-surface-container-high text-on-surface-variant'}`}>
                        {dueLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* All tasks summary */}
        <div className="md:col-span-5 bg-surface-container-lowest rounded-lg border border-surface-container-highest p-6 elevation-1">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-headline-md font-headline-md text-on-surface">Mis Tareas</h3>
            <Link href="/teacher/tasks" className="text-label-sm text-primary hover:underline flex items-center gap-1">
              Ver todo <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
            </Link>
          </div>
          {tasks.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <span className="material-symbols-outlined text-surface-dim text-5xl mb-2">assignment</span>
              <p className="text-body-sm text-on-surface-variant">No tienes tareas registradas.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {tasks.slice(0, 6).map(t => {
                const pct = t.total_estudiantes > 0 ? Math.round((t.entregas / t.total_estudiantes) * 100) : 0;
                return (
                  <div key={t.id} className="p-3 bg-surface-container rounded-lg">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div>
                        <p className="text-body-sm font-label-md text-on-surface line-clamp-1">{t.titulo}</p>
                        <p className="text-label-sm text-on-surface-variant">{t.curso} · {t.grado_seccion}</p>
                      </div>
                      <span className={`text-label-sm px-2 py-0.5 rounded-full flex-shrink-0 ${t.estado === 'Activa' ? 'bg-secondary-container/30 text-on-secondary-container' : t.estado === 'Vencida' ? 'bg-error-container text-on-error-container' : 'bg-surface-container-high text-on-surface-variant'}`}>
                        {t.estado}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-surface-container-highest rounded-full overflow-hidden">
                        <div
                          className="h-full bg-primary rounded-full transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="text-label-sm text-on-surface-variant">{t.entregas}/{t.total_estudiantes}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
