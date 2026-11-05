"use client";

import { useEffect, useState, useMemo, useCallback } from 'react';
import * as XLSX from 'xlsx';
import { supabase } from '@/lib/supabase';
import { useInstitutionConfig } from '@/lib/useInstitution';

interface DbStudent {
  id: string; // DNI
  nombre: string;
  grado: string;
  seccion: string;
  email?: string;
  estado?: string;
}

interface DbGrade {
  id?: string;
  estudiante_id: string;
  curso: string;
  promedio: number;
  periodo: string;
  nota_1?: number;
  nota_2?: number;
  nota_3?: number;
}

interface DbAttendance {
  id?: string;
  estudiante_id: string;
  fecha: string;
  estado: 'P' | 'T' | 'F';
  notas?: string;
}

interface DbTeacher {
  id: string;
  nombre: string;
  email: string;
  departamento: string;
  cursos: string[];
  estado: string;
}

interface GradePerformance {
  grade: string;
  avg: number;
  pct: number;
  totalStudents: number;
  evaluatedCount: number;
  color: string;
}

interface RecentReport {
  id: string;
  name: string;
  type: 'calificaciones' | 'asistencia' | 'rendimiento' | 'estudiantes';
  date: string;
  by: string;
  format: 'excel' | 'pdf';
  period?: string;
  grade?: string;
  section?: string;
}

const DEFAULT_RECENT_REPORTS: RecentReport[] = [
  {
    id: 'rep-1',
    name: 'Calificaciones 1er Bimestre — Consolidado Institucional',
    type: 'calificaciones',
    date: '15 de Mayo, 10:30 AM',
    by: 'Admin. Principal',
    format: 'excel',
    period: '1er Bimestre',
    grade: 'Todos',
    section: 'Todas'
  },
  {
    id: 'rep-2',
    name: 'Consolidado de Asistencia — Mes en Curso',
    type: 'asistencia',
    date: '10 de Mayo, 04:15 PM',
    by: 'Admin. Principal',
    format: 'excel',
    period: 'Mes Actual',
    grade: 'Todos',
    section: 'Todas'
  },
  {
    id: 'rep-3',
    name: 'Rendimiento Académico Comparativo por Grados',
    type: 'rendimiento',
    date: '01 de Mayo, 09:00 AM',
    by: 'Dirección',
    format: 'pdf',
    period: '1er Bimestre',
    grade: 'Todos',
    section: 'Todas'
  }
];

const BIMESTRES = ['Todos los Bimestres', '1er Bimestre', '2do Bimestre', '3er Bimestre', '4to Bimestre'];
const GRADOS = ['Todos', '1°', '2°', '3°', '4°', '5°'];
const SECCIONES = ['Todas', 'A', 'B', 'C'];

function normalizeGrade(g?: string | null): string {
  if (!g) return '';
  const match = g.match(/[1-5]/);
  return match ? `${match[0]}°` : g.trim();
}

function getGradeColor(n: number | string) {
  if (typeof n === 'string' || isNaN(Number(n))) return 'text-on-surface-variant';
  const num = Number(n);
  if (num >= 17) return 'text-secondary font-bold';
  if (num >= 11) return 'text-on-surface font-semibold';
  return 'text-error font-bold';
}

