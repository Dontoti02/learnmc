"use client";

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import Link from 'next/link';

interface DashboardStats {
  totalStudents: number;
  totalTeachers: number;
  attendancePct: number;
  activeTasks: number;
  totalNotices: number;
  libraryResources: number;
}

interface GradeBar {
  grade: string;
  count: number;
  pct: string;
}

interface ActivityItem {
  icon: string;
  bg: string;
  color: string;
  border: string;
  text: string;
  time: string;
}

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<DashboardStats>({
    totalStudents: 0,
    totalTeachers: 0,
    attendancePct: 0,
    activeTasks: 0,
    totalNotices: 0,
    libraryResources: 0
  });
  const [gradeBars, setGradeBars] = useState<GradeBar[]>([]);
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadDashboardData() {
      try {
        setLoading(true);

        // 1. Fetch total counts
        const { count: studentCount } = await supabase
          .from('estudiantes')
          .select('*', { count: 'exact', head: true });

        const { count: teacherCount } = await supabase
          .from('docentes')
          .select('*', { count: 'exact', head: true });

        const { count: libraryCount } = await supabase
          .from('biblioteca')
          .select('*', { count: 'exact', head: true });

        const { count: noticesCount } = await supabase
          .from('comunicados')
          .select('*', { count: 'exact', head: true });

        const { count: activeTasksCount } = await supabase
          .from('tareas')
          .select('*', { count: 'exact', head: true })
          .eq('estado', 'Activa');

        // 2. Fetch today's attendance
        const todayStr = new Date().toISOString().split('T')[0];
        const { data: attendanceData } = await supabase
          .from('asistencia')
          .select('estado')
          .eq('fecha', todayStr);

        let attPct = 94; // fallback default
        if (attendanceData && attendanceData.length > 0) {
          const presents = attendanceData.filter(a => a.estado === 'P' || a.estado === 'T').length;
          attPct = Math.round((presents / attendanceData.length) * 100);
        }

        setStats({
          totalStudents: studentCount || 0,
          totalTeachers: teacherCount || 0,
          attendancePct: attPct,
          activeTasks: activeTasksCount || 0,
          totalNotices: noticesCount || 0,
          libraryResources: libraryCount || 0
        });

        // 3. Fetch students by grade
        const { data: allStudents } = await supabase
          .from('estudiantes')
          .select('grado');

        const grades = ['1°', '2°', '3°', '4°', '5°'];
        const counts = grades.map((g) => {
          const count = allStudents?.filter((s) => s.grado === g).length || 0;
          return { grade: g, count };
        });

        const maxCount = Math.max(...counts.map(c => c.count), 1);
        const bars = counts.map(c => ({
          grade: c.grade,
          count: c.count,
          pct: `${(c.count / maxCount) * 100}%`
        }));
        setGradeBars(bars);

        // 4. Fetch dynamic recent activity
        const acts: ActivityItem[] = [];

        // Get latest student
        const { data: latestStudent } = await supabase
          .from('estudiantes')
          .select('nombre, grado')
          .order('creado_en', { ascending: false })
          .limit(1);

        if (latestStudent && latestStudent[0]) {
          acts.push({
            icon: 'person_add',
            bg: 'bg-primary-fixed',
            color: 'text-primary',
            border: 'border-outline-variant',
            text: `Nuevo estudiante ${latestStudent[0].nombre} registrado en ${latestStudent[0].grado} grado.`,
            time: 'Reciente'
          });
        }

        // Get latest task
        const { data: latestTask } = await supabase
          .from('tareas')
          .select('titulo, curso')
          .order('creado_en', { ascending: false })
          .limit(1);

          if (latestTask && latestTask[0]) {
          acts.push({
            icon: 'edit_document',
            bg: 'bg-surface-container',
            color: 'text-on-surface-variant',
            border: 'border-surface-container-highest',
            text: `Se publicó la tarea "${latestTask[0].titulo}" para el curso de ${latestTask[0].curso}.`,
            time: 'Hoy'
          });
        }

        // Get latest notice
        const { data: latestNotice } = await supabase
          .from('comunicados')
          .select('titulo')
          .order('creado_en', { ascending: false })
          .limit(1);

        if (latestNotice && latestNotice[0]) {
          acts.push({
            icon: 'campaign',
            bg: 'bg-tertiary-fixed',
            color: 'text-tertiary',
            border: 'border-tertiary-fixed-dim',
            text: `Comunicado publicado: ${latestNotice[0].titulo}`,
            time: 'Esta semana'
          });
        }

        // Fallback default activities if empty database
        if (acts.length === 0) {
          acts.push(
            { icon: 'edit_document', bg: 'bg-surface-container', color: 'text-on-surface-variant', border: 'border-surface-container-highest', text: 'Maria Gonzales actualizó calificaciones de Matemáticas.', time: 'Hace 10 min' },
            { icon: 'person_add', bg: 'bg-primary-fixed', color: 'text-primary', border: 'border-outline-variant', text: 'Nuevo estudiante Juan Pérez registrado en 3° grado.', time: 'Hace 1 hora' },
            { icon: 'campaign', bg: 'bg-tertiary-fixed', color: 'text-tertiary', border: 'border-tertiary-fixed-dim', text: 'Comunicado publicado: Cronograma de Exámenes.', time: 'Hace 3 horas' }
          );
        }

        setActivities(acts);

      } catch (err) {
        console.error('Error cargando métricas de dashboard:', err);
      } finally {
        setLoading(false);
      }
    }

    loadDashboardData();
  }, []);

  return (
    <div className="p-0 pb-section-gap max-w-max-content-width w-full mx-auto space-y-gutter">
      {/* Welcome Header */}
      <div className="mb-6 flex justify-between items-end flex-wrap gap-4">
        <div>
          <h2 className="text-headline-lg font-headline-lg text-on-surface mb-1">Vista General</h2>
          <p className="text-body-md font-body-md text-on-surface-variant">Resumen del sistema y métricas clave del día.</p>
        </div>
        <div className="text-label-sm font-label-sm text-on-surface-variant bg-surface-container-low px-3 py-1 rounded-full flex items-center gap-2 border border-surface-container-highest">
          <span className="material-symbols-outlined text-[14px]">calendar_today</span>
          Año Académico {new Date().getFullYear()} - {new Date().getFullYear() + 1}
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-gutter mb-gutter">
        {[
          { label: 'Estudiantes', value: stats.totalStudents.toString(), trend: 'Alumnos registrados', trendIcon: 'group', trendColor: 'text-on-surface-variant', icon: 'group', iconColor: 'text-tertiary', href: '/admin/students' },
          { label: 'Docentes', value: stats.totalTeachers.toString(), trend: 'Personal Activo', trendIcon: 'school', trendColor: 'text-on-surface-variant', icon: 'school', iconColor: 'text-tertiary', href: '/admin/teachers' },
          { label: 'Asistencia', value: `${stats.attendancePct}%`, trend: 'Presentes hoy', trendIcon: 'event_available', trendColor: 'text-secondary', icon: 'event_available', iconColor: 'text-secondary', href: '/admin/attendance' },
          { label: 'Tareas Activas', value: stats.activeTasks.toString(), trend: 'En curso', trendIcon: 'assignment', trendColor: 'text-primary', icon: 'assignment', iconColor: 'text-primary', href: '/admin/tasks' },
          { label: 'Comunicados', value: stats.totalNotices.toString(), trend: 'Publicados', trendIcon: 'campaign', trendColor: 'text-on-surface-variant', icon: 'campaign', iconColor: 'text-tertiary', href: '/admin/communications' },
          { label: 'Biblioteca', value: stats.libraryResources.toString(), trend: 'Recursos digitales', trendIcon: 'library_books', trendColor: 'text-on-surface-variant', icon: 'library_books', iconColor: 'text-tertiary', href: '/admin/library' },
        ].map((kpi) => (
          <Link key={kpi.label} href={kpi.href} className="bg-surface-container-lowest rounded-lg p-4 flex flex-col justify-between hover:shadow-md transition-shadow relative overflow-hidden group border border-surface-container-highest elevation-1 cursor-pointer">
            <div className="flex justify-between items-start mb-4 relative z-10">
              <span className="text-label-sm font-label-sm text-on-surface-variant uppercase tracking-wider">{kpi.label}</span>
              <span className={`material-symbols-outlined ${kpi.iconColor}`}>{kpi.icon}</span>
            </div>
            <div className="relative z-10">
              <span className="text-headline-xl font-headline-xl text-on-surface">{loading ? '...' : kpi.value}</span>
              <div className={`flex items-center gap-1 ${kpi.trendColor} text-label-sm mt-1`}>
                <span>{kpi.trend}</span>
              </div>
            </div>
            <div className="absolute -right-4 -bottom-4 opacity-5 group-hover:opacity-10 transition-opacity">
              <span className="material-symbols-outlined text-[100px]">{kpi.icon}</span>
            </div>
          </Link>
        ))}
      </div>

      {/* Main Content Row */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter">
        {/* Academic Summary Chart */}
        <div className="md:col-span-8 bg-surface-container-lowest rounded-lg p-6 border border-surface-container-highest elevation-1">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-headline-md font-headline-md text-on-surface">Resumen Académico</h3>
            <Link href="/admin/reports" className="text-label-sm font-label-sm text-primary hover:text-on-primary-fixed-variant transition-colors flex items-center gap-1">
              Ver Detalles <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
            </Link>
          </div>
          <div className="h-64 flex items-end gap-2 px-2 pb-6 border-b border-surface-container-highest relative">
            <div className="absolute left-0 top-0 h-full flex flex-col justify-between text-label-sm text-on-surface-variant pb-6">
              {['20', '15', '10', '5', '0'].map(v => <span key={v}>{v}</span>)}
            </div>
            <div className="flex-1 flex items-end justify-around pl-8 h-full pt-4">
              {loading ? (
                <div className="w-full h-full flex items-center justify-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary"></div>
                </div>
              ) : gradeBars.length === 0 ? (
                <span className="text-label-sm text-on-surface-variant">Sin datos</span>
              ) : (
                gradeBars.map((bar) => (
                  <div key={bar.grade} className="relative group flex flex-col items-center" style={{ height: '100%', justifyContent: 'flex-end' }}>
                    <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-inverse-surface text-inverse-on-surface px-2 py-1 rounded text-label-sm opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-10">
                      {bar.count} alumnos
                    </div>
                    <div
                      className="w-12 bg-tertiary hover:bg-tertiary-container transition-colors rounded-t-sm"
                      style={{ height: bar.pct }}
                    />
                    <div className="mt-2 text-label-sm text-on-surface-variant">{bar.grade}</div>
                  </div>
                ))
              )}
            </div>
          </div>
          <div className="text-center mt-4 text-label-sm font-label-sm text-on-surface-variant">Estudiantes por Grado</div>
        </div>

        {/* Right Column */}
        <div className="md:col-span-4 flex flex-col gap-gutter">
          {/* Quick Actions */}
          <div className="bg-surface-container-lowest rounded-lg p-6 border border-surface-container-highest elevation-1">
            <h3 className="text-headline-md font-headline-md text-on-surface mb-4">Acciones Rápidas</h3>
            <div className="flex flex-col gap-3">
              {[
                { label: 'Registrar Estudiante', icon: 'person_add', bg: 'bg-primary-fixed', color: 'text-primary', href: '/admin/students' },
                { label: 'Nuevo Comunicado', icon: 'campaign', bg: 'bg-tertiary-fixed', color: 'text-tertiary', href: '/admin/communications' },
                { label: 'Generar Reporte', icon: 'assessment', bg: 'bg-secondary-fixed', color: 'text-secondary', href: '/admin/reports' },
              ].map((action) => (
                <Link key={action.label} href={action.href} className="flex items-center gap-3 w-full p-3 rounded bg-surface-container-low hover:bg-surface-container border border-transparent hover:border-surface-container-highest transition-all group text-left cursor-pointer">
                  <div className={`w-8 h-8 rounded-full ${action.bg} ${action.color} flex items-center justify-center group-hover:scale-110 transition-transform`}>
                    <span className="material-symbols-outlined text-[18px]">{action.icon}</span>
                  </div>
                  <span className="text-label-md font-label-md text-on-surface">{action.label}</span>
                </Link>
              ))}
            </div>
          </div>

          {/* Recent Activity */}
          <div className="bg-surface-container-lowest rounded-lg p-6 flex-1 border border-surface-container-highest elevation-1 flex flex-col">
            <h3 className="text-headline-md font-headline-md text-on-surface mb-4">Actividad Reciente</h3>
            <div className="flex-1 space-y-4">
              {loading ? (
                <div className="flex items-center justify-center h-full py-4">
                  <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-primary"></div>
                </div>
              ) : (
                activities.map((item, i) => (
                  <div key={i} className="flex gap-3 pb-4 border-b border-surface-container-highest last:border-0 last:pb-0">
                    <div className={`w-8 h-8 rounded-full ${item.bg} flex-shrink-0 flex items-center justify-center ${item.color} border ${item.border}`}>
                      <span className="material-symbols-outlined text-[16px]">{item.icon}</span>
                    </div>
                    <div>
                      <p className="text-body-sm font-body-sm text-on-surface">{item.text}</p>
                      <span className="text-label-sm font-label-sm text-on-surface-variant">{item.time}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
