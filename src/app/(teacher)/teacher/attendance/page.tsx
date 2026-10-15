"use client";

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import * as XLSX from 'xlsx';
import { getCourseAssignments } from '@/lib/courseAssignments';

interface Student {
  id: string; // DNI
  nombre: string;
  grado: string;
  seccion: string;
}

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

interface AttendanceRecord {
  estudiante_id: string;
  fecha: string;
  estado: 'P' | 'T' | 'F' | '-';
  notas?: string | null;
}

interface DailyState {
  estado: 'P' | 'T' | 'F' | '-';
  notas: string;
  isDirty?: boolean;
}

const statusBadge: Record<string, string> = {
  P: 'bg-secondary-container/20 text-on-secondary-container border border-secondary/20',
  T: 'bg-tertiary-fixed text-on-tertiary-fixed-variant border border-tertiary/20',
  F: 'bg-error-container text-on-error-container border border-error/20',
  '-': 'bg-surface-container text-on-surface-variant'
};

const statusLabel: Record<string, string> = {
  P: 'Presente',
  T: 'Tardanza',
  F: 'Falta',
  '-': 'Sin Registro'
};

export default function TeacherAttendancePage() {
  const [teacher, setTeacher] = useState<TeacherSession | null>(null);
  const [sections, setSections] = useState<MySection[]>([]);
  const [selectedSection, setSelectedSection] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [activeTab, setActiveTab] = useState<'register' | 'weekly'>('register');
  const [searchQuery, setSearchQuery] = useState('');
  
  const [students, setStudents] = useState<Student[]>([]);
  const [dailyAttendance, setDailyAttendance] = useState<Record<string, DailyState>>({});
  const [weeklyAttendance, setWeeklyAttendance] = useState<AttendanceRecord[]>([]);
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState({ text: '', type: '' }); // type: 'success' | 'error'

  // Fetch sections assigned to teacher (both homeroom and assigned courses)
  const loadSections = async (docenteId: string) => {
    try {
      setLoading(true);
      const { data } = await supabase
        .from('grados_secciones')
        .select('id, grado, seccion, turno, alumnos_count')
        .eq('docente_id', docenteId)
        .order('grado')
        .order('seccion');

      const { data: assignedCourses } = await getCourseAssignments(docenteId);

      const sectionMap = new Map<string, MySection>();
      (data || []).forEach(s => sectionMap.set(`${s.grado}-${s.seccion}`, s));
      (assignedCourses || []).forEach(ac => {
        const key = `${ac.grado}-${ac.seccion}`;
        if (!sectionMap.has(key)) {
          sectionMap.set(key, {
            id: ac.id,
            grado: ac.grado,
            seccion: ac.seccion,
            turno: ac.turno || 'Mañana',
            alumnos_count: ac.alumnos_count || 30
          });
        }
      });

      const mySections: MySection[] = Array.from(sectionMap.values());
      setSections(mySections);

      if (mySections.length > 0) {
        // Default to first section
        setSelectedSection(`${mySections[0].grado}-${mySections[0].seccion}`);
      } else {
        setLoading(false);
      }
    } catch (err) {
      console.error('Error cargando secciones:', err);
      setLoading(false);
    }
  };

  // Load teacher session on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem('session_user');
      if (raw) {
        const parsed: TeacherSession = JSON.parse(raw);
        setTeacher(parsed);
        loadSections(parsed.id);
      } else {
        setLoading(false);
      }
    } catch (err) {
      console.error('Error cargando sesión del docente:', err);
      setLoading(false);
    }
  }, []);

  // Get week range (Monday - Friday) based on selected date
  const getWeekRange = (dateStr: string) => {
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

  // Fetch students and attendance when section or date changes
  useEffect(() => {
    if (!selectedSection) return;

    const loadAttendanceData = async () => {
      try {
        setLoading(true);
        setSaveMessage({ text: '', type: '' });
        const [grado, seccion] = selectedSection.split('-');

        // 1. Fetch students in the selected section
        const { data: studentsData, error: studentsErr } = await supabase
          .from('estudiantes')
          .select('id, nombre, grado, seccion')
          .eq('grado', grado)
          .eq('seccion', seccion)
          .order('nombre', { ascending: true });

        if (studentsErr) throw studentsErr;
        const currentStudents = studentsData || [];
        setStudents(currentStudents);

        if (currentStudents.length === 0) {
          setDailyAttendance({});
          setWeeklyAttendance([]);
          setLoading(false);
          return;
        }

        const studentIds = currentStudents.map(s => s.id);

        if (activeTab === 'register') {
          // 2. Fetch daily attendance for the selected date
          const { data: dailyData, error: dailyErr } = await supabase
            .from('asistencia')
            .select('estudiante_id, estado, notas')
            .eq('fecha', selectedDate)
            .in('estudiante_id', studentIds);

          if (dailyErr) throw dailyErr;

          // Map student ids to attendance states
          const initialDailyState: Record<string, DailyState> = {};
          currentStudents.forEach(student => {
            const record = dailyData?.find(d => d.estudiante_id === student.id);
            initialDailyState[student.id] = {
              estado: record ? (record.estado as any) : '-',
              notas: record?.notas || '',
              isDirty: false
            };
          });
          setDailyAttendance(initialDailyState);
        } else {
          // 3. Fetch weekly attendance for the selected week
          const { data: weeklyData, error: weeklyErr } = await supabase
            .from('asistencia')
            .select('estudiante_id, fecha, estado, notas')
            .gte('fecha', startOfWeek)
            .lte('fecha', endOfWeek)
            .in('estudiante_id', studentIds);

          if (weeklyErr) throw weeklyErr;
          setWeeklyAttendance((weeklyData || []) as any[]);
        }

      } catch (err) {
        console.error('Error cargando asistencia:', err);
      } finally {
        setLoading(false);
      }
    };

    loadAttendanceData();
  }, [selectedSection, selectedDate, activeTab, startOfWeek, endOfWeek]);

  // Handle single attendance state change
  const handleStatusChange = (studentId: string, newStatus: 'P' | 'T' | 'F' | '-') => {
    setDailyAttendance(prev => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        estado: newStatus,
        isDirty: true
      }
    }));
  };

  // Handle single attendance notes change
  const handleNotesChange = (studentId: string, newNotes: string) => {
    setDailyAttendance(prev => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        notas: newNotes,
        isDirty: true
      }
    }));
  };

  // Bulk set all to Present
  const handleMarkAllPresent = () => {
    setDailyAttendance(prev => {
      const updated = { ...prev };
      students.forEach(s => {
        // Filter by search query if search is active, to only mark visible ones
        const matchesSearch = s.nombre.toLowerCase().includes(searchQuery.toLowerCase()) || s.id.includes(searchQuery);
        if (matchesSearch) {
          updated[s.id] = {
            ...updated[s.id],
            estado: 'P',
            isDirty: true
          };
        }
      });
      return updated;
    });
  };

  // Save changes to Supabase via Upsert
  const handleSaveAttendance = async () => {
    const dirtyRecords = Object.keys(dailyAttendance).filter(id => dailyAttendance[id].isDirty && dailyAttendance[id].estado !== '-');
    
    if (dirtyRecords.length === 0) {
      setSaveMessage({ text: 'No hay cambios pendientes por guardar.', type: 'error' });
      return;
    }

    setSaving(true);
    setSaveMessage({ text: '', type: '' });

    const payload = dirtyRecords.map(id => ({
      estudiante_id: id,
      fecha: selectedDate,
      estado: dailyAttendance[id].estado,
      notas: dailyAttendance[id].notas.trim() || null
    }));

    try {
      const { error } = await supabase
        .from('asistencia')
        .upsert(payload, { onConflict: 'estudiante_id,fecha' });

      if (error) throw error;

      // Reset dirty flag
      setDailyAttendance(prev => {
        const updated = { ...prev };
        dirtyRecords.forEach(id => {
          updated[id].isDirty = false;
        });
        return updated;
      });

      setSaveMessage({ text: 'Asistencia guardada exitosamente.', type: 'success' });
    } catch (err: any) {
      console.error('Error al guardar asistencia:', err);
      setSaveMessage({ text: `Error al guardar: ${err.message || err}`, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  // Filter students based on search query
  const filteredStudents = students.filter(s => 
    s.nombre.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.id.includes(searchQuery)
  );

  // Process rows for weekly history
  const processedWeeklyRows = students.map((s) => {
    const dailyStatus = weekDays.map((day) => {
      const rec = weeklyAttendance.find(a => a.estudiante_id === s.id && a.fecha === day);
      return rec ? rec.estado : '-';
    });

    const presentCount = dailyStatus.filter(d => d === 'P').length;
    const tardanzaCount = dailyStatus.filter(d => d === 'T').length;
    const registeredCount = dailyStatus.filter(d => d !== '-').length;
    
    const pct = registeredCount > 0 
      ? Math.round(((presentCount + tardanzaCount * 0.5) / registeredCount) * 100) 
      : 100; // Default to 100% if no registration

    return {
      id: s.id,
      name: s.nombre,
      days: dailyStatus,
      pct
    };
  });

  const filteredWeeklyRows = processedWeeklyRows.filter(row =>
    row.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    row.id.includes(searchQuery)
  );

  // Calculate high-level KPIs based on daily state
  const snapshotP = Object.values(dailyAttendance).filter(d => d.estado === 'P').length;
  const snapshotT = Object.values(dailyAttendance).filter(d => d.estado === 'T').length;
  const snapshotF = Object.values(dailyAttendance).filter(d => d.estado === 'F').length;
  const snapshotUnregistered = Object.values(dailyAttendance).filter(d => d.estado === '-').length;

  const totalStudentsInSection = students.length;

  const handleExportExcel = () => {
    if (students.length === 0) {
      alert('No hay registros de estudiantes para exportar.');
      return;
    }

    if (activeTab === 'register') {
      // Export daily attendance
      const dataToExport = filteredStudents.map((s, index) => {
        const att = dailyAttendance[s.id] || { estado: '-', notas: '' };
        return {
          'N°': index + 1,
          'DNI/ID': s.id,
          'Nombre Completo': s.nombre,
          'Grado': s.grado,
          'Sección': s.seccion,
          'Fecha': selectedDate,
          'Estado Asistencia': statusLabel[att.estado],
          'Notas / Observaciones': att.notas
        };
      });

      const worksheet = XLSX.utils.json_to_sheet(dataToExport);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Asistencia Diaria');

      // Adjust column widths
      const max_len = dataToExport.reduce((acc, row) => {
        Object.keys(row).forEach((key, i) => {
          const val = row[key as keyof typeof row]?.toString() || '';
          acc[i] = Math.max(acc[i] || 0, val.length, key.length);
        });
        return acc;
      }, [] as number[]);
      worksheet['!cols'] = max_len.map(w => ({ wch: w + 3 }));

      XLSX.writeFile(workbook, `Asistencia_${selectedSection}_${selectedDate}.xlsx`);
    } else {
      // Export weekly grid
      const dataToExport = filteredWeeklyRows.map((row, index) => ({
        'N°': index + 1,
        'DNI/ID': row.id,
        'Nombre Completo': row.name,
        'Lunes': statusLabel[row.days[0]],
        'Martes': statusLabel[row.days[1]],
        'Miércoles': statusLabel[row.days[2]],
        'Jueves': statusLabel[row.days[3]],
        'Viernes': statusLabel[row.days[4]],
        'Porcentaje Asistencia': `${row.pct}%`
      }));

      const worksheet = XLSX.utils.json_to_sheet(dataToExport);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Resumen Semanal');

      // Adjust column widths
      const max_len = dataToExport.reduce((acc, row) => {
        Object.keys(row).forEach((key, i) => {
          const val = row[key as keyof typeof row]?.toString() || '';
          acc[i] = Math.max(acc[i] || 0, val.length, key.length);
        });
        return acc;
      }, [] as number[]);
      worksheet['!cols'] = max_len.map(w => ({ wch: w + 3 }));

      XLSX.writeFile(workbook, `Asistencia_Semanal_${selectedSection}_Semana_${startOfWeek}.xlsx`);
    }
  };

  const getDayFormatted = (dateStr: string) => {
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}`;
    }
    return dateStr;
  };

  const isDirty = Object.values(dailyAttendance).some(d => d.isDirty);

  return (
    <div className="flex flex-col gap-section-gap max-w-max-content-width w-full mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-headline-xl font-headline-xl text-on-surface">Control de Asistencia</h2>
          <p className="text-body-md font-body-md text-on-surface-variant mt-1">
            Registra y consulta la asistencia diaria y semanal de tus secciones.
          </p>
        </div>
        <div className="flex gap-3">
          <button 
            onClick={handleExportExcel}
            className="flex items-center gap-2 border border-outline-variant px-4 py-2 rounded-lg text-label-md font-label-md text-on-surface hover:bg-surface-container-low transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">download</span>
            <span>Exportar Excel</span>
          </button>
        </div>
      </div>

      {/* Selector & Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 bg-surface-container-lowest rounded-xl border border-surface-container-highest shadow-sm">
        <div className="flex flex-wrap items-center gap-4 flex-1">
          {/* Section Selector */}
          <div className="flex flex-col gap-1">
            <label className="text-label-sm font-semibold text-on-surface-variant">Sección a cargo</label>
            {sections.length === 0 ? (
              <span className="text-body-sm text-error italic">Sin secciones asignadas</span>
            ) : (
              <div className="relative">
                <select
                  className="appearance-none pl-3 pr-9 py-2 border border-surface-container-highest rounded-lg text-body-sm font-medium focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer min-w-[200px]"
                  value={selectedSection}
                  onChange={(e) => setSelectedSection(e.target.value)}
                >
                  {sections.map(s => (
                    <option key={`${s.grado}-${s.seccion}`} value={`${s.grado}-${s.seccion}`}>
                      {s.grado} Grado - Sección "{s.seccion}" ({s.turno})
                    </option>
                  ))}
                </select>
                <span className="material-symbols-outlined absolute right-2.5 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[20px]">arrow_drop_down</span>
              </div>
            )}
          </div>

          {/* Date Selector */}
          <div className="flex flex-col gap-1">
            <label className="text-label-sm font-semibold text-on-surface-variant">Fecha de Registro</label>
            <input
              type="date"
              className="px-3 py-1.5 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
            />
          </div>

          {/* Search Input */}
          <div className="flex flex-col gap-1 flex-1 min-w-[200px] max-w-md md:ml-4">
            <label className="text-label-sm font-semibold text-on-surface-variant">Buscar Alumno</label>
            <div className="relative">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]">search</span>
              <input
                className="w-full pl-9 pr-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright"
                placeholder="Buscar por nombre o DNI..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* View Mode Tabs */}
        <div className="flex bg-surface-container-low p-1 rounded-xl border border-surface-container-high mt-4 sm:mt-0">
          <button
            onClick={() => setActiveTab('register')}
            className={`px-4 py-2 rounded-lg text-label-md font-medium transition-all ${activeTab === 'register' ? 'bg-surface-bright text-primary shadow-sm' : 'text-on-surface-variant hover:text-on-surface'}`}
          >
            Registrar Hoy
          </button>
          <button
            onClick={() => setActiveTab('weekly')}
            className={`px-4 py-2 rounded-lg text-label-md font-medium transition-all ${activeTab === 'weekly' ? 'bg-surface-bright text-primary shadow-sm' : 'text-on-surface-variant hover:text-on-surface'}`}
          >
            Historial Semanal
          </button>
        </div>
      </div>

      {/* KPI Cards for Daily Status (Only visible on 'register' tab) */}
      {activeTab === 'register' && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter animate-in fade-in duration-200">
          {[
            { label: 'Presentes', value: snapshotP.toString(), color: 'text-success bg-success/10 border-success/10', icon: 'check_circle' },
            { label: 'Tardanzas', value: snapshotT.toString(), color: 'text-tertiary bg-tertiary/10 border-tertiary/10', icon: 'schedule' },
            { label: 'Faltas', value: snapshotF.toString(), color: 'text-error bg-error/10 border-error/10', icon: 'cancel' },
            { label: 'Sin Registro', value: snapshotUnregistered.toString(), color: 'text-on-surface bg-surface-container border-surface-container-high', icon: 'pending' },
          ].map(k => (
            <div key={k.label} className={`rounded-xl p-4 border flex items-center justify-between ${k.color}`}>
              <div>
                <span className="text-label-sm font-semibold opacity-80 uppercase tracking-wider block">{k.label}</span>
                <span className="text-headline-xl font-headline-xl mt-1 block">{loading ? '...' : k.value}</span>
              </div>
              <span className="material-symbols-outlined text-[36px]" style={{ fontVariationSettings: "'FILL' 1" }}>{k.icon}</span>
            </div>
          ))}
        </div>
      )}

      {/* Alert message for saving */}
      {saveMessage.text && (
        <div className={`p-4 rounded-xl text-body-sm flex items-start gap-2.5 border animate-in fade-in duration-200 ${saveMessage.type === 'success' ? 'bg-secondary-container/20 text-on-secondary-container border-secondary/20' : 'bg-error-container text-on-error-container border-error/20'}`}>
          <span className="material-symbols-outlined text-[20px]">{saveMessage.type === 'success' ? 'check_circle' : 'error'}</span>
          <span>{saveMessage.text}</span>
        </div>
      )}

      {/* Main Table Card */}
      <div className="bg-surface rounded-xl shadow-sm border border-surface-container-highest flex flex-col overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center p-16">
            <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-primary"></div>
            <span className="ml-3 text-body-md text-on-surface-variant">Cargando datos de asistencia...</span>
          </div>
        ) : students.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-16 text-center">
            <span className="material-symbols-outlined text-surface-dim text-6xl mb-3">group_off</span>
            <h3 className="text-headline-md font-headline-md text-on-surface">No hay alumnos asignados</h3>
            <p className="text-body-md text-on-surface-variant mt-1">Esta sección no tiene alumnos matriculados en la base de datos.</p>
          </div>
        ) : activeTab === 'register' ? (
          /* REGISTRATION TABLE */
          <div className="flex flex-col">
            <div className="flex items-center justify-between p-4 bg-surface-bright border-b border-surface-container-highest">
              <span className="text-label-md font-semibold text-on-surface-variant">
                Control Diario: {new Date(selectedDate + 'T12:00:00').toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
              </span>
              <div className="flex items-center gap-3">
                <button
                  onClick={handleMarkAllPresent}
                  className="px-3.5 py-1.5 border border-primary/20 text-primary hover:bg-primary/5 rounded-lg text-label-sm font-semibold transition-all"
                >
                  Marcar Todos Presentes
                </button>
                <button
                  onClick={handleSaveAttendance}
                  disabled={!isDirty || saving}
                  className="flex items-center gap-1.5 px-4 py-1.5 bg-primary text-on-primary hover:bg-surface-tint disabled:opacity-50 disabled:cursor-not-allowed rounded-lg text-label-sm font-semibold transition-all shadow-sm"
                >
                  {saving ? (
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-t-transparent border-on-primary" />
                  ) : (
                    <span className="material-symbols-outlined text-[16px]">save</span>
                  )}
                  <span>{saving ? 'Guardando...' : 'Guardar Asistencia'}</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[800px]">
                <thead>
                  <tr className="bg-surface-container-lowest border-b border-surface-container-highest">
                    <th className="px-6 py-4 text-label-md font-label-md text-on-surface-variant">Estudiante</th>
                    <th className="px-6 py-4 text-label-md font-label-md text-on-surface-variant">DNI</th>
                    <th className="px-6 py-4 text-label-md font-label-md text-on-surface-variant w-[280px]">Estado de Asistencia</th>
                    <th className="px-6 py-4 text-label-md font-label-md text-on-surface-variant">Notas / Observaciones</th>
                    <th className="px-6 py-4 text-label-md font-label-md text-on-surface-variant w-16 text-center">Cambios</th>
                  </tr>
                </thead>
                <tbody className="text-body-sm font-body-sm text-on-surface divide-y divide-surface-container-highest">
                  {filteredStudents.map(s => {
                    const record = dailyAttendance[s.id] || { estado: '-', notes: '', isDirty: false };
                    return (
                      <tr key={s.id} className="hover:bg-surface-container-low transition-colors">
                        <td className="px-6 py-3 font-semibold text-on-surface">{s.nombre}</td>
                        <td className="px-6 py-3 text-on-surface-variant font-mono">{s.id}</td>
                        <td className="px-6 py-3">
                          <div className="flex bg-surface-container-low p-0.5 rounded-lg border border-surface-container-high w-fit">
                            {[
                              { id: 'P', label: 'P', color: 'peer-checked:bg-success peer-checked:text-on-primary' },
                              { id: 'T', label: 'T', color: 'peer-checked:bg-tertiary peer-checked:text-on-tertiary-fixed-variant' },
                              { id: 'F', label: 'F', color: 'peer-checked:bg-error peer-checked:text-on-primary' }
                            ].map(btn => (
                              <label key={btn.id} className="relative cursor-pointer">
                                <input
                                  type="radio"
                                  name={`status-${s.id}`}
                                  className="peer sr-only"
                                  checked={record.estado === btn.id}
                                  onChange={() => handleStatusChange(s.id, btn.id as any)}
                                />
                                <span className={`inline-flex items-center justify-center w-9 h-8 rounded-md text-label-sm font-bold text-on-surface-variant transition-all hover:bg-surface-container-high ${btn.color}`}>
                                  {btn.label}
                                </span>
                              </label>
                            ))}
                          </div>
                        </td>
                        <td className="px-6 py-3">
                          <input
                            type="text"
                            className="w-full bg-surface-bright border border-surface-container-highest rounded-lg px-3 py-1.5 text-body-sm focus:outline-none focus:border-primary text-on-surface"
                            placeholder="Agregar nota (ej. médico, tardanza justificada)"
                            value={record.notas}
                            onChange={(e) => handleNotesChange(s.id, e.target.value)}
                          />
                        </td>
                        <td className="px-6 py-3 text-center">
                          {record.isDirty ? (
                            <span className="material-symbols-outlined text-tertiary text-[18px] animate-pulse" title="Cambio no guardado">pending_actions</span>
                          ) : record.estado !== '-' ? (
                            <span className="material-symbols-outlined text-success text-[18px]" title="Guardado">check_circle</span>
                          ) : (
                            <span className="text-on-surface-variant text-[11px]">-</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="p-4 border-t border-surface-container-highest bg-surface-bright flex items-center justify-end">
              <button
                onClick={handleSaveAttendance}
                disabled={!isDirty || saving}
                className="flex items-center gap-2 px-5 py-2 bg-primary text-on-primary hover:bg-surface-tint disabled:opacity-50 disabled:cursor-not-allowed rounded-lg text-label-md font-semibold transition-all shadow-md"
              >
                {saving ? (
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-t-transparent border-on-primary" />
                ) : (
                  <span className="material-symbols-outlined text-[18px]">save</span>
                )}
                <span>{saving ? 'Guardando Asistencia...' : 'Guardar Cambios'}</span>
              </button>
            </div>
          </div>
        ) : (
          /* WEEKLY HISTORY TABLE */
          <div className="flex flex-col animate-in fade-in duration-200">
            <div className="p-4 bg-surface-bright border-b border-surface-container-highest">
              <span className="text-label-md font-semibold text-on-surface-variant">
                Historial Semanal: Desde Lunes {getDayFormatted(startOfWeek)} al Viernes {getDayFormatted(endOfWeek)}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[900px]">
                <thead className="bg-surface-container-low">
                  <tr>
                    <th className="py-4 px-6 text-label-md font-label-md text-on-surface-variant border-b border-surface-container-highest">Estudiante</th>
                    <th className="py-4 px-6 text-label-md font-label-md text-on-surface-variant border-b border-surface-container-highest">DNI</th>
                    <th className="py-4 px-4 text-label-md font-label-md text-on-surface-variant border-b border-surface-container-highest text-center">Lun ({getDayFormatted(weekDays[0])})</th>
                    <th className="py-4 px-4 text-label-md font-label-md text-on-surface-variant border-b border-surface-container-highest text-center">Mar ({getDayFormatted(weekDays[1])})</th>
                    <th className="py-4 px-4 text-label-md font-label-md text-on-surface-variant border-b border-surface-container-highest text-center">Mié ({getDayFormatted(weekDays[2])})</th>
                    <th className="py-4 px-4 text-label-md font-label-md text-on-surface-variant border-b border-surface-container-highest text-center">Jue ({getDayFormatted(weekDays[3])})</th>
                    <th className="py-4 px-4 text-label-md font-label-md text-on-surface-variant border-b border-surface-container-highest text-center">Vie ({getDayFormatted(weekDays[4])})</th>
                    <th className="py-4 px-6 text-label-md font-label-md text-on-surface-variant border-b border-surface-container-highest text-center">% Asist.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-container-highest text-body-sm text-on-surface">
                  {filteredWeeklyRows.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-on-surface-variant italic">No se encontraron estudiantes para la búsqueda actual.</td>
                    </tr>
                  ) : (
                    filteredWeeklyRows.map(row => (
                      <tr key={row.id} className="hover:bg-surface-container-low transition-colors">
                        <td className="py-3 px-6 font-medium text-on-surface">{row.name}</td>
                        <td className="py-3 px-6 text-on-surface-variant font-mono">{row.id}</td>
                        {row.days.map((status, idx) => (
                          <td key={idx} className="py-3 px-4 text-center">
                            <span className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-[11px] font-bold ${statusBadge[status]}`}>
                              {status !== '-' ? status : '•'}
                            </span>
                          </td>
                        ))}
                        <td className="py-3 px-6">
                          <div className="flex items-center justify-center gap-2">
                            <div className="w-12 bg-surface-container-high h-1.5 rounded-full overflow-hidden">
                              <div 
                                className={`h-full rounded-full ${row.pct >= 90 ? 'bg-success' : row.pct >= 75 ? 'bg-tertiary' : 'bg-error'}`} 
                                style={{ width: `${row.pct}%` }} 
                              />
                            </div>
                            <span className={`font-semibold ${row.pct >= 90 ? 'text-success' : row.pct >= 75 ? 'text-tertiary' : 'text-error'}`}>
                              {row.pct}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