export default function ReportsPage() {
  const { config } = useInstitutionConfig();

  // Raw database data
  const [students, setStudents] = useState<DbStudent[]>([]);
  const [grades, setGrades] = useState<DbGrade[]>([]);
  const [attendance, setAttendance] = useState<DbAttendance[]>([]);
  const [teachers, setTeachers] = useState<DbTeacher[]>([]);
  const [loading, setLoading] = useState(true);

  // Selected Bimestre on Dashboard Chart
  const [dashboardBimestre, setDashboardBimestre] = useState('Todos los Bimestres');

  // Modals
  const [activeModal, setActiveModal] = useState<'calificaciones' | 'asistencia' | 'rendimiento' | 'export_center' | null>(null);

  // Modal filters: Calificaciones
  const [calPeriodo, setCalPeriodo] = useState('1er Bimestre');
  const [calGrado, setCalGrado] = useState('Todos');
  const [calSeccion, setCalSeccion] = useState('Todas');
  const [calSearch, setCalSearch] = useState('');

  // Modal filters: Asistencia
  const [astRango, setAstRango] = useState('Mes Actual');
  const [astGrado, setAstGrado] = useState('Todos');
  const [astSeccion, setAstSeccion] = useState('Todas');
  const [astSearch, setAstSearch] = useState('');

  // Modal filters: Rendimiento
  const [rendPeriodo, setRendPeriodo] = useState('1er Bimestre');
  const [rendTab, setRendTab] = useState<'grados' | 'docentes'>('grados');

  // Modal filters: Export Center
  const [expType, setExpType] = useState<'calificaciones' | 'asistencia' | 'rendimiento' | 'estudiantes'>('calificaciones');
  const [expPeriodo, setExpPeriodo] = useState('1er Bimestre');
  const [expGrado, setExpGrado] = useState('Todos');
  const [expSeccion, setExpSeccion] = useState('Todas');
  const [expFormat, setExpFormat] = useState<'excel' | 'pdf'>('excel');

  // Recent reports history (stored in localStorage)
  const [recentReports, setRecentReports] = useState<RecentReport[]>([]);

  // Toast feedback
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'info' | 'error' } | null>(null);

  // Printable data state
  const [printableData, setPrintableData] = useState<{
    title: string;
    subtitle: string;
    columns: string[];
    rows: (string | number)[][];
    kpis: { label: string; value: string | number }[];
  } | null>(null);

  const showToast = (message: string, type: 'success' | 'info' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  // Load initial data
  const loadData = useCallback(async () => {
    try {
      setLoading(true);

      const [studentsRes, gradesRes, attendanceRes, teachersRes] = await Promise.all([
        supabase.from('estudiantes').select('id, nombre, grado, seccion, email, estado').order('nombre', { ascending: true }),
        supabase.from('calificaciones').select('id, estudiante_id, curso, nota_1, nota_2, nota_3, promedio, periodo'),
        supabase.from('asistencia').select('id, estudiante_id, fecha, estado, notas'),
        supabase.from('docentes').select('id, nombre, email, departamento, cursos, estado').order('nombre', { ascending: true }),
      ]);

      if (studentsRes.data) setStudents(studentsRes.data as DbStudent[]);
      if (gradesRes.data) setGrades(gradesRes.data as DbGrade[]);
      if (attendanceRes.data) setAttendance(attendanceRes.data as DbAttendance[]);
      if (teachersRes.data) setTeachers(teachersRes.data as DbTeacher[]);
    } catch (err) {
      console.error('Error cargando datos de reportes:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();

    // Load recent reports from localStorage
    try {
      const saved = localStorage.getItem('learnmc_recent_reports');
      if (saved) {
        setRecentReports(JSON.parse(saved));
      } else {
        setRecentReports(DEFAULT_RECENT_REPORTS);
        localStorage.setItem('learnmc_recent_reports', JSON.stringify(DEFAULT_RECENT_REPORTS));
      }
    } catch {
      setRecentReports(DEFAULT_RECENT_REPORTS);
    }
  }, [loadData]);

  const addRecentReport = (item: Omit<RecentReport, 'id' | 'date' | 'by'>) => {
    const now = new Date();
    const formattedDate = now.toLocaleDateString('es-PE', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    });

    const newReport: RecentReport = {
      ...item,
      id: `rep-${Date.now()}`,
      date: formattedDate,
      by: 'Dr. Administrador',
    };

    setRecentReports(prev => {
      const updated = [newReport, ...prev.filter(r => r.name !== newReport.name)].slice(0, 8);
      try {
        localStorage.setItem('learnmc_recent_reports', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const removeRecentReport = (id: string) => {
    setRecentReports(prev => {
      const updated = prev.filter(r => r.id !== id);
      try {
        localStorage.setItem('learnmc_recent_reports', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  // Student Map for fast lookup
  const studentMap = useMemo(() => {
    const map = new Map<string, DbStudent>();
    students.forEach(s => map.set(s.id, s));
    return map;
  }, [students]);

  // Dynamic Dashboard Chart: Rendimiento por Grado
  const dashboardPerformances = useMemo<GradePerformance[]>(() => {
    const baseGrades = ['1°', '2°', '3°', '4°', '5°'];

    // Filter grades by selected bimestre
    const relevantGrades = dashboardBimestre === 'Todos los Bimestres'
      ? grades
      : grades.filter(g => g.periodo === dashboardBimestre);

    return baseGrades.map((gName) => {
      const gradeStudents = students.filter(s => normalizeGrade(s.grado) === gName);
      const studentIds = new Set(gradeStudents.map(s => s.id));

      const matchingGrades = relevantGrades.filter(g => {
        if (studentIds.has(g.estudiante_id)) return true;
        const student = studentMap.get(g.estudiante_id);
        return normalizeGrade(student?.grado) === gName;
      });

      const total = matchingGrades.reduce((sum, item) => sum + (Number(item.promedio) || 0), 0);
      const evaluatedCount = matchingGrades.length;
      const rawAvg = evaluatedCount > 0 ? total / evaluatedCount : 0;
      const avg = Math.round(rawAvg * 10) / 10;
      const pct = Math.min(100, Math.round((avg / 20) * 100));

      let color = 'bg-surface-container-high text-on-surface-variant';
      if (evaluatedCount > 0) {
        if (pct >= 85) color = 'bg-secondary';
        else if (pct < 70) color = 'bg-tertiary-container';
        else color = 'bg-primary';
      }

      return {
        grade: `${gName} Grado`,
        avg,
        pct,
        totalStudents: gradeStudents.length,
        evaluatedCount,
        color
      };
    });
  }, [grades, students, studentMap, dashboardBimestre]);

  // ==========================================
  // HELPER: EXPORT TO EXCEL
  // ==========================================
  const exportDataToExcel = (
    data: Record<string, any>[],
    sheetName: string,
    fileName: string,
    metadataTitle: string,
    extraHeaders: string[] = []
  ) => {
    try {
      const wb = XLSX.utils.book_new();

      const headerAOA: any[][] = [
        [config.nombre.toUpperCase()],
        [`PORTAL ACADÉMICO — ${config.siglas}`],
        [metadataTitle.toUpperCase()],
        [`Fecha y Hora de Emisión: ${new Date().toLocaleString('es-PE')}`],
        [`Generado por: Dr. Administrador`],
        ...extraHeaders.map(h => [h]),
        [] // Blank row before table
      ];

      const keys = Object.keys(data[0] || {});
      headerAOA.push(keys);

      data.forEach(row => {
        headerAOA.push(keys.map(k => row[k]));
      });

      const ws = XLSX.utils.aoa_to_sheet(headerAOA);

      // Set column widths
      ws['!cols'] = keys.map(k => {
        const maxLen = Math.max(
          k.length,
          ...data.map(d => String(d[k] ?? '').length)
        );
        return { wch: Math.min(Math.max(maxLen + 4, 12), 40) };
      });

      XLSX.utils.book_append_sheet(wb, ws, sheetName);
      XLSX.writeFile(wb, `${fileName}.xlsx`);
      showToast(`¡Reporte "${sheetName}" exportado con éxito a Excel!`, 'success');
    } catch (err) {
      console.error('Error exportando Excel:', err);
      showToast('Error al exportar archivo Excel', 'error');
    }
  };

  // ==========================================
  // HELPER: TRIGGER CLEAN PRINT / PDF
  // ==========================================
  const triggerPrint = (
    title: string,
    subtitle: string,
    columns: string[],
    rows: (string | number)[][],
    kpis: { label: string; value: string | number }[]
  ) => {
    setPrintableData({
      title,
      subtitle,
      columns,
      rows,
      kpis,
    });

    document.body.classList.add('printing-report');

    setTimeout(() => {
      window.print();
      setTimeout(() => {
        document.body.classList.remove('printing-report');
      }, 500);
    }, 250);
  };

  // ==========================================
  // COMPUTED: CALIFICACIONES REPORT DATA
  // ==========================================
  const calificacionesReportData = useMemo(() => {
    // Filter students
    const filteredStudents = students.filter(s => {
      const matchesGrade = calGrado === 'Todos' || normalizeGrade(s.grado) === calGrado;
      const matchesSec = calSeccion === 'Todas' || s.seccion === calSeccion;
      const matchesSearch = calSearch === '' ||
        s.nombre.toLowerCase().includes(calSearch.toLowerCase()) ||
        s.id.includes(calSearch);
      return matchesGrade && matchesSec && matchesSearch;
    });

    // Relevant grades by period
    const relevantGrades = calPeriodo === 'Todos los Bimestres'
      ? grades
      : grades.filter(g => g.periodo === calPeriodo);

    const rows = filteredStudents.map(student => {
      const stGrades = relevantGrades.filter(g => g.estudiante_id === student.id);

      // Find specific or common courses
      const getCourseGrade = (courseRegex: RegExp) => {
        const found = stGrades.find(g => courseRegex.test(g.curso));
        return found ? Number(found.promedio) : null;
      };

      const mat = getCourseGrade(/matem/i);
      const com = getCourseGrade(/lit|comunic/i);
      const cie = getCourseGrade(/cien/i);
      const his = getCourseGrade(/hist|soc/i);

      // Compute student's overall average in this period
      const allValid = stGrades.map(g => Number(g.promedio)).filter(n => !isNaN(n));
      const hasGrades = allValid.length > 0;
      const numAvg = hasGrades ? Math.round((allValid.reduce((a, b) => a + b, 0) / allValid.length) * 10) / 10 : null;

      let status = 'Sin Registro';
      if (numAvg !== null) {
        if (numAvg >= 17) status = 'Sobresaliente';
        else if (numAvg >= 11) status = 'Aprobado';
        else status = 'En Riesgo';
      }

      return {
        id: student.id,
        nombre: student.nombre,
        grado: normalizeGrade(student.grado),
        seccion: student.seccion,
        gradoSeccion: `${normalizeGrade(student.grado)} "${student.seccion}"`,
        mat: mat !== null ? mat : '-',
        com: com !== null ? com : '-',
        cie: cie !== null ? cie : '-',
        his: his !== null ? his : '-',
        promedio: numAvg !== null ? numAvg : '-',
        status
      };
    });

    // KPIs
    const evaluatedRows = rows.filter(r => typeof r.promedio === 'number');
    const totalEvaluated = evaluatedRows.length;
    const avgSum = evaluatedRows.reduce((acc, r) => acc + (r.promedio as number), 0);
    const globalAvg = totalEvaluated > 0 ? Math.round((avgSum / totalEvaluated) * 10) / 10 : 0;
    const sobresalientes = rows.filter(r => r.status === 'Sobresaliente').length;
    const aprobados = rows.filter(r => r.status === 'Aprobado' || r.status === 'Sobresaliente').length;
    const enRiesgo = rows.filter(r => r.status === 'En Riesgo').length;

    const pctAprobados = totalEvaluated > 0 ? Math.round((aprobados / totalEvaluated) * 100) : 0;

    return {
      rows,
      totalStudents: filteredStudents.length,
      totalEvaluated,
      globalAvg,
      sobresalientes,
      aprobados,
      enRiesgo,
      pctAprobados
    };
  }, [students, grades, calGrado, calSeccion, calPeriodo, calSearch]);

  const handleExportCalificacionesExcel = () => {
    const dataToExport = calificacionesReportData.rows.map((r, index) => ({
      'N°': index + 1,
      'DNI / Código': r.id,
      'Estudiante': r.nombre,
      'Grado': r.grado,
      'Sección': r.seccion,
      'Matemática': r.mat,
      'Comunicación / Lit.': r.com,
      'Ciencias': r.cie,
      'Historia / CCSS': r.his,
      'Promedio': r.promedio,
      'Estado': r.status,
    }));

    exportDataToExcel(
      dataToExport,
      'Calificaciones',
      `Reporte_Calificaciones_${calPeriodo.replace(/\s+/g, '_')}_${calGrado}_${calSeccion}`,
      `Reporte de Calificaciones Académicas — ${calPeriodo}`,
      [`Filtro: Grado ${calGrado} | Sección ${calSeccion} | Total Evaluados: ${calificacionesReportData.totalEvaluated}`]
    );

    addRecentReport({
      name: `Calificaciones ${calPeriodo} — Grado ${calGrado} ${calSeccion}`,
      type: 'calificaciones',
      format: 'excel',
      period: calPeriodo,
      grade: calGrado,
      section: calSeccion
    });
  };

  const handlePrintCalificacionesPDF = () => {
    const columns = ['N°', 'DNI', 'Estudiante', 'Grado / Sec', 'Mat.', 'Com.', 'Cien.', 'Hist.', 'Prom.', 'Estado'];
    const rows = calificacionesReportData.rows.map((r, i) => [
      i + 1,
      r.id,
      r.nombre,
      r.gradoSeccion,
      r.mat,
      r.com,
      r.cie,
      r.his,
      r.promedio,
      r.status
    ]);

    const kpis = [
      { label: 'Total Estudiantes', value: calificacionesReportData.totalStudents },
      { label: 'Evaluados con Nota', value: calificacionesReportData.totalEvaluated },
      { label: 'Promedio General', value: `${calificacionesReportData.globalAvg} / 20` },
      { label: 'Tasa Aprobación', value: `${calificacionesReportData.pctAprobados}%` },
      { label: 'Estudiantes en Riesgo', value: calificacionesReportData.enRiesgo },
    ];

    triggerPrint(
      'REPORTE CONSOLIDADO DE CALIFICACIONES',
      `Periodo: ${calPeriodo} | Grado: ${calGrado} | Sección: ${calSeccion}`,
      columns,
      rows,
      kpis
    );

    addRecentReport({
      name: `Calificaciones ${calPeriodo} — Grado ${calGrado} ${calSeccion}`,
      type: 'calificaciones',
      format: 'pdf',
      period: calPeriodo,
      grade: calGrado,
      section: calSeccion
    });
  };

  // ==========================================
  // COMPUTED: ASISTENCIA REPORT DATA
  // ==========================================
  const asistenciaReportData = useMemo(() => {
    const filteredStudents = students.filter(s => {
      const matchesGrade = astGrado === 'Todos' || normalizeGrade(s.grado) === astGrado;
      const matchesSec = astSeccion === 'Todas' || s.seccion === astSeccion;
      const matchesSearch = astSearch === '' ||
        s.nombre.toLowerCase().includes(astSearch.toLowerCase()) ||
        s.id.includes(astSearch);
      return matchesGrade && matchesSec && matchesSearch;
    });

    const now = new Date();
    let startDate = new Date();
    if (astRango === 'Semana Actual') {
      startDate.setDate(now.getDate() - 7);
    } else if (astRango === 'Mes Actual') {
      startDate.setDate(1); // 1st of current month
    } else if (astRango === 'Últimos 30 días') {
      startDate.setDate(now.getDate() - 30);
    } else {
      startDate.setFullYear(now.getFullYear(), 0, 1); // Full school year
    }

    const startIso = startDate.toISOString().split('T')[0];

    const relevantAttendance = attendance.filter(a => a.fecha >= startIso);

    const rows = filteredStudents.map(student => {
      const studentRecords = relevantAttendance.filter(a => a.estudiante_id === student.id);
      const p = studentRecords.filter(a => a.estado === 'P').length;
      const t = studentRecords.filter(a => a.estado === 'T').length;
      const f = studentRecords.filter(a => a.estado === 'F').length;
      const total = p + t + f;

      const effectiveP = p + (t * 0.5);
      const pct = total > 0 ? Math.round((effectiveP / total) * 100) : 100;

      let condition = 'Normal';
      let badgeStyle = 'bg-secondary-container/20 text-on-secondary-container';
      if (total > 0) {
        if (pct < 75 || f >= 3) {
          condition = 'En Riesgo Crítico';
          badgeStyle = 'bg-error-container text-on-error-container';
        } else if (pct < 85 || f >= 2) {
          condition = 'En Observación';
          badgeStyle = 'bg-tertiary-fixed text-on-tertiary-fixed-variant';
        }
      }

      return {
        id: student.id,
        nombre: student.nombre,
        grado: normalizeGrade(student.grado),
        seccion: student.seccion,
        gradoSeccion: `${normalizeGrade(student.grado)} "${student.seccion}"`,
        p,
        t,
        f,
        total,
        pct,
        condition,
        badgeStyle
      };
    });

    // Global attendance KPIs
    const totalRecords = rows.reduce((sum, r) => sum + r.total, 0);
    const totalP = rows.reduce((sum, r) => sum + r.p, 0);
    const totalT = rows.reduce((sum, r) => sum + r.t, 0);
    const totalF = rows.reduce((sum, r) => sum + r.f, 0);
    const globalPct = totalRecords > 0 ? Math.round(((totalP + totalT * 0.5) / totalRecords) * 100) : 100;
    const studentsAtRisk = rows.filter(r => r.condition !== 'Normal').length;

    return {
      rows,
      totalStudents: filteredStudents.length,
      totalRecords,
      totalP,
      totalT,
      totalF,
      globalPct,
      studentsAtRisk
    };
  }, [students, attendance, astGrado, astSeccion, astRango, astSearch]);

  const handleExportAsistenciaExcel = () => {
    const dataToExport = asistenciaReportData.rows.map((r, index) => ({
      'N°': index + 1,
      'DNI / Código': r.id,
      'Estudiante': r.nombre,
      'Grado': r.grado,
      'Sección': r.seccion,
      'Asistencias (P)': r.p,
      'Tardanzas (T)': r.t,
      'Faltas (F)': r.f,
      'Total Días Evaluados': r.total,
      '% Asistencia Efectiva': `${r.pct}%`,
      'Condición': r.condition,
    }));

    exportDataToExcel(
      dataToExport,
      'Asistencia',
      `Reporte_Asistencia_${astRango.replace(/\s+/g, '_')}_${astGrado}_${astSeccion}`,
      `Reporte Consolidado de Asistencia — ${astRango}`,
      [`Filtro: Grado ${astGrado} | Sección ${astSeccion} | % Global Asistencia: ${asistenciaReportData.globalPct}%`]
    );

    addRecentReport({
      name: `Asistencia ${astRango} — Grado ${astGrado} ${astSeccion}`,
      type: 'asistencia',
      format: 'excel',
      period: astRango,
      grade: astGrado,
      section: astSeccion
    });
  };

  const handlePrintAsistenciaPDF = () => {
    const columns = ['N°', 'DNI', 'Estudiante', 'Grado / Sec', 'Presente (P)', 'Tardanza (T)', 'Falta (F)', 'Total', '% Asist.', 'Condición'];
    const rows = asistenciaReportData.rows.map((r, i) => [
      i + 1,
      r.id,
      r.nombre,
      r.gradoSeccion,
      r.p,
      r.t,
      r.f,
      r.total,
      `${r.pct}%`,
      r.condition
    ]);

    const kpis = [
      { label: 'Total Estudiantes', value: asistenciaReportData.totalStudents },
      { label: '% Asistencia General', value: `${asistenciaReportData.globalPct}%` },
      { label: 'Total Presentes (P)', value: asistenciaReportData.totalP },
      { label: 'Total Tardanzas (T)', value: asistenciaReportData.totalT },
      { label: 'Total Faltas (F)', value: asistenciaReportData.totalF },
      { label: 'Estudiantes en Alerta', value: asistenciaReportData.studentsAtRisk },
    ];

    triggerPrint(
      'REPORTE CONSOLIDADO DE ASISTENCIA INSTITUCIONAL',
      `Rango: ${astRango} | Grado: ${astGrado} | Sección: ${astSeccion}`,
      columns,
      rows,
      kpis
    );

    addRecentReport({
      name: `Asistencia ${astRango} — Grado ${astGrado} ${astSeccion}`,
      type: 'asistencia',
      format: 'pdf',
      period: astRango,
      grade: astGrado,
      section: astSeccion
    });
  };

  // ==========================================
  // COMPUTED: RENDIMIENTO COMPARATIVO DATA
  // ==========================================
  const rendimientoReportData = useMemo(() => {
    const relevantGrades = rendPeriodo === 'Todos los Bimestres'
      ? grades
      : grades.filter(g => g.periodo === rendPeriodo);

    const baseGrados = ['1°', '2°', '3°', '4°', '5°'];

    const gradeStats = baseGrados.map(gName => {
      const gStudents = students.filter(s => normalizeGrade(s.grado) === gName);
      const studentIds = new Set(gStudents.map(s => s.id));

      const matchingGrades = relevantGrades.filter(g => {
        if (studentIds.has(g.estudiante_id)) return true;
        const student = studentMap.get(g.estudiante_id);
        return normalizeGrade(student?.grado) === gName;
      });

      const totalGrades = matchingGrades.length;
      const sum = matchingGrades.reduce((acc, g) => acc + (Number(g.promedio) || 0), 0);
      const avg = totalGrades > 0 ? Math.round((sum / totalGrades) * 10) / 10 : 0;
      const aprobados = matchingGrades.filter(g => Number(g.promedio) >= 11).length;
      const sobresalientes = matchingGrades.filter(g => Number(g.promedio) >= 17).length;
      const desaprobados = matchingGrades.filter(g => Number(g.promedio) < 11).length;
      const pctAprobados = totalGrades > 0 ? Math.round((aprobados / totalGrades) * 100) : 0;

      let nivel = 'Esperado';
      if (avg >= 16) nivel = 'Destacado';
      else if (avg < 11 && totalGrades > 0) nivel = 'Requiere Refuerzo';

      return {
        grado: `${gName} Grado`,
        gradoSimple: gName,
        totalAlumnos: gStudents.length,
        totalNotas: totalGrades,
        promedio: avg,
        pct: Math.min(100, Math.round((avg / 20) * 100)),
        aprobados,
        sobresalientes,
        desaprobados,
        pctAprobados,
        nivel
      };
    });

    // Docente stats
    const teacherStats = teachers.map(t => {
      const teacherCourses = t.cursos || [];
      const teacherGrades = relevantGrades.filter(g =>
        teacherCourses.some(c => c.toLowerCase() === g.curso.toLowerCase())
      );
      const totalGrades = teacherGrades.length;
      const sum = teacherGrades.reduce((acc, g) => acc + (Number(g.promedio) || 0), 0);
      const avg = totalGrades > 0 ? Math.round((sum / totalGrades) * 10) / 10 : '-';

      return {
        id: t.id,
        nombre: t.nombre,
        departamento: t.departamento,
        cursos: teacherCourses.join(', ') || 'Sin cursos',
        totalNotas: totalGrades,
        promedio: avg,
        estado: t.estado
      };
    });

    // Global KPIs
    const validGradeStats = gradeStats.filter(g => g.totalNotas > 0);
    const globalSum = validGradeStats.reduce((acc, g) => acc + g.promedio, 0);
    const institutionalAvg = validGradeStats.length > 0 ? Math.round((globalSum / validGradeStats.length) * 10) / 10 : 0;

    const highestGrade = [...validGradeStats].sort((a, b) => b.promedio - a.promedio)[0]?.grado || 'Sin datos';
    const lowestGrade = [...validGradeStats].sort((a, b) => a.promedio - b.promedio)[0]?.grado || 'Sin datos';

    return {
      gradeStats,
      teacherStats,
      institutionalAvg,
      highestGrade,
      lowestGrade
    };
  }, [grades, students, studentMap, teachers, rendPeriodo]);

  const handleExportRendimientoExcel = () => {
    const wb = XLSX.utils.book_new();

    // Sheet 1: Por Grado
    const dataGrados = rendimientoReportData.gradeStats.map((g, index) => ({
      'N°': index + 1,
      'Grado': g.grado,
      'Total Alumnos Matriculados': g.totalAlumnos,
      'Total Notas Evaluadas': g.totalNotas,
      'Promedio Obtenido': g.promedio,
      '% Rendimiento Relativo': `${g.pct}%`,
      'Aprobados': g.aprobados,
      'Sobresalientes': g.sobresalientes,
      'Desaprobados / En Riesgo': g.desaprobados,
      '% Tasa Aprobación': `${g.pctAprobados}%`,
      'Nivel de Logro': g.nivel
    }));
    const wsGrados = XLSX.utils.json_to_sheet(dataGrados);
    XLSX.utils.book_append_sheet(wb, wsGrados, 'Rendimiento por Grado');

    // Sheet 2: Por Docente
    const dataDocentes = rendimientoReportData.teacherStats.map((t, index) => ({
      'N°': index + 1,
      'DNI Docente': t.id,
      'Docente': t.nombre,
      'Departamento': t.departamento,
      'Cursos': t.cursos,
      'Notas Registradas': t.totalNotas,
      'Promedio Cursos': t.promedio,
      'Estado': t.estado
    }));
    const wsDocentes = XLSX.utils.json_to_sheet(dataDocentes);
    XLSX.utils.book_append_sheet(wb, wsDocentes, 'Rendimiento por Docente');

    XLSX.writeFile(wb, `Reporte_Rendimiento_Institucional_${rendPeriodo.replace(/\s+/g, '_')}.xlsx`);
    showToast('Reporte comparativo de rendimiento exportado a Excel', 'success');

    addRecentReport({
      name: `Rendimiento Comparativo — ${rendPeriodo}`,
      type: 'rendimiento',
      format: 'excel',
      period: rendPeriodo,
      grade: 'Todos',
      section: 'Todas'
    });
  };

  const handlePrintRendimientoPDF = () => {
    const columns = ['N°', 'Grado', 'Alumnos', 'Notas Registradas', 'Promedio', 'Tasa Aprobación', 'Nivel'];
    const rows = rendimientoReportData.gradeStats.map((g, i) => [
      i + 1,
      g.grado,
      g.totalAlumnos,
      g.totalNotas,
      `${g.promedio} / 20`,
      `${g.pctAprobados}%`,
      g.nivel
    ]);

    const kpis = [
      { label: 'Promedio Institucional', value: `${rendimientoReportData.institutionalAvg} / 20` },
      { label: 'Grado con Mayor Desempeño', value: rendimientoReportData.highestGrade },
      { label: 'Grado con Mayor Reto', value: rendimientoReportData.lowestGrade },
      { label: 'Periodo Académico', value: rendPeriodo },
    ];

    triggerPrint(
      'REPORTE DE RENDIMIENTO COMPARATIVO INSTITUCIONAL',
      `Periodo: ${rendPeriodo} — Comparativa por Grado y Docente`,
      columns,
      rows,
      kpis
    );

    addRecentReport({
      name: `Rendimiento Comparativo — ${rendPeriodo}`,
      type: 'rendimiento',
      format: 'pdf',
      period: rendPeriodo,
      grade: 'Todos',
      section: 'Todas'
    });
  };

  // ==========================================
  // FAST EXPORT CENTER HANDLER
  // ==========================================
  const handleFastExport = () => {
    if (expType === 'calificaciones') {
      if (expFormat === 'excel') {
        handleExportCalificacionesExcel();
      } else {
        handlePrintCalificacionesPDF();
      }
    } else if (expType === 'asistencia') {
      if (expFormat === 'excel') {
        handleExportAsistenciaExcel();
      } else {
        handlePrintAsistenciaPDF();
      }
    } else if (expType === 'rendimiento') {
      if (expFormat === 'excel') {
        handleExportRendimientoExcel();
      } else {
        handlePrintRendimientoPDF();
      }
    } else if (expType === 'estudiantes') {
      // Direct student list export
      const dataToExport = students.map((s, i) => ({
        'N°': i + 1,
        'DNI / ID': s.id,
        'Nombre Completo': s.nombre,
        'Grado': normalizeGrade(s.grado),
        'Sección': s.seccion,
        'Correo Institucional': s.email || '-',
        'Estado': s.estado || 'Activo'
      }));

      if (expFormat === 'excel') {
        exportDataToExcel(
          dataToExport,
          'Directorio_Estudiantes',
          `Directorio_Estudiantes_${new Date().getFullYear()}`,
          'Directorio Oficial de Estudiantes Matriculados'
        );
      } else {
        triggerPrint(
          'DIRECTORIO OFICIAL DE ESTUDIANTES',
          `Año Académico ${new Date().getFullYear()} — ${config.nombre}`,
          ['N°', 'DNI', 'Estudiante', 'Grado', 'Sección', 'Correo', 'Estado'],
          dataToExport.map(s => [s['N°'], s['DNI / ID'], s['Nombre Completo'], s['Grado'], s['Sección'], s['Correo Institucional'], s['Estado']]),
          [{ label: 'Total Matriculados', value: students.length }]
        );
      }

      addRecentReport({
        name: 'Directorio General de Estudiantes',
        type: 'estudiantes',
        format: expFormat,
        grade: 'Todos',
        section: 'Todas'
      });
    }

    setActiveModal(null);
  };

  // Download a recent report on click
  const handleDownloadRecentReport = (rep: RecentReport) => {
    showToast(`Preparando descarga de "${rep.name}"...`, 'info');
    if (rep.type === 'calificaciones') {
      if (rep.format === 'excel') handleExportCalificacionesExcel();
      else handlePrintCalificacionesPDF();
    } else if (rep.type === 'asistencia') {
      if (rep.format === 'excel') handleExportAsistenciaExcel();
      else handlePrintAsistenciaPDF();
    } else if (rep.type === 'rendimiento') {
      if (rep.format === 'excel') handleExportRendimientoExcel();
      else handlePrintRendimientoPDF();
    } else {
      if (rep.format === 'excel') {
        const dataToExport = students.map((s, i) => ({
          'N°': i + 1,
          'DNI / ID': s.id,
          'Estudiante': s.nombre,
          'Grado': normalizeGrade(s.grado),
          'Sección': s.seccion,
        }));
        exportDataToExcel(dataToExport, 'Estudiantes', 'Directorio_Estudiantes', 'Directorio de Estudiantes');
      } else {
        triggerPrint(
          'DIRECTORIO DE ESTUDIANTES',
          config.nombre,
          ['N°', 'DNI', 'Estudiante', 'Grado', 'Sección'],
          students.map((s, i) => [i + 1, s.id, s.nombre, normalizeGrade(s.grado), s.seccion]),
          [{ label: 'Total Estudiantes', value: students.length }]
        );
      }
    }
  };

  return (
    <div className="flex flex-col gap-section-gap max-w-max-content-width w-full mx-auto relative pb-10">
      {/* Toast Alert */}
      {toast && (
        <div className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-5 py-3 rounded-xl shadow-2xl text-on-surface border transition-all animate-bounce ${
          toast.type === 'success' ? 'bg-secondary-container text-on-secondary-container border-secondary/30' :
          toast.type === 'error' ? 'bg-error-container text-on-error-container border-error/30' :
          'bg-surface-container-high text-on-surface border-surface-container-highest'
        }`}>
          <span className="material-symbols-outlined text-[20px]">
            {toast.type === 'success' ? 'check_circle' : toast.type === 'error' ? 'error' : 'info'}
          </span>
          <span className="text-body-sm font-semibold">{toast.message}</span>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-headline-xl font-headline-xl text-on-surface">Reportes Académicos</h2>
          <p className="text-body-md font-body-md text-on-surface-variant mt-1">
            Análisis, consulta y exportación oficial de datos institucionales de {config.nombre_corto}.
          </p>
        </div>
        <button
          onClick={() => setActiveModal('export_center')}
          className="flex items-center gap-2 bg-primary text-on-primary px-4 py-2.5 rounded-DEFAULT text-label-md font-label-md hover:bg-surface-tint transition-all shadow-sm active:scale-95 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[20px]">download</span>
          Exportar Reporte
        </button>
      </div>

      {/* Report Cards (Interactive Generators) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter">
        {[
          {
            type: 'calificaciones' as const,
            title: 'Reporte de Calificaciones',
            desc: 'Notas por bimestre, grado y sección con cálculo de promedios',
            icon: 'bar_chart',
            color: 'text-tertiary',
            bg: 'bg-tertiary-fixed',
            badge: `${calificacionesReportData.totalEvaluated} evaluados`
          },
          {
            type: 'asistencia' as const,
            title: 'Reporte de Asistencia',
            desc: 'Faltas, tardanzas, porcentaje de asistencia y alertas tempranas',
            icon: 'event_available',
            color: 'text-secondary',
            bg: 'bg-secondary-fixed',
            badge: `${asistenciaReportData.globalPct}% asistencia`
          },
          {
            type: 'rendimiento' as const,
            title: 'Reporte de Rendimiento',
            desc: 'Comparativo por grado y desempeño docente institucional',
            icon: 'assessment',
            color: 'text-primary',
            bg: 'bg-primary-fixed',
            badge: `${rendimientoReportData.institutionalAvg} prom. global`
          },
        ].map(r => (
          <button
            key={r.title}
            onClick={() => setActiveModal(r.type)}
            className="bg-surface-container-lowest rounded-xl border border-surface-container-highest p-6 text-left hover:shadow-lg transition-all hover:border-primary/50 elevation-1 group flex flex-col justify-between cursor-pointer"
          >
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className={`w-12 h-12 ${r.bg} rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform`}>
                  <span className={`material-symbols-outlined text-2xl ${r.color}`} style={{ fontVariationSettings: "'FILL' 1" }}>{r.icon}</span>
                </div>
                <span className="text-[11px] font-semibold uppercase tracking-wider bg-surface-container-high px-2.5 py-1 rounded-full text-on-surface-variant">
                  {r.badge}
                </span>
              </div>
              <h3 className="text-headline-md font-headline-md text-on-surface mb-1 group-hover:text-primary transition-colors">{r.title}</h3>
              <p className="text-body-sm font-body-sm text-on-surface-variant leading-relaxed">{r.desc}</p>
            </div>
            <div className={`flex items-center gap-1.5 mt-5 ${r.color} text-label-md font-bold group-hover:translate-x-1 transition-transform`}>
              <span>Generar</span>
              <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
            </div>
          </button>
        ))}
      </div>

      {/* Academic Performance Chart */}
      <div className="bg-surface-container-lowest rounded-xl border border-surface-container-highest p-6 elevation-1">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-6">
          <div>
            <h3 className="text-headline-md font-headline-md text-on-surface">Rendimiento por Grado — {new Date().getFullYear()}</h3>
            <p className="text-body-xs text-on-surface-variant mt-0.5">Promedio general ponderado y porcentaje de avance institucional</p>
          </div>
          <div className="relative">
            <select
              value={dashboardBimestre}
              onChange={(e) => setDashboardBimestre(e.target.value)}
              className="appearance-none pl-3 pr-8 py-1.5 border border-surface-container-highest rounded-DEFAULT text-body-sm focus:outline-none focus:border-primary bg-surface-container-lowest text-on-surface cursor-pointer font-medium hover:border-primary/40 transition-colors"
            >
              {BIMESTRES.map(b => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
            <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">arrow_drop_down</span>
          </div>
        </div>

        <div className="space-y-4">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary"></div>
            </div>
          ) : (
            dashboardPerformances.map(g => (
              <div key={g.grade} className="flex items-center gap-4 group">
                <span className="text-body-sm font-semibold text-on-surface w-24">{g.grade}</span>
                <div className="flex-1 h-3.5 bg-surface-container-highest rounded-full overflow-hidden p-0.5">
                  <div
                    className={`h-full ${g.color} rounded-full transition-all duration-500`}
                    style={{ width: `${Math.max(g.pct, g.evaluatedCount > 0 ? 5 : 0)}%` }}
                  />
                </div>
                <span className={`text-body-sm font-bold w-12 text-right ${getGradeColor(g.avg)}`}>
                  {g.evaluatedCount > 0 ? g.avg : '-'}
                </span>
                <span className="text-label-sm text-on-surface-variant w-12 text-right">
                  {g.evaluatedCount > 0 ? `${g.pct}%` : '0%'}
                </span>
                <span className="text-[11px] text-on-surface-variant w-24 text-right hidden sm:inline-block">
                  {g.evaluatedCount} notas
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Recent Reports Table */}
      <div className="bg-surface-container-lowest rounded-xl border border-surface-container-highest overflow-hidden elevation-1">
        <div className="px-6 py-4 border-b border-surface-container-highest flex justify-between items-center bg-surface-bright">
          <div>
            <h3 className="text-headline-md font-headline-md text-on-surface">Reportes Generados Recientemente</h3>
            <p className="text-body-xs text-on-surface-variant mt-0.5">Historial y acceso directo a descargas oficiales</p>
          </div>
          <span className="text-label-sm text-on-surface-variant bg-surface-container px-2.5 py-1 rounded-full">
            {recentReports.length} reportes
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface-container-low">
              <tr>
                {['Reporte', 'Fecha', 'Generado por', 'Formato', 'Acciones'].map(h => (
                  <th key={h} className="py-3 px-6 text-label-md font-label-md text-on-surface-variant border-b border-surface-container-highest">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-container-highest">
              {recentReports.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-on-surface-variant text-body-sm">
                    No hay reportes recientes. Genera uno usando las tarjetas superiores.
                  </td>
                </tr>
              ) : (
                recentReports.map((r) => (
                  <tr key={r.id} className="hover:bg-surface-container-low transition-colors group">
                    <td className="py-3.5 px-6">
                      <div className="flex items-center gap-3">
                        <span className={`material-symbols-outlined text-[22px] ${
                          r.format === 'pdf' ? 'text-error' : 'text-secondary'
                        }`} style={{ fontVariationSettings: "'FILL' 1" }}>
                          {r.format === 'pdf' ? 'picture_as_pdf' : 'table_chart'}
                        </span>
                        <div>
                          <p className="text-body-sm font-medium text-on-surface">{r.name}</p>
                          <p className="text-[11px] text-on-surface-variant capitalize">{r.type}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-6 text-body-sm text-on-surface-variant whitespace-nowrap">{r.date}</td>
                    <td className="py-3.5 px-6 text-body-sm text-on-surface-variant">{r.by}</td>
                    <td className="py-3.5 px-6">
                      <span className={`px-2 py-0.5 rounded text-[11px] font-bold uppercase ${
                        r.format === 'pdf'
                          ? 'bg-error-container text-on-error-container'
                          : 'bg-secondary-container text-on-secondary-container'
                      }`}>
                        {r.format === 'pdf' ? 'PDF' : 'Excel'}
                      </span>
                    </td>
                    <td className="py-3.5 px-6">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleDownloadRecentReport(r)}
                          title="Descargar archivo"
                          className="flex items-center gap-1.5 text-label-sm font-semibold bg-surface-container hover:bg-primary hover:text-on-primary text-primary px-3 py-1.5 rounded-DEFAULT transition-all cursor-pointer shadow-xs"
                        >
                          <span className="material-symbols-outlined text-[16px]">download</span>
                          Descargar
                        </button>
                        <button
                          onClick={() => {
                            if (r.type === 'calificaciones') setActiveModal('calificaciones');
                            else if (r.type === 'asistencia') setActiveModal('asistencia');
                            else if (r.type === 'rendimiento') setActiveModal('rendimiento');
                            else setActiveModal('export_center');
                          }}
                          title="Abrir generador interactivo"
                          className="p-1.5 text-on-surface-variant hover:text-primary hover:bg-surface-container rounded-DEFAULT transition-colors cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[18px]">visibility</span>
                        </button>
                        <button
                          onClick={() => removeRecentReport(r.id)}
                          title="Quitar del historial"
                          className="p-1.5 text-on-surface-variant hover:text-error hover:bg-surface-container rounded-DEFAULT transition-colors cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[18px]">delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ======================================================== */}
      {/* MODAL 1: REPORTE DE CALIFICACIONES                       */}
      {/* ======================================================== */}
      {activeModal === 'calificaciones' && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-5xl overflow-hidden shadow-2xl max-h-[92vh] flex flex-col animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="p-6 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center sticky top-0 z-10">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-tertiary-fixed flex items-center justify-center text-tertiary">
                  <span className="material-symbols-outlined text-2xl" style={{ fontVariationSettings: "'FILL' 1" }}>bar_chart</span>
                </div>
                <div>
                  <h3 className="text-headline-md font-headline-md text-on-surface">Generador de Reporte de Calificaciones</h3>
                  <p className="text-body-xs text-on-surface-variant">Notas por bimestre, grado y sección con cálculo automático de promedios</p>
                </div>
              </div>
              <button
                onClick={() => setActiveModal(null)}
                className="text-on-surface-variant hover:text-on-surface p-1.5 rounded-full hover:bg-surface-container transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[24px]">close</span>
              </button>
            </div>

            {/* Modal Filters */}
            <div className="p-6 border-b border-surface-container-highest bg-surface-container-low grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-label-xs font-semibold uppercase text-on-surface-variant mb-1">Periodo / Bimestre</label>
                <select
                  value={calPeriodo}
                  onChange={(e) => setCalPeriodo(e.target.value)}
                  className="w-full bg-surface-container-lowest border border-surface-container-highest rounded-DEFAULT px-3 py-2 text-body-sm text-on-surface focus:outline-none focus:border-primary"
                >
                  {BIMESTRES.map(b => <option key={b} value={b}>{b}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-label-xs font-semibold uppercase text-on-surface-variant mb-1">Grado</label>
                <select
                  value={calGrado}
                  onChange={(e) => setCalGrado(e.target.value)}
                  className="w-full bg-surface-container-lowest border border-surface-container-highest rounded-DEFAULT px-3 py-2 text-body-sm text-on-surface focus:outline-none focus:border-primary"
                >
                  {GRADOS.map(g => <option key={g} value={g}>{g === 'Todos' ? 'Todos los Grados' : `${g} Grado`}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-label-xs font-semibold uppercase text-on-surface-variant mb-1">Sección</label>
                <select
                  value={calSeccion}
                  onChange={(e) => setCalSeccion(e.target.value)}
                  className="w-full bg-surface-container-lowest border border-surface-container-highest rounded-DEFAULT px-3 py-2 text-body-sm text-on-surface focus:outline-none focus:border-primary"
                >
                  {SECCIONES.map(s => <option key={s} value={s}>{s === 'Todas' ? 'Todas las Secciones' : `Sección "${s}"`}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-label-xs font-semibold uppercase text-on-surface-variant mb-1">Buscar Alumno / DNI</label>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Filtrar por nombre o DNI..."
                    value={calSearch}
                    onChange={(e) => setCalSearch(e.target.value)}
                    className="w-full bg-surface-container-lowest border border-surface-container-highest rounded-DEFAULT pl-8 pr-3 py-2 text-body-sm text-on-surface focus:outline-none focus:border-primary"
                  />
                  <span className="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-[18px] text-on-surface-variant">search</span>
                </div>
              </div>
            </div>

            {/* Quick KPI Stats Bar */}
            <div className="px-6 py-4 bg-surface-container-lowest border-b border-surface-container-highest grid grid-cols-2 sm:grid-cols-5 gap-4">
              <div className="p-3 rounded-lg bg-surface-container-low border border-surface-container-highest">
                <span className="text-body-xs text-on-surface-variant block">Alumnos Evaluados</span>
                <span className="text-headline-md font-bold text-on-surface">{calificacionesReportData.totalEvaluated} / {calificacionesReportData.totalStudents}</span>
              </div>
              <div className="p-3 rounded-lg bg-surface-container-low border border-surface-container-highest">
                <span className="text-body-xs text-on-surface-variant block">Promedio General</span>
                <span className={`text-headline-md font-bold ${getGradeColor(calificacionesReportData.globalAvg)}`}>
                  {calificacionesReportData.globalAvg} <span className="text-xs text-on-surface-variant font-normal">/ 20</span>
                </span>
              </div>
              <div className="p-3 rounded-lg bg-secondary-container/15 border border-secondary/20">
                <span className="text-body-xs text-on-surface-variant block">Tasa de Aprobación</span>
                <span className="text-headline-md font-bold text-secondary">{calificacionesReportData.pctAprobados}%</span>
              </div>
              <div className="p-3 rounded-lg bg-tertiary-fixed/30 border border-tertiary/20">
                <span className="text-body-xs text-on-surface-variant block">Sobresalientes (≥17)</span>
                <span className="text-headline-md font-bold text-tertiary">{calificacionesReportData.sobresalientes}</span>
              </div>
              <div className="p-3 rounded-lg bg-error-container/20 border border-error/20">
                <span className="text-body-xs text-on-surface-variant block">En Riesgo (&lt;11)</span>
                <span className="text-headline-md font-bold text-error">{calificacionesReportData.enRiesgo}</span>
              </div>
            </div>

            {/* Modal Table Content */}
            <div className="flex-1 overflow-y-auto p-6">
              <div className="border border-surface-container-highest rounded-lg overflow-hidden">
                <table className="w-full text-left border-collapse text-body-sm">
                  <thead className="bg-surface-container text-on-surface-variant font-semibold text-[12px] uppercase tracking-wider">
                    <tr>
                      <th className="py-2.5 px-4 border-b border-surface-container-highest">DNI</th>
                      <th className="py-2.5 px-4 border-b border-surface-container-highest">Estudiante</th>
                      <th className="py-2.5 px-4 border-b border-surface-container-highest">Grado/Sec</th>
                      <th className="py-2.5 px-4 border-b border-surface-container-highest text-center">Matemática</th>
                      <th className="py-2.5 px-4 border-b border-surface-container-highest text-center">Comunicación</th>
                      <th className="py-2.5 px-4 border-b border-surface-container-highest text-center">Ciencias</th>
                      <th className="py-2.5 px-4 border-b border-surface-container-highest text-center">Historia</th>
                      <th className="py-2.5 px-4 border-b border-surface-container-highest text-center">Promedio</th>
                      <th className="py-2.5 px-4 border-b border-surface-container-highest text-center">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-container-highest">
                    {calificacionesReportData.rows.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-8 text-center text-on-surface-variant">
                          No se encontraron calificaciones con los filtros seleccionados.
                        </td>
                      </tr>
                    ) : (
                      calificacionesReportData.rows.map(r => (
                        <tr key={r.id} className="hover:bg-surface-container-low transition-colors">
                          <td className="py-2.5 px-4 font-mono text-xs text-on-surface-variant">{r.id}</td>
                          <td className="py-2.5 px-4 font-medium text-on-surface">{r.nombre}</td>
                          <td className="py-2.5 px-4 text-on-surface-variant">{r.gradoSeccion}</td>
                          <td className={`py-2.5 px-4 text-center ${getGradeColor(r.mat)}`}>{r.mat}</td>
                          <td className={`py-2.5 px-4 text-center ${getGradeColor(r.com)}`}>{r.com}</td>
                          <td className={`py-2.5 px-4 text-center ${getGradeColor(r.cie)}`}>{r.cie}</td>
                          <td className={`py-2.5 px-4 text-center ${getGradeColor(r.his)}`}>{r.his}</td>
                          <td className={`py-2.5 px-4 text-center font-bold ${getGradeColor(r.promedio)}`}>
                            {r.promedio}
                          </td>
                          <td className="py-2.5 px-4 text-center">
                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                              r.status === 'Sobresaliente' ? 'bg-tertiary-fixed text-on-tertiary-fixed-variant' :
                              r.status === 'Aprobado' ? 'bg-secondary-container text-on-secondary-container' :
                              r.status === 'En Riesgo' ? 'bg-error-container text-on-error-container' :
                              'bg-surface-container text-on-surface-variant'
                            }`}>
                              {r.status}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Modal Footer Actions */}
            <div className="p-6 border-t border-surface-container-highest bg-surface-bright flex flex-col sm:flex-row justify-between items-center gap-4">
              <span className="text-body-xs text-on-surface-variant">
                Mostrando {calificacionesReportData.rows.length} registros oficiales
              </span>
              <div className="flex items-center gap-3 w-full sm:w-auto">
                <button
                  onClick={handleExportCalificacionesExcel}
                  className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-secondary text-on-secondary px-4 py-2.5 rounded-DEFAULT text-label-md font-semibold hover:bg-secondary-container hover:text-on-secondary-container transition-all shadow-sm cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[20px]">table_chart</span>
                  Descargar Excel (.xlsx)
                </button>
                <button
                  onClick={handlePrintCalificacionesPDF}
                  className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-primary text-on-primary px-4 py-2.5 rounded-DEFAULT text-label-md font-semibold hover:bg-surface-tint transition-all shadow-sm cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[20px]">print</span>
                  Imprimir / Guardar PDF
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 2: REPORTE DE ASISTENCIA                           */}
      {/* ======================================================== */}
      {activeModal === 'asistencia' && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-5xl overflow-hidden shadow-2xl max-h-[92vh] flex flex-col animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="p-6 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center sticky top-0 z-10">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-secondary-fixed flex items-center justify-center text-secondary">
                  <span className="material-symbols-outlined text-2xl" style={{ fontVariationSettings: "'FILL' 1" }}>event_available</span>
                </div>
                <div>
                  <h3 className="text-headline-md font-headline-md text-on-surface">Generador de Reporte de Asistencia</h3>
                  <p className="text-body-xs text-on-surface-variant">Métricas de puntualidad, faltas, tardanzas y semáforo de riesgo por inasistencia</p>
                </div>
              </div>
              <button
                onClick={() => setActiveModal(null)}
                className="text-on-surface-variant hover:text-on-surface p-1.5 rounded-full hover:bg-surface-container transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[24px]">close</span>
              </button>
            </div>

            {/* Modal Filters */}
            <div className="p-6 border-b border-surface-container-highest bg-surface-container-low grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-label-xs font-semibold uppercase text-on-surface-variant mb-1">Periodo de Fecha</label>
                <select
                  value={astRango}
                  onChange={(e) => setAstRango(e.target.value)}
                  className="w-full bg-surface-container-lowest border border-surface-container-highest rounded-DEFAULT px-3 py-2 text-body-sm text-on-surface focus:outline-none focus:border-primary"
                >
                  <option value="Semana Actual">Semana Actual</option>
                  <option value="Mes Actual">Mes Actual</option>
                  <option value="Últimos 30 días">Últimos 30 días</option>
                  <option value="Año Completo">Año Completo (2026)</option>
                </select>
              </div>

              <div>
                <label className="block text-label-xs font-semibold uppercase text-on-surface-variant mb-1">Grado</label>
                <select
                  value={astGrado}
                  onChange={(e) => setAstGrado(e.target.value)}
                  className="w-full bg-surface-container-lowest border border-surface-container-highest rounded-DEFAULT px-3 py-2 text-body-sm text-on-surface focus:outline-none focus:border-primary"
                >
                  {GRADOS.map(g => <option key={g} value={g}>{g === 'Todos' ? 'Todos los Grados' : `${g} Grado`}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-label-xs font-semibold uppercase text-on-surface-variant mb-1">Sección</label>
                <select
                  value={astSeccion}
                  onChange={(e) => setAstSeccion(e.target.value)}
                  className="w-full bg-surface-container-lowest border border-surface-container-highest rounded-DEFAULT px-3 py-2 text-body-sm text-on-surface focus:outline-none focus:border-primary"
                >
                  {SECCIONES.map(s => <option key={s} value={s}>{s === 'Todas' ? 'Todas las Secciones' : `Sección "${s}"`}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-label-xs font-semibold uppercase text-on-surface-variant mb-1">Buscar Alumno / DNI</label>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Filtrar estudiante..."
                    value={astSearch}
                    onChange={(e) => setAstSearch(e.target.value)}
                    className="w-full bg-surface-container-lowest border border-surface-container-highest rounded-DEFAULT pl-8 pr-3 py-2 text-body-sm text-on-surface focus:outline-none focus:border-primary"
                  />
                  <span className="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-[18px] text-on-surface-variant">search</span>
                </div>
              </div>
            </div>

            {/* Quick KPI Stats Bar */}
            <div className="px-6 py-4 bg-surface-container-lowest border-b border-surface-container-highest grid grid-cols-2 sm:grid-cols-5 gap-4">
              <div className="p-3 rounded-lg bg-surface-container-low border border-surface-container-highest">
                <span className="text-body-xs text-on-surface-variant block">% Asistencia General</span>
                <span className="text-headline-md font-bold text-secondary">{asistenciaReportData.globalPct}%</span>
              </div>
              <div className="p-3 rounded-lg bg-secondary-container/15 border border-secondary/20">
                <span className="text-body-xs text-on-surface-variant block">Total Presentes (P)</span>
                <span className="text-headline-md font-bold text-secondary">{asistenciaReportData.totalP}</span>
              </div>
              <div className="p-3 rounded-lg bg-tertiary-fixed/30 border border-tertiary/20">
                <span className="text-body-xs text-on-surface-variant block">Total Tardanzas (T)</span>
                <span className="text-headline-md font-bold text-tertiary">{asistenciaReportData.totalT}</span>
              </div>
              <div className="p-3 rounded-lg bg-error-container/20 border border-error/20">
                <span className="text-body-xs text-on-surface-variant block">Total Faltas (F)</span>
                <span className="text-headline-md font-bold text-error">{asistenciaReportData.totalF}</span>
              </div>
              <div className="p-3 rounded-lg bg-surface-container-low border border-surface-container-highest">
                <span className="text-body-xs text-on-surface-variant block">Alumnos en Alerta</span>
                <span className="text-headline-md font-bold text-error">{asistenciaReportData.studentsAtRisk}</span>
              </div>
            </div>

            {/* Modal Table Content */}
            <div className="flex-1 overflow-y-auto p-6">
              <div className="border border-surface-container-highest rounded-lg overflow-hidden">
                <table className="w-full text-left border-collapse text-body-sm">
                  <thead className="bg-surface-container text-on-surface-variant font-semibold text-[12px] uppercase tracking-wider">
                    <tr>
                      <th className="py-2.5 px-4 border-b border-surface-container-highest">DNI</th>
                      <th className="py-2.5 px-4 border-b border-surface-container-highest">Estudiante</th>
                      <th className="py-2.5 px-4 border-b border-surface-container-highest">Grado/Sec</th>
                      <th className="py-2.5 px-4 border-b border-surface-container-highest text-center">Presentes (P)</th>
                      <th className="py-2.5 px-4 border-b border-surface-container-highest text-center">Tardanzas (T)</th>
                      <th className="py-2.5 px-4 border-b border-surface-container-highest text-center">Faltas (F)</th>
                      <th className="py-2.5 px-4 border-b border-surface-container-highest text-center">Total Días</th>
                      <th className="py-2.5 px-4 border-b border-surface-container-highest text-center">% Asistencia</th>
                      <th className="py-2.5 px-4 border-b border-surface-container-highest text-center">Condición</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-container-highest">
                    {asistenciaReportData.rows.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-8 text-center text-on-surface-variant">
                          No se encontraron registros de asistencia con los filtros seleccionados.
                        </td>
                      </tr>
                    ) : (
                      asistenciaReportData.rows.map(r => (
                        <tr key={r.id} className="hover:bg-surface-container-low transition-colors">
                          <td className="py-2.5 px-4 font-mono text-xs text-on-surface-variant">{r.id}</td>
                          <td className="py-2.5 px-4 font-medium text-on-surface">{r.nombre}</td>
                          <td className="py-2.5 px-4 text-on-surface-variant">{r.gradoSeccion}</td>
                          <td className="py-2.5 px-4 text-center font-semibold text-secondary">{r.p}</td>
                          <td className="py-2.5 px-4 text-center font-semibold text-tertiary">{r.t}</td>
                          <td className="py-2.5 px-4 text-center font-semibold text-error">{r.f}</td>
                          <td className="py-2.5 px-4 text-center text-on-surface-variant">{r.total}</td>
                          <td className="py-2.5 px-4 text-center">
                            <span className="font-bold text-on-surface">{r.pct}%</span>
                          </td>
                          <td className="py-2.5 px-4 text-center">
                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${r.badgeStyle}`}>
                              {r.condition}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Modal Footer Actions */}
            <div className="p-6 border-t border-surface-container-highest bg-surface-bright flex flex-col sm:flex-row justify-between items-center gap-4">
              <span className="text-body-xs text-on-surface-variant">
                Total estudiantes procesados: {asistenciaReportData.rows.length}
              </span>
              <div className="flex items-center gap-3 w-full sm:w-auto">
                <button
                  onClick={handleExportAsistenciaExcel}
                  className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-secondary text-on-secondary px-4 py-2.5 rounded-DEFAULT text-label-md font-semibold hover:bg-secondary-container hover:text-on-secondary-container transition-all shadow-sm cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[20px]">table_chart</span>
                  Descargar Excel (.xlsx)
                </button>
                <button
                  onClick={handlePrintAsistenciaPDF}
                  className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-primary text-on-primary px-4 py-2.5 rounded-DEFAULT text-label-md font-semibold hover:bg-surface-tint transition-all shadow-sm cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[20px]">print</span>
                  Imprimir / Guardar PDF
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 3: REPORTE DE RENDIMIENTO                          */}
      {/* ======================================================== */}
      {activeModal === 'rendimiento' && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-5xl overflow-hidden shadow-2xl max-h-[92vh] flex flex-col animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="p-6 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center sticky top-0 z-10">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary-fixed flex items-center justify-center text-primary">
                  <span className="material-symbols-outlined text-2xl" style={{ fontVariationSettings: "'FILL' 1" }}>assessment</span>
                </div>
                <div>
                  <h3 className="text-headline-md font-headline-md text-on-surface">Reporte de Rendimiento Institucional Comparativo</h3>
                  <p className="text-body-xs text-on-surface-variant">Análisis comparativo de avance por grado académico y departamentos docentes</p>
                </div>
              </div>
              <button
                onClick={() => setActiveModal(null)}
                className="text-on-surface-variant hover:text-on-surface p-1.5 rounded-full hover:bg-surface-container transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[24px]">close</span>
              </button>
            </div>

            {/* Modal Subheader & Tabs */}
            <div className="p-6 border-b border-surface-container-highest bg-surface-container-low flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div className="flex items-center gap-2 bg-surface-container p-1 rounded-lg">
                <button
                  onClick={() => setRendTab('grados')}
                  className={`px-4 py-1.5 rounded-md text-label-sm font-semibold transition-all cursor-pointer ${
                    rendTab === 'grados'
                      ? 'bg-surface-container-lowest text-primary shadow-xs'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Comparativo por Grado
                </button>
                <button
                  onClick={() => setRendTab('docentes')}
                  className={`px-4 py-1.5 rounded-md text-label-sm font-semibold transition-all cursor-pointer ${
                    rendTab === 'docentes'
                      ? 'bg-surface-container-lowest text-primary shadow-xs'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Desempeño por Docente
                </button>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <span className="text-label-xs font-semibold uppercase text-on-surface-variant whitespace-nowrap">Periodo:</span>
                <select
                  value={rendPeriodo}
                  onChange={(e) => setRendPeriodo(e.target.value)}
                  className="bg-surface-container-lowest border border-surface-container-highest rounded-DEFAULT px-3 py-1.5 text-body-sm text-on-surface focus:outline-none focus:border-primary cursor-pointer"
                >
                  {BIMESTRES.map(b => <option key={b} value={b}>{b}</option>)}
                </select>
              </div>
            </div>

            {/* Quick KPI Stats Bar */}
            <div className="px-6 py-4 bg-surface-container-lowest border-b border-surface-container-highest grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="p-3 rounded-lg bg-surface-container-low border border-surface-container-highest">
                <span className="text-body-xs text-on-surface-variant block">Promedio Institucional</span>
                <span className={`text-headline-md font-bold ${getGradeColor(rendimientoReportData.institutionalAvg)}`}>
                  {rendimientoReportData.institutionalAvg} <span className="text-xs text-on-surface-variant font-normal">/ 20</span>
                </span>
              </div>
              <div className="p-3 rounded-lg bg-secondary-container/15 border border-secondary/20">
                <span className="text-body-xs text-on-surface-variant block">Grado con Mayor Promedio</span>
                <span className="text-headline-md font-bold text-secondary truncate block">{rendimientoReportData.highestGrade}</span>
              </div>
              <div className="p-3 rounded-lg bg-tertiary-fixed/30 border border-tertiary/20">
                <span className="text-body-xs text-on-surface-variant block">Grado que Requiere Refuerzo</span>
                <span className="text-headline-md font-bold text-tertiary truncate block">{rendimientoReportData.lowestGrade}</span>
              </div>
              <div className="p-3 rounded-lg bg-surface-container-low border border-surface-container-highest">
                <span className="text-body-xs text-on-surface-variant block">Docentes Activos</span>
                <span className="text-headline-md font-bold text-primary">{teachers.length} docentes</span>
              </div>
            </div>

            {/* Modal Body Tab 1 or Tab 2 */}
            <div className="flex-1 overflow-y-auto p-6">
              {rendTab === 'grados' ? (
                <div className="border border-surface-container-highest rounded-lg overflow-hidden">
                  <table className="w-full text-left border-collapse text-body-sm">
                    <thead className="bg-surface-container text-on-surface-variant font-semibold text-[12px] uppercase tracking-wider">
                      <tr>
                        <th className="py-2.5 px-4 border-b border-surface-container-highest">Grado</th>
                        <th className="py-2.5 px-4 border-b border-surface-container-highest text-center">Matriculados</th>
                        <th className="py-2.5 px-4 border-b border-surface-container-highest text-center">Notas Evaluadas</th>
                        <th className="py-2.5 px-4 border-b border-surface-container-highest text-center">Promedio</th>
                        <th className="py-2.5 px-4 border-b border-surface-container-highest text-center">Aprobados</th>
                        <th className="py-2.5 px-4 border-b border-surface-container-highest text-center">En Riesgo</th>
                        <th className="py-2.5 px-4 border-b border-surface-container-highest text-center">Tasa Aprobación</th>
                        <th className="py-2.5 px-4 border-b border-surface-container-highest text-center">Nivel de Logro</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-surface-container-highest">
                      {rendimientoReportData.gradeStats.map(g => (
                        <tr key={g.grado} className="hover:bg-surface-container-low transition-colors">
                          <td className="py-3 px-4 font-bold text-on-surface">{g.grado}</td>
                          <td className="py-3 px-4 text-center text-on-surface-variant">{g.totalAlumnos} alumnos</td>
                          <td className="py-3 px-4 text-center text-on-surface-variant">{g.totalNotas}</td>
                          <td className={`py-3 px-4 text-center font-bold ${getGradeColor(g.promedio)}`}>
                            {g.totalNotas > 0 ? g.promedio : '-'}
                          </td>
                          <td className="py-3 px-4 text-center text-secondary font-semibold">{g.aprobados}</td>
                          <td className="py-3 px-4 text-center text-error font-semibold">{g.desaprobados}</td>
                          <td className="py-3 px-4 text-center">
                            <span className="font-semibold text-on-surface">{g.totalNotas > 0 ? `${g.pctAprobados}%` : '-'}</span>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                              g.nivel === 'Destacado' ? 'bg-secondary-container text-on-secondary-container' :
                              g.nivel === 'Esperado' ? 'bg-primary-fixed text-on-primary-fixed-variant' :
                              'bg-error-container text-on-error-container'
                            }`}>
                              {g.nivel}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="border border-surface-container-highest rounded-lg overflow-hidden">
                  <table className="w-full text-left border-collapse text-body-sm">
                    <thead className="bg-surface-container text-on-surface-variant font-semibold text-[12px] uppercase tracking-wider">
                      <tr>
                        <th className="py-2.5 px-4 border-b border-surface-container-highest">Docente</th>
                        <th className="py-2.5 px-4 border-b border-surface-container-highest">Departamento</th>
                        <th className="py-2.5 px-4 border-b border-surface-container-highest">Cursos a Cargo</th>
                        <th className="py-2.5 px-4 border-b border-surface-container-highest text-center">Notas Asignadas</th>
                        <th className="py-2.5 px-4 border-b border-surface-container-highest text-center">Promedio Cursos</th>
                        <th className="py-2.5 px-4 border-b border-surface-container-highest text-center">Estado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-surface-container-highest">
                      {rendimientoReportData.teacherStats.map(t => (
                        <tr key={t.id} className="hover:bg-surface-container-low transition-colors">
                          <td className="py-3 px-4 font-semibold text-on-surface">{t.nombre}</td>
                          <td className="py-3 px-4 text-on-surface-variant">{t.departamento}</td>
                          <td className="py-3 px-4 text-on-surface-variant text-xs">{t.cursos}</td>
                          <td className="py-3 px-4 text-center text-on-surface-variant font-semibold">{t.totalNotas}</td>
                          <td className={`py-3 px-4 text-center font-bold ${getGradeColor(t.promedio)}`}>
                            {t.promedio}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-secondary-container text-on-secondary-container">
                              {t.estado}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Modal Footer Actions */}
            <div className="p-6 border-t border-surface-container-highest bg-surface-bright flex flex-col sm:flex-row justify-between items-center gap-4">
              <span className="text-body-xs text-on-surface-variant">
                Comparativa generada para {rendPeriodo}
              </span>
              <div className="flex items-center gap-3 w-full sm:w-auto">
                <button
                  onClick={handleExportRendimientoExcel}
                  className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-secondary text-on-secondary px-4 py-2.5 rounded-DEFAULT text-label-md font-semibold hover:bg-secondary-container hover:text-on-secondary-container transition-all shadow-sm cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[20px]">table_chart</span>
                  Descargar Excel (.xlsx)
                </button>
                <button
                  onClick={handlePrintRendimientoPDF}
                  className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-primary text-on-primary px-4 py-2.5 rounded-DEFAULT text-label-md font-semibold hover:bg-surface-tint transition-all shadow-sm cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[20px]">print</span>
                  Imprimir / Guardar PDF
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 4: CENTRO DE EXPORTACIÓN RÁPIDA                     */}
      {/* ======================================================== */}
      {activeModal === 'export_center' && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="p-6 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary-fixed flex items-center justify-center text-primary">
                  <span className="material-symbols-outlined text-2xl">download</span>
                </div>
                <div>
                  <h3 className="text-headline-md font-headline-md text-on-surface">Centro de Exportación Oficial</h3>
                  <p className="text-body-xs text-on-surface-variant">Descarga rápida de datos consolidados para {config.siglas}</p>
                </div>
              </div>
              <button
                onClick={() => setActiveModal(null)}
                className="text-on-surface-variant hover:text-on-surface p-1.5 rounded-full hover:bg-surface-container transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[24px]">close</span>
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-label-sm font-semibold text-on-surface mb-1.5">Tipo de Reporte a Exportar</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'calificaciones', label: 'Calificaciones', icon: 'bar_chart' },
                    { id: 'asistencia', label: 'Asistencia', icon: 'event_available' },
                    { id: 'rendimiento', label: 'Rendimiento', icon: 'assessment' },
                    { id: 'estudiantes', label: 'Directorio Alumnos', icon: 'group' },
                  ].map(opt => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setExpType(opt.id as any)}
                      className={`flex items-center gap-2 p-3 rounded-lg border text-left text-body-sm transition-all cursor-pointer ${
                        expType === opt.id
                          ? 'border-primary bg-primary/10 text-primary font-semibold shadow-xs'
                          : 'border-surface-container-highest bg-surface-container-low text-on-surface-variant hover:border-primary/40'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[20px]">{opt.icon}</span>
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {expType !== 'estudiantes' && (
                <div>
                  <label className="block text-label-sm font-semibold text-on-surface mb-1.5">Periodo</label>
                  <select
                    value={expPeriodo}
                    onChange={(e) => setExpPeriodo(e.target.value)}
                    className="w-full bg-surface-container-low border border-surface-container-highest rounded-DEFAULT px-3 py-2 text-body-sm text-on-surface focus:outline-none focus:border-primary cursor-pointer"
                  >
                    {BIMESTRES.map(b => <option key={b} value={b}>{b}</option>)}
                  </select>
                </div>
              )}

              {expType !== 'rendimiento' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-label-sm font-semibold text-on-surface mb-1.5">Grado</label>
                    <select
                      value={expGrado}
                      onChange={(e) => setExpGrado(e.target.value)}
                      className="w-full bg-surface-container-low border border-surface-container-highest rounded-DEFAULT px-3 py-2 text-body-sm text-on-surface focus:outline-none focus:border-primary cursor-pointer"
                    >
                      {GRADOS.map(g => <option key={g} value={g}>{g === 'Todos' ? 'Todos los Grados' : `${g} Grado`}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-label-sm font-semibold text-on-surface mb-1.5">Sección</label>
                    <select
                      value={expSeccion}
                      onChange={(e) => setExpSeccion(e.target.value)}
                      className="w-full bg-surface-container-low border border-surface-container-highest rounded-DEFAULT px-3 py-2 text-body-sm text-on-surface focus:outline-none focus:border-primary cursor-pointer"
                    >
                      {SECCIONES.map(s => <option key={s} value={s}>{s === 'Todas' ? 'Todas las Secciones' : `Sección "${s}"`}</option>)}
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-label-sm font-semibold text-on-surface mb-1.5">Formato de Salida</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setExpFormat('excel')}
                    className={`flex items-center justify-center gap-2 p-3 rounded-lg border text-body-sm transition-all cursor-pointer ${
                      expFormat === 'excel'
                        ? 'border-secondary bg-secondary-container/20 text-secondary font-bold shadow-xs'
                        : 'border-surface-container-highest bg-surface-container-low text-on-surface-variant hover:border-secondary/40'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[20px]">table_chart</span>
                    <span>Excel (.xlsx)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpFormat('pdf')}
                    className={`flex items-center justify-center gap-2 p-3 rounded-lg border text-body-sm transition-all cursor-pointer ${
                      expFormat === 'pdf'
                        ? 'border-error bg-error-container/20 text-error font-bold shadow-xs'
                        : 'border-surface-container-highest bg-surface-container-low text-on-surface-variant hover:border-error/40'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[20px]">picture_as_pdf</span>
                    <span>Imprimir / PDF</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-6 border-t border-surface-container-highest bg-surface-bright flex justify-end items-center gap-3">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="px-4 py-2.5 rounded-DEFAULT text-label-md text-on-surface-variant hover:bg-surface-container transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleFastExport}
                className="flex items-center gap-2 bg-primary text-on-primary px-5 py-2.5 rounded-DEFAULT text-label-md font-semibold hover:bg-surface-tint transition-all shadow-sm cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">
                  {expFormat === 'excel' ? 'file_download' : 'print'}
                </span>
                {expFormat === 'excel' ? 'Generar y Descargar Excel' : 'Generar e Imprimir / PDF'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* HIDDEN PRINTABLE CONTAINER FOR WINDOW.PRINT()            */}
      {/* ======================================================== */}
      {printableData && (
        <div id="printable-report-area" className="hidden">
          <div className="p-8 max-w-4xl mx-auto bg-white text-black font-sans">
            {/* Printable Institutional Header */}
            <div className="flex items-center justify-between border-b-2 border-gray-800 pb-4 mb-6">
              <div className="flex items-center gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={config.logo_url} alt="Logo" className="w-16 h-16 object-contain" />
                <div>
                  <h1 className="text-xl font-black uppercase tracking-wide text-gray-900">{config.nombre}</h1>
                  <p className="text-xs text-gray-600 font-semibold">{config.lema} — Código Modular / Siglas: {config.siglas}</p>
                  <p className="text-xs text-gray-500">Dirección Regional de Educación | Año Lectivo {new Date().getFullYear()}</p>
                </div>
              </div>
              <div className="text-right text-xs text-gray-500">
                <p className="font-bold text-gray-800 uppercase">DOCUMENTO OFICIAL</p>
                <p>Emisión: {new Date().toLocaleDateString('es-PE', { day: '2-digit', month: 'long', year: 'numeric' })}</p>
                <p>Hora: {new Date().toLocaleTimeString('es-PE')}</p>
              </div>
            </div>

            {/* Document Title */}
            <div className="text-center my-4">
              <h2 className="text-lg font-extrabold uppercase tracking-wider text-gray-900">{printableData.title}</h2>
              <p className="text-xs text-gray-600 mt-0.5">{printableData.subtitle}</p>
            </div>

            {/* KPIs Summary Cards in Print */}
            {printableData.kpis && printableData.kpis.length > 0 && (
              <div className="grid grid-cols-4 gap-3 my-4">
                {printableData.kpis.map((kpi, idx) => (
                  <div key={idx} className="border border-gray-300 p-2 rounded text-center bg-gray-50">
                    <span className="block text-[10px] text-gray-600 uppercase font-semibold">{kpi.label}</span>
                    <span className="block text-sm font-bold text-gray-900 mt-0.5">{kpi.value}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Table */}
            <table className="w-full text-left border-collapse border border-gray-400 text-xs my-4">
              <thead>
                <tr className="bg-gray-100">
                  {printableData.columns.map((c, idx) => (
                    <th key={idx} className="border border-gray-400 py-2 px-2.5 font-bold text-gray-800 uppercase text-[10px]">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {printableData.rows.map((row, rIdx) => (
                  <tr key={rIdx} className={rIdx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="border border-gray-300 py-1.5 px-2.5 text-gray-800">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Signatures Footer */}
            <div className="mt-16 pt-8 grid grid-cols-2 gap-12 text-center text-xs">
              <div>
                <div className="border-t border-gray-800 w-48 mx-auto mb-1"></div>
                <p className="font-bold text-gray-900">Dr. Administrador / Director</p>
                <p className="text-gray-600">Dirección General</p>
                <p className="text-[10px] text-gray-500">{config.nombre}</p>
              </div>
              <div>
                <div className="border-t border-gray-800 w-48 mx-auto mb-1"></div>
                <p className="font-bold text-gray-900">Coordinación Académica</p>
                <p className="text-gray-600">Jefatura Pedagógica</p>
                <p className="text-[10px] text-gray-500">{config.nombre}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
