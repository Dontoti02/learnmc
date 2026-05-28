"use client";

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

interface Student {
  id: string; // ID
  nombre: string;
  grado: string;
  seccion: string;
}

interface AttendanceRecord {
  estudiante_id: string;
  fecha: string;
  estado: 'P' | 'T' | 'F';
}

const statusBadge: Record<string, string> = {
  P: 'bg-secondary-container/20 text-on-secondary-container',
  T: 'bg-tertiary-fixed text-on-tertiary-fixed-variant',
  F: 'bg-error-container text-on-error-container',
  '-': 'bg-surface-container text-on-surface-variant'
};

const statusLabel: Record<string, string> = {
  P: 'Presente',
  T: 'Tardanza',
  F: 'Falta',
  '-': 'Sin Registro'
};

export default function AttendancePage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGrade, setSelectedGrade] = useState('');

  // Calculate start (Monday) and end (Friday) of the week for the selected date
  const getWeekRange = (dateStr: string) => {
    // Treat the date in local timezone to avoid off-by-one day errors
    const [year, month, day] = dateStr.split('-').map(Number);
    const dateObj = new Date(year, month - 1, day);
    const dayOfWeek = dateObj.getDay(); // 0 is Sunday, 1 is Monday, etc.
    
    // Monday offset
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(dateObj);
    monday.setDate(dateObj.getDate() + mondayOffset);

    const weekDays: string[] = [];
    for (let i = 0; i < 5; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      
      // format YYYY-MM-DD manually to prevent UTC shift
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const dayVal = String(d.getDate()).padStart(2, '0');
      weekDays.push(`${y}-${m}-${dayVal}`);
    }

    return weekDays;
  };

  const weekDays = getWeekRange(selectedDate);
  const startOfWeek = weekDays[0];
  const endOfWeek = weekDays[4];

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        // Load all students
        const { data: studentsData, error: studentsErr } = await supabase
          .from('estudiantes')
          .select('id, nombre, grado, seccion')
          .order('nombre', { ascending: true });

        if (studentsErr) throw studentsErr;

        // Load attendance for the selected week
        const { data: attData, error: attErr } = await supabase
          .from('asistencia')
          .select('estudiante_id, fecha, estado')
          .gte('fecha', startOfWeek)
          .lte('fecha', endOfWeek);

        if (attErr) throw attErr;

        if (studentsData) setStudents(studentsData);
        if (attData) setAttendance(attData as unknown as AttendanceRecord[]);
      } catch (err) {
        console.error('Error cargando asistencia:', err);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [startOfWeek, endOfWeek]);

  // Process rows
  const processedRows = students.map((s) => {
    // Map Monday to Friday statuses
    const dailyStatus = weekDays.map((day) => {
      const rec = attendance.find(a => a.estudiante_id === s.id && a.fecha === day);
      return rec ? rec.estado : '-';
    });

    const presentCount = dailyStatus.filter(d => d === 'P').length;
    const registeredCount = dailyStatus.filter(d => d !== '-').length;
    const pct = registeredCount > 0 ? Math.round((presentCount / registeredCount) * 100) : 0;

    return {
      id: s.id,
      name: s.nombre,
      grade: `${s.grado} ${s.seccion}`,
      gradoSolo: s.grado,
      days: dailyStatus,
      pct
    };
  });

  // Filter rows
  const filteredRows = processedRows.filter((row) => {
    const matchesSearch =
      row.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      row.id.includes(searchQuery);

    const matchesGrade = selectedGrade === '' || row.gradoSolo === selectedGrade;

    return matchesSearch && matchesGrade;
  });

  // Calculate high-level KPIs based on the selected date (daily snapshot)
  const dailyAttendance = students.map((s) => {
    const rec = attendance.find(a => a.estudiante_id === s.id && a.fecha === selectedDate);
    return rec ? rec.estado : '-';
  });

  const snapshotP = dailyAttendance.filter(d => d === 'P').length;
  const snapshotT = dailyAttendance.filter(d => d === 'T').length;
  const snapshotF = dailyAttendance.filter(d => d === 'F').length;
  const snapshotUnregistered = dailyAttendance.filter(d => d === '-').length;

  const totalRegisteredToday = snapshotP + snapshotT + snapshotF;
  const attendancePct = totalRegisteredToday > 0 ? Math.round(((snapshotP + snapshotT) / totalRegisteredToday) * 100) : 0;

  return (
    <div className="flex flex-col gap-section-gap max-w-max-content-width w-full mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-headline-xl font-headline-xl text-on-surface">Control de Asistencia</h2>
          <p className="text-body-md font-body-md text-on-surface-variant mt-1">Registro y seguimiento de asistencia diaria de estudiantes.</p>
        </div>
        <div className="flex gap-3">
          <button className="flex items-center gap-2 border border-outline-variant px-4 py-2 rounded-DEFAULT text-label-md font-label-md text-on-surface hover:bg-surface-container-low transition-colors">
            <span className="material-symbols-outlined text-[18px]">download</span>Exportar
          </button>
          <button className="flex items-center gap-2 bg-primary text-on-primary px-4 py-2 rounded-DEFAULT text-label-md font-label-md hover:bg-surface-tint transition-colors">
            <span className="material-symbols-outlined text-[18px]">add</span>Registrar Hoy
          </button>
        </div>
      </div>

      {/* Summary for Selected Date */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-gutter">
        {[
          { label: 'Presentes Hoy', value: snapshotP.toString(), pct: `${snapshotP}/${students.length}`, color: 'text-secondary', bg: 'bg-secondary-fixed', icon: 'check_circle' },
          { label: 'Tardanzas Hoy', value: snapshotT.toString(), pct: `${snapshotT}/${students.length}`, color: 'text-tertiary', bg: 'bg-tertiary-fixed', icon: 'schedule' },
          { label: 'Faltas Hoy', value: snapshotF.toString(), pct: `${snapshotF}/${students.length}`, color: 'text-error', bg: 'bg-error-container', icon: 'cancel' },
          { label: 'Sin Registro Hoy', value: snapshotUnregistered.toString(), pct: `${snapshotUnregistered}/${students.length}`, color: 'text-on-surface', bg: 'bg-surface-container', icon: 'group' },
        ].map(k => (
          <div key={k.label} className={`${k.bg} rounded-lg p-4 border border-surface-container-highest elevation-1`}>
            <div className="flex justify-between mb-2">
              <span className="text-label-sm font-label-sm text-on-surface-variant">{k.label}</span>
              <span className={`material-symbols-outlined text-[20px] ${k.color}`} style={{ fontVariationSettings: "'FILL' 1" }}>{k.icon}</span>
            </div>
            <span className={`text-headline-xl font-headline-xl ${k.color}`}>{loading ? '...' : k.value}</span>
            <p className="text-label-sm text-on-surface-variant mt-1">{k.pct} alumnos</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 p-4 bg-surface-container-lowest rounded-lg border border-surface-container-highest">
        <div className="relative flex-1 min-w-[200px]">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]">search</span>
          <input
            className="w-full pl-9 pr-3 py-2 border border-surface-container-highest rounded-DEFAULT text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright"
            placeholder="Buscar estudiante por nombre..."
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
        <input
          type="date"
          className="px-3 py-2 border border-surface-container-highest rounded-DEFAULT text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
        />
      </div>

      {/* Table */}
      <div className="bg-surface-container-lowest rounded-lg border border-surface-container-highest overflow-hidden elevation-1">
        <div className="overflow-x-auto">
          {loading ? (
            <div className="flex items-center justify-center p-12">
              <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary"></div>
              <span className="ml-3 text-body-md text-on-surface-variant">Cargando registros de asistencia...</span>
            </div>
          ) : filteredRows.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-center">
              <span className="material-symbols-outlined text-surface-dim text-6xl mb-3">calendar_today</span>
              <h3 className="text-headline-md font-headline-md text-on-surface">No se encontraron registros</h3>
              <p className="text-body-md text-on-surface-variant mt-1">Verifica la fecha seleccionada o los filtros aplicados.</p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse min-w-[800px]">
              <thead className="bg-surface-container-low">
                <tr>
                  <th className="py-3 px-4 text-label-md font-label-md text-on-surface-variant border-b border-surface-container-highest">Estudiante</th>
                  <th className="py-3 px-4 text-label-md font-label-md text-on-surface-variant border-b border-surface-container-highest">ID de Acceso</th>
                  <th className="py-3 px-4 text-label-md font-label-md text-on-surface-variant border-b border-surface-container-highest">Grado</th>
                  <th className="py-3 px-4 text-label-md font-label-md text-on-surface-variant border-b border-surface-container-highest">Lun ({weekDays[0].split('-').slice(1).reverse().join('/')})</th>
                  <th className="py-3 px-4 text-label-md font-label-md text-on-surface-variant border-b border-surface-container-highest">Mar ({weekDays[1].split('-').slice(1).reverse().join('/')})</th>
                  <th className="py-3 px-4 text-label-md font-label-md text-on-surface-variant border-b border-surface-container-highest">Mié ({weekDays[2].split('-').slice(1).reverse().join('/')})</th>
                  <th className="py-3 px-4 text-label-md font-label-md text-on-surface-variant border-b border-surface-container-highest">Jue ({weekDays[3].split('-').slice(1).reverse().join('/')})</th>
                  <th className="py-3 px-4 text-label-md font-label-md text-on-surface-variant border-b border-surface-container-highest">Vie ({weekDays[4].split('-').slice(1).reverse().join('/')})</th>
                  <th className="py-3 px-4 text-label-md font-label-md text-on-surface-variant border-b border-surface-container-highest">% Asist.</th>
                  <th className="py-3 px-4 text-label-md font-label-md text-on-surface-variant border-b border-surface-container-highest text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container-highest text-body-sm text-on-surface">
                {filteredRows.map((row) => (
                  <tr key={row.id} className="hover:bg-surface-container-low transition-colors">
                    <td className="py-3 px-4 font-medium text-on-surface">{row.name}</td>
                    <td className="py-3 px-4 text-on-surface-variant font-mono text-[12px]">{row.id.length > 8 ? `${row.id.slice(0, 8)}...` : row.id}</td>
                    <td className="py-3 px-4">{row.grade}</td>
                    {row.days.map((d, i) => (
                      <td key={i} className="py-3 px-4">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-label-sm font-label-sm ${statusBadge[d]}`}>
                          {statusLabel[d]}
                        </span>
                      </td>
                    ))}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-surface-container-highest rounded-full overflow-hidden w-16">
                          <div className="h-full bg-secondary rounded-full" style={{ width: `${row.pct}%` }} />
                        </div>
                        <span className="text-label-sm text-on-surface-variant w-8">{row.pct}%</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button className="text-on-surface-variant hover:text-primary transition-colors p-1" title="Editar asistencia"><span className="material-symbols-outlined text-[18px]">edit</span></button>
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
