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

interface AttendanceRecord {
  id: string;
  estudiante_id: string;
  fecha: string;
  estado: string; // P, T, F
  notas: string | null;
}

interface MonthSummary {
  month: string;
  present: number;
  late: number;
  absent: number;
  total: number;
  pct: number;
}

const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

const statusStyle: Record<string, string> = {
  'Presente': 'bg-secondary-container/20 text-on-secondary-container border border-secondary/20',
  'Tardanza': 'bg-tertiary-fixed text-on-tertiary-fixed-variant border border-tertiary/20',
  'Falta': 'bg-error-container text-on-error-container border border-error/20',
};

const statusLabel: Record<string, string> = {
  'P': 'Presente',
  'T': 'Tardanza',
  'F': 'Falta',
};

export default function StudentAttendancePage() {
  const [student, setStudent] = useState<StudentSession | null>(null);
  const [loading, setLoading] = useState(true);
  
  const [kpiStats, setKpiStats] = useState({
    presentes: 0,
    tardanzas: 0,
    faltas: 0,
    asistenciaPct: 100
  });

  const [monthlySummaries, setMonthlySummaries] = useState<MonthSummary[]>([]);
  const [recentDays, setRecentDays] = useState<any[]>([]);

  const loadAttendanceData = async (studentId: string) => {
    try {
      setLoading(true);

      const { data, error } = await supabase
        .from('asistencia')
        .select('*')
        .eq('estudiante_id', studentId)
        .order('fecha', { ascending: false });

      if (error) throw error;

      const records: AttendanceRecord[] = data || [];

      // Compute general stats
      let pres = 0;
      let late = 0;
      let abs = 0;

      records.forEach(r => {
        if (r.estado === 'P') pres++;
        else if (r.estado === 'T') late++;
        else abs++; // Default to falta
      });

      const totalDays = records.length;
      const pct = totalDays > 0 ? Math.round(((pres + late) / totalDays) * 100) : 100;

      setKpiStats({
        presentes: pres,
        tardanzas: late,
        faltas: abs,
        asistenciaPct: pct
      });

      // Group by month
      const monthsMap: Record<number, { present: number; late: number; absent: number; total: number }> = {};
      
      records.forEach(r => {
        if (!r.fecha) return;
        const [year, monthVal, day] = r.fecha.split('-').map(Number);
        const monthIndex = monthVal - 1; // 0-indexed
        
        if (!monthsMap[monthIndex]) {
          monthsMap[monthIndex] = { present: 0, late: 0, absent: 0, total: 0 };
        }

        monthsMap[monthIndex].total++;
        if (r.estado === 'P') monthsMap[monthIndex].present++;
        else if (r.estado === 'T') monthsMap[monthIndex].late++;
        else monthsMap[monthIndex].absent++;
      });

      // Map to monthly summaries sorted by month index ascending
      const summaries: MonthSummary[] = Object.keys(monthsMap)
        .map(key => Number(key))
        .sort((a, b) => a - b)
        .map(monthIndex => {
          const stats = monthsMap[monthIndex];
          const monthPct = stats.total > 0 ? Math.round(((stats.present + stats.late) / stats.total) * 100) : 100;
          return {
            month: MONTH_NAMES[monthIndex],
            present: stats.present,
            late: stats.late,
            absent: stats.absent,
            total: stats.total,
            pct: monthPct
          };
        });

      setMonthlySummaries(summaries);

      // Map recent days for display
      const mappedRecent = records.slice(0, 15).map(r => {
        const [year, monthVal, dayVal] = r.fecha.split('-').map(Number);
        // Display nice date like "Lun 11 Nov" or "Martes, 12 de Noviembre"
        const localDate = new Date(year, monthVal - 1, dayVal);
        const dateString = localDate.toLocaleDateString('es-PE', { weekday: 'short', day: 'numeric', month: 'short' });
        
        // Capitalize first letter
        const formattedDate = dateString.charAt(0).toUpperCase() + dateString.slice(1);
        
        return {
          date: formattedDate,
          status: statusLabel[r.estado] || 'Falta',
          notas: r.notas
        };
      });

      setRecentDays(mappedRecent);

    } catch (err) {
      console.error('Error cargando asistencias del estudiante:', err);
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
          loadAttendanceData(parsed.id);
        } else {
          window.location.href = '/login';
        }
      } else {
        window.location.href = '/login';
      }
    } catch (err) {
      console.error('Error cargando sesión de estudiante en asistencia:', err);
      window.location.href = '/login';
    }
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
        <p className="text-body-md text-on-surface-variant font-medium animate-pulse">Cargando asistencia...</p>
      </div>
    );
  }

  if (!student) return null;

  return (
    <div className="flex flex-col gap-section-gap max-w-max-content-width w-full mx-auto animate-in fade-in duration-200">
      <div>
        <h2 className="text-headline-xl font-headline-xl text-on-surface">Mi Asistencia</h2>
        <p className="text-body-md font-body-md text-on-surface-variant mt-1">Registro de tu asistencia durante el año académico 2024.</p>
      </div>

      {/* Overall stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-gutter">
        {[
          { label: 'Días Presentes', value: kpiStats.presentes.toString(), icon: 'check_circle', color: 'text-secondary', bg: 'bg-secondary-fixed/15 border-secondary/15' },
          { label: 'Tardanzas', value: kpiStats.tardanzas.toString(), icon: 'schedule', color: 'text-tertiary', bg: 'bg-tertiary-fixed/15 border-tertiary/15' },
          { label: 'Faltas', value: kpiStats.faltas.toString(), icon: 'cancel', color: 'text-error', bg: 'bg-error-container/20 border-error/15' },
          { label: '% Asistencia', value: `${kpiStats.asistenciaPct}%`, icon: 'bar_chart', color: 'text-primary', bg: 'bg-surface-container-low border-surface-container-highest' },
        ].map(k => (
          <div key={k.label} className={`${k.bg} rounded-lg p-4 border elevation-1`}>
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
          {monthlySummaries.length === 0 ? (
            <p className="text-body-sm text-on-surface-variant italic py-8 text-center">No hay registros mensuales de asistencia.</p>
          ) : (
            <div className="space-y-5">
              {monthlySummaries.map(m => (
                <div key={m.month}>
                  <div className="flex justify-between text-body-sm mb-2">
                    <span className="font-label-md text-on-surface">{m.month}</span>
                    <div className="flex gap-4 text-label-sm text-on-surface-variant">
                      <span className="text-secondary font-semibold">{m.present}P</span>
                      <span className="text-tertiary font-semibold">{m.late}T</span>
                      <span className="text-error font-semibold">{m.absent}F</span>
                      <span className="font-semibold text-on-surface">{m.pct}%</span>
                    </div>
                  </div>
                  <div className="h-2.5 bg-surface-container-highest rounded-full overflow-hidden flex">
                    <div className="h-full bg-secondary transition-all" style={{ width: `${(m.present / m.total) * 100}%` }} />
                    <div className="h-full bg-tertiary transition-all" style={{ width: `${(m.late / m.total) * 100}%` }} />
                    <div className="h-full bg-error transition-all" style={{ width: `${(m.absent / m.total) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="flex gap-4 mt-6 text-label-sm text-on-surface-variant border-t border-surface-container-high pt-4">
            <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-secondary inline-block" />Presente</span>
            <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-tertiary inline-block" />Tardanza</span>
            <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-error inline-block" />Falta</span>
          </div>
        </div>

        {/* Recent days */}
        <div className="md:col-span-5 bg-surface-container-lowest rounded-lg border border-surface-container-highest p-6 elevation-1 flex flex-col">
          <h3 className="text-headline-md font-headline-md text-on-surface mb-4">Días Recientes</h3>
          {recentDays.length === 0 ? (
            <p className="text-body-sm text-on-surface-variant italic py-8 text-center">No hay registros de días recientes.</p>
          ) : (
            <div className="space-y-3 overflow-y-auto max-h-[350px] pr-1">
              {recentDays.map((d, i) => (
                <div key={i} className="flex justify-between items-center py-2 border-b border-surface-container-highest last:border-0">
                  <div className="flex flex-col">
                    <span className="text-body-sm font-medium text-on-surface">{d.date}</span>
                    {d.notas && <span className="text-[11px] text-on-surface-variant italic max-w-[180px] truncate">{d.notas}</span>}
                  </div>
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-label-sm font-label-sm border ${statusStyle[d.status]}`}>{d.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
