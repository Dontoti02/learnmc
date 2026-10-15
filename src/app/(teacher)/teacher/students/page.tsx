"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import * as XLSX from 'xlsx';
import { getCourseAssignments } from '@/lib/courseAssignments';

interface Student {
  id: string; // DNI
  nombre: string;
  email: string;
  grado: string;
  seccion: string;
  estado: string;
  iniciales: string;
  color: string;
  contrasena?: string;
  promedio?: number | null;
  asistencia?: number;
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
  estado: string;
  notas: string | null;
}

export default function TeacherStudentsPage() {
  const [teacher, setTeacher] = useState<TeacherSession | null>(null);
  const [sections, setSections] = useState<MySection[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSectionFilter, setSelectedSectionFilter] = useState('');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  
  // KPI stats
  const [kpiStats, setKpiStats] = useState({
    totalStudents: 0,
    assignedSections: 0,
    averageGrade: 0,
    averageAttendance: 100
  });

  // Modal states
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [activeTab, setActiveTab] = useState<'profile' | 'grades' | 'attendance'>('profile');
  const [showViewPassword, setShowViewPassword] = useState(false);
  
  // Detailed modal sub-queries
  const [detailedGrades, setDetailedGrades] = useState<GradeRecord[]>([]);
  const [detailedAttendance, setDetailedAttendance] = useState<AttendanceRecord[]>([]);
  const [loadingModalDetails, setLoadingModalDetails] = useState(false);

  // Form states for Register/Edit
  const [formData, setFormData] = useState({
    id: '',
    nombre: '',
    email: '',
    grado: '',
    seccion: '',
    estado: 'Activo',
    contrasena: ''
  });
  const [formError, setFormError] = useState('');
  const [formSubmitting, setFormSubmitting] = useState(false);

  const loadTeacherData = async (docenteId: string, teacherCourses: string[]) => {
    try {
      setLoading(true);

      // 1. Fetch sections assigned to the teacher (both tutor sections and assigned courses)
      const { data: sectData } = await supabase
        .from('grados_secciones')
        .select('id, grado, seccion, turno, alumnos_count')
        .eq('docente_id', docenteId)
        .order('grado')
        .order('seccion');

      const { data: assignedCourses } = await getCourseAssignments(docenteId);

      const sectionMap = new Map<string, MySection>();
      (sectData || []).forEach(s => sectionMap.set(`${s.grado}-${s.seccion}`, s));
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

      if (mySections.length === 0) {
        setStudents([]);
        setKpiStats({
          totalStudents: 0,
          assignedSections: 0,
          averageGrade: 0,
          averageAttendance: 100
        });
        setLoading(false);
        return;
      }

      // 2. Fetch all students belonging to these sections
      const sectionFilters = mySections
        .map(s => `and(grado.eq.${s.grado},seccion.eq.${s.seccion})`)
        .join(',');

      const { data: studentsData, error: studentsError } = await supabase
        .from('estudiantes')
        .select('*')
        .or(sectionFilters)
        .order('nombre', { ascending: true });

      if (studentsError) throw studentsError;

      const baseStudents: Student[] = studentsData || [];

      if (baseStudents.length === 0) {
        setStudents([]);
        setKpiStats({
          totalStudents: 0,
          assignedSections: mySections.length,
          averageGrade: 0,
          averageAttendance: 100
        });
        setLoading(false);
        return;
      }

      const studentIds = baseStudents.map(s => s.id);

      // 3. Fetch grades for these students
      const { data: gradesData, error: gradesError } = await supabase
        .from('calificaciones')
        .select('estudiante_id, curso, promedio')
        .in('estudiante_id', studentIds);

      if (gradesError) throw gradesError;

      // 4. Fetch attendance records for these students
      const { data: attendanceData, error: attendanceError } = await supabase
        .from('asistencia')
        .select('estudiante_id, estado')
        .in('estudiante_id', studentIds);

      if (attendanceError) throw attendanceError;

      // 5. Calculate student metrics
      const enrichedStudents = baseStudents.map(student => {
        // Grades: Filter grades belonging to this student
        const studentGrades = gradesData?.filter(g => g.estudiante_id === student.id) || [];
        // Optional: Filter only grades corresponding to the teacher's courses,
        // or general average. We'll show the average of the teacher's courses first,
        // fallback to general if no grades for teacher's courses exist.
        const teacherGrades = studentGrades.filter(g => teacherCourses?.includes(g.curso));
        const activeGrades = teacherGrades.length > 0 ? teacherGrades : studentGrades;
        const validGrades = activeGrades.filter(g => g.promedio !== null && g.promedio !== undefined);
        const avgGrade = validGrades.length > 0
          ? Math.round((validGrades.reduce((sum, g) => sum + Number(g.promedio), 0) / validGrades.length) * 10) / 10
          : null;

        // Attendance
        const studentAtt = attendanceData?.filter(a => a.estudiante_id === student.id) || [];
        const totalDays = studentAtt.length;
        const attendedPoints = studentAtt.reduce((sum, r) => {
          if (r.estado === 'P') return sum + 1;
          if (r.estado === 'T') return sum + 0.5;
          return sum;
        }, 0);
        const attRate = totalDays > 0 ? Math.round((attendedPoints / totalDays) * 100) : 100;

        return {
          ...student,
          promedio: avgGrade,
          asistencia: attRate
        };
      });

      setStudents(enrichedStudents);

      // 6. Calculate global KPIs for the teacher
      const allGrades = gradesData
        ?.filter(g => teacherCourses?.includes(g.curso))
        .map(g => Number(g.promedio))
        .filter(v => !isNaN(v)) || [];
      const globalGradeAvg = allGrades.length > 0
        ? Math.round((allGrades.reduce((sum, v) => sum + v, 0) / allGrades.length) * 10) / 10
        : 0;

      const totalAttRecords = attendanceData?.length || 0;
      const attendedAttPoints = attendanceData?.reduce((sum, r) => {
        if (r.estado === 'P') return sum + 1;
        if (r.estado === 'T') return sum + 0.5;
        return sum;
      }, 0) || 0;
      const globalAttAvg = totalAttRecords > 0
        ? Math.round((attendedAttPoints / totalAttRecords) * 100)
        : 100;

      setKpiStats({
        totalStudents: enrichedStudents.length,
        assignedSections: mySections.length,
        averageGrade: globalGradeAvg,
        averageAttendance: globalAttAvg
      });

    } catch (err) {
      console.error('Error al cargar datos del docente:', err);
    } finally {
      setLoading(false);
    }
  };

  // Load teacher session
  useEffect(() => {
    try {
      const raw = localStorage.getItem('session_user');
      if (raw) {
        const parsed: TeacherSession = JSON.parse(raw);
        setTeacher(parsed);
        loadTeacherData(parsed.id, parsed.cursos);
      } else {
        setLoading(false);
      }
    } catch (err) {
      console.error('Error al cargar sesión del docente:', err);
      setLoading(false);
    }
  }, []);

  // Helper to extract a readable message from Supabase error objects
  const getSupabaseErrorMessage = (err: any): string => {
    if (!err) return 'Error desconocido.';
    const message = err.message || '';
    const details = err.details || '';
    const hint = err.hint || '';
    const code = err.code || '';
    if (message) {
      let full = message;
      if (details) full += ` — ${details}`;
      if (hint) full += ` (${hint})`;
      if (code) full += ` [${code}]`;
      return full;
    }
    try { return JSON.stringify(err); } catch { return String(err); }
  };

  // Filter students based on state
  const filteredStudents = students.filter((s) => {
    const matchesSearch =
      s.nombre.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.id.includes(searchQuery) ||
      s.email.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesSection = selectedSectionFilter === '' || `${s.grado}-${s.seccion}` === selectedSectionFilter;
    const matchesStatus = selectedStatusFilter === '' || s.estado === selectedStatusFilter;

    return matchesSearch && matchesSection && matchesStatus;
  });

  const isAllSelected = filteredStudents.length > 0 && filteredStudents.every(s => selectedIds.includes(s.id));
  const isSomeSelected = filteredStudents.length > 0 && filteredStudents.some(s => selectedIds.includes(s.id)) && !isAllSelected;

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedIds(filteredStudents.map(s => s.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectRow = (studentId: string) => {
    setSelectedIds(prev =>
      prev.includes(studentId)
        ? prev.filter(id => id !== studentId)
        : [...prev, studentId]
    );
  };

  const generateRandomPassword = () => {
    return Math.floor(100000 + Math.random() * 900000).toString();
  };

  const generateRandomDni = () => {
    return Math.floor(40000000 + Math.random() * 40000000).toString(); // 8-digit DNI style
  };

  // Generate email from name
  const handleNombreChange = (val: string, type: 'register' | 'edit') => {
    if (type === 'register') {
      setFormData(prev => {
        const cleanVal = val.trim().toLowerCase()
          .normalize("NFD").replace(/[\u0300-\u036f]/g, "") // remove accents
          .replace(/[^a-z0-9\s]/g, ""); // remove non-alphanumeric/spaces
        const parts = cleanVal.split(/\s+/).filter(Boolean);
        let emailVal = '';
        if (parts.length >= 2) {
          emailVal = `${parts[0]}.${parts[1]}@iemc.edu.pe`;
        } else if (parts.length === 1) {
          emailVal = `${parts[0]}@iemc.edu.pe`;
        }
        return { ...prev, nombre: val, email: emailVal };
      });
    } else {
      setFormData(prev => ({ ...prev, nombre: val }));
    }
  };

  // Open view modal and load details
  const handleOpenView = async (student: Student) => {
    setSelectedStudent(student);
    setActiveTab('profile');
    setShowViewPassword(false);
    setIsViewModalOpen(true);
    setLoadingModalDetails(true);

    try {
      // Fetch details: all grades and all attendance
      const { data: grades } = await supabase
        .from('calificaciones')
        .select('*')
        .eq('estudiante_id', student.id)
        .order('curso');

      const { data: attendance } = await supabase
        .from('asistencia')
        .select('*')
        .eq('estudiante_id', student.id)
        .order('fecha', { ascending: false });

      setDetailedGrades(grades || []);
      setDetailedAttendance(attendance || []);
    } catch (err) {
      console.error('Error cargando detalles del estudiante:', err);
    } finally {
      setLoadingModalDetails(false);
    }
  };

  // Open register modal
  const handleOpenRegister = () => {
    if (sections.length === 0) {
      alert('No puedes registrar estudiantes porque no tienes secciones asignadas.');
      return;
    }
    // Default to first section's grade & section
    const defaultSec = sections[0];
    setFormData({
      id: generateRandomDni(),
      nombre: '',
      email: '',
      grado: defaultSec.grado,
      seccion: defaultSec.seccion,
      estado: 'Activo',
      contrasena: generateRandomPassword()
    });
    setFormError('');
    setIsRegisterModalOpen(true);
  };

  // Handle register submit
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { id, nombre, email, grado, seccion, estado, contrasena } = formData;
    if (!id || !nombre || !email || !grado || !seccion) {
      setFormError('Por favor completa todos los campos obligatorios.');
      return;
    }

    setFormSubmitting(true);
    setFormError('');

    const initials = nombre.split(' ').filter(Boolean).map(n => n[0]).join('').slice(0, 2).toUpperCase();
    const colors = [
      'bg-primary-fixed text-primary',
      'bg-secondary-fixed text-secondary',
      'bg-tertiary-fixed text-tertiary',
      'bg-surface-container-high text-on-surface-variant'
    ];
    const hash = nombre.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const color = colors[hash % colors.length];

    try {
      const payload: Record<string, any> = {
        id,
        nombre,
        email,
        grado,
        seccion,
        estado,
        iniciales: initials,
        color,
        contrasena
      };

      const { error: insertErr } = await supabase
        .from('estudiantes')
        .insert([payload]);

      if (insertErr) {
        const errMsg = getSupabaseErrorMessage(insertErr);
        // Fallback retry without password if column doesn't exist
        if (insertErr.code === '42703' || (errMsg.toLowerCase().includes('contrasena') && errMsg.toLowerCase().includes('column'))) {
          const { contrasena: _removed, ...payloadWithoutPwd } = payload;
          const { error: retryErr } = await supabase
            .from('estudiantes')
            .insert([payloadWithoutPwd]);
          if (retryErr) throw retryErr;
          
          await loadTeacherData(teacher!.id, teacher!.cursos);
          setIsRegisterModalOpen(false);
          alert('Estudiante registrado con éxito (sin contraseña).');
          return;
        }
        throw insertErr;
      }

      await loadTeacherData(teacher!.id, teacher!.cursos);
      setIsRegisterModalOpen(false);
    } catch (err: any) {
      const errMsg = getSupabaseErrorMessage(err);
      console.error('Error insertando estudiante:', err);
      setFormError(errMsg || 'Error al guardar el estudiante.');
    } finally {
      setFormSubmitting(false);
    }
  };

  // Open edit modal
  const handleOpenEdit = (student: Student) => {
    setSelectedStudent(student);
    setFormData({
      id: student.id,
      nombre: student.nombre,
      email: student.email,
      grado: student.grado,
      seccion: student.seccion,
      estado: student.estado,
      contrasena: student.contrasena || '123456'
    });
    setFormError('');
    setIsEditModalOpen(true);
  };

  // Handle edit submit
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent) return;
    const { nombre, email, grado, seccion, estado, contrasena } = formData;
    if (!nombre || !email || !grado || !seccion) {
      setFormError('Por favor completa todos los campos obligatorios.');
      return;
    }

    setFormSubmitting(true);
    setFormError('');

    try {
      const updatePayload: Record<string, any> = {
        nombre,
        email,
        grado,
        seccion,
        estado,
        contrasena
      };

      const { error: updateErr } = await supabase
        .from('estudiantes')
        .update(updatePayload)
        .eq('id', selectedStudent.id);

      if (updateErr) {
        const errMsg = getSupabaseErrorMessage(updateErr);
        if (updateErr.code === '42703' || (errMsg.toLowerCase().includes('contrasena') && errMsg.toLowerCase().includes('column'))) {
          const { contrasena: _removed, ...payloadWithoutPwd } = updatePayload;
          const { error: retryErr } = await supabase
            .from('estudiantes')
            .update(payloadWithoutPwd)
            .eq('id', selectedStudent.id);
          if (retryErr) throw retryErr;
          
          await loadTeacherData(teacher!.id, teacher!.cursos);
          setIsEditModalOpen(false);
          return;
        }
        throw updateErr;
      }

      await loadTeacherData(teacher!.id, teacher!.cursos);
      setIsEditModalOpen(false);
    } catch (err: any) {
      const errMsg = getSupabaseErrorMessage(err);
      console.error('Error actualizando estudiante:', err);
      setFormError(errMsg || 'Error al guardar los cambios.');
    } finally {
      setFormSubmitting(false);
    }
  };

  // Handle delete student
  const handleDelete = async (studentId: string, studentName: string) => {
    if (!confirm(`¿Estás seguro de que deseas eliminar al estudiante "${studentName}"? Esta acción no se puede deshacer.`)) return;
    
    try {
      setLoading(true);
      const { error } = await supabase
        .from('estudiantes')
        .delete()
        .eq('id', studentId);

      if (error) throw error;

      await loadTeacherData(teacher!.id, teacher!.cursos);
      setSelectedIds(prev => prev.filter(id => id !== studentId));
      alert('Estudiante eliminado con éxito.');
    } catch (err) {
      console.error('Error eliminando estudiante:', err);
      alert('Error al eliminar el estudiante de la base de datos.');
      setLoading(false);
    }
  };

  // Handle bulk delete
  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    const confirmMsg = selectedIds.length === 1
      ? '¿Estás seguro de que deseas eliminar al estudiante seleccionado?'
      : `¿Estás seguro de que deseas eliminar a los ${selectedIds.length} estudiantes seleccionados?`;
    if (!confirm(confirmMsg)) return;

    setLoading(true);
    try {
      const { error } = await supabase
        .from('estudiantes')
        .delete()
        .in('id', selectedIds);

      if (error) throw error;

      await loadTeacherData(teacher!.id, teacher!.cursos);
      setSelectedIds([]);
      alert('Estudiantes eliminados con éxito.');
    } catch (err: any) {
      console.error('Error al realizar borrado masivo:', err);
      alert(`Ocurrió un error al eliminar los estudiantes: ${err.message || err}`);
      setLoading(false);
    }
  };

  // Export to Excel
  const handleExcelExport = () => {
    if (filteredStudents.length === 0) {
      alert('No hay estudiantes en la lista para exportar.');
      return;
    }

    const dataToExport = filteredStudents.map((s, index) => ({
      'N°': index + 1,
      'DNI/ID': s.id,
      'Nombre Completo': s.nombre,
      'Correo': s.email,
      'Grado': s.grado,
      'Sección': s.seccion,
      'Promedio': s.promedio !== null && s.promedio !== undefined ? s.promedio : 'N/D',
      'Asistencia (%)': s.asistencia !== undefined ? `${s.asistencia}%` : 'N/D',
      'Estado': s.estado
    }));

    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Mis Estudiantes');

    // Adjust column widths
    const max_len = dataToExport.reduce((acc, row) => {
      Object.keys(row).forEach((key, i) => {
        const val = row[key as keyof typeof row]?.toString() || '';
        acc[i] = Math.max(acc[i] || 0, val.length, key.length);
      });
      return acc;
    }, [] as number[]);
    worksheet['!cols'] = max_len.map(w => ({ wch: w + 3 }));

    // Generate Excel and trigger download
    XLSX.writeFile(workbook, `Mis_Estudiantes_${teacher?.nombre.replace(/\s+/g, '_') || 'Docente'}.xlsx`);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-primary" />
        <span className="ml-3 text-body-md text-on-surface-variant">Cargando directorio de estudiantes...</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-section-gap max-w-max-content-width w-full mx-auto relative">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-headline-xl font-headline-xl text-on-surface">Mis Estudiantes</h2>
          <p className="text-body-md font-body-md text-on-surface-variant mt-1">
            Visualiza y gestiona a los estudiantes inscritos en tus secciones.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={handleExcelExport}
            className="flex items-center gap-2 px-4 py-2 border border-outline-variant rounded-lg text-on-surface hover:bg-surface-container-low transition-colors text-label-md font-label-md cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">download</span>
            <span>Exportar Excel</span>
          </button>
          <button 
            onClick={handleOpenRegister}
            className="flex items-center gap-2 px-4 py-2 bg-secondary text-on-secondary rounded-lg hover:opacity-90 transition-opacity text-label-md font-label-md shadow-sm"
          >
            <span className="material-symbols-outlined text-[18px]">person_add</span>
            <span>Registrar Estudiante</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter">
        {[
          {
            label: 'Total Estudiantes',
            value: kpiStats.totalStudents.toString(),
            icon: 'group',
            color: 'text-primary',
            desc: 'Alumnos a tu cargo'
          },
          {
            label: 'Secciones Asignadas',
            value: kpiStats.assignedSections.toString(),
            icon: 'grid_view',
            color: 'text-secondary',
            desc: 'Grados y secciones'
          },
          {
            label: 'Rendimiento Promedio',
            value: kpiStats.averageGrade > 0 ? kpiStats.averageGrade.toFixed(1) : 'N/D',
            icon: 'star',
            color: 'text-tertiary',
            desc: 'Promedio en tus cursos'
          },
          {
            label: 'Asistencia Promedio',
            value: `${kpiStats.averageAttendance}%`,
            icon: 'how_to_reg',
            color: 'text-success',
            desc: 'Nivel de asistencia'
          }
        ].map(k => (
          <div key={k.label} className="bg-surface-container-lowest rounded-lg p-4 border border-surface-container-highest elevation-1 hover:shadow-md transition-shadow relative overflow-hidden group">
            <div className="flex justify-between items-start mb-2">
              <span className="text-label-sm font-label-sm text-on-surface-variant uppercase tracking-wider">{k.label}</span>
              <span className={`material-symbols-outlined ${k.color}`} style={{ fontVariationSettings: "'FILL' 1" }}>{k.icon}</span>
            </div>
            <span className="text-headline-xl font-headline-xl text-on-surface">{k.value}</span>
            <p className="text-label-sm text-on-surface-variant mt-1">{k.desc}</p>
          </div>
        ))}
      </div>

      {/* Table Card */}
      <div className="bg-surface rounded-xl shadow-sm border border-surface-container-highest flex flex-col overflow-hidden">
        {/* Bulk action banner or normal filters */}
        {selectedIds.length > 0 ? (
          <div className="p-4 border-b border-surface-container-highest flex flex-col sm:flex-row items-center justify-between bg-error-container text-on-error-container gap-4 transition-all duration-200 animate-in fade-in slide-in-from-top-1">
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-error text-2xl">check_box</span>
              <span className="text-body-sm font-semibold">
                {selectedIds.length} {selectedIds.length === 1 ? 'estudiante seleccionado' : 'estudiantes seleccionados'}
              </span>
            </div>
            <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
              <button
                onClick={() => setSelectedIds([])}
                className="px-4 py-2 border border-outline rounded-lg text-label-sm font-label-sm transition-colors text-on-surface hover:bg-surface-container"
              >
                Cancelar Selección
              </button>
              <button
                onClick={handleBulkDelete}
                className="flex items-center gap-1.5 px-4 py-2 bg-error text-on-primary hover:bg-surface-tint rounded-lg text-label-sm font-label-sm transition-all shadow-sm active:scale-95 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">delete_sweep</span>
                <span>Eliminar Seleccionados</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="p-4 border-b border-surface-container-highest flex flex-col md:flex-row gap-4 bg-surface-bright">
            <div className="relative flex-1 min-w-[280px]">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">search</span>
              <input
                className="w-full pl-10 pr-4 py-2 bg-surface border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all placeholder:text-surface-dim text-on-surface"
                placeholder="Buscar por nombre, DNI o correo..."
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="flex gap-4">
              <div className="relative">
                <select
                  className="appearance-none w-full md:w-[200px] px-4 py-2 pr-8 bg-surface border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface cursor-pointer"
                  value={selectedSectionFilter}
                  onChange={(e) => setSelectedSectionFilter(e.target.value)}
                >
                  <option value="">Todas mis Secciones</option>
                  {sections.map(s => (
                    <option key={`${s.grado}-${s.seccion}`} value={`${s.grado}-${s.seccion}`}>
                      {s.grado} Grado - Secc. {s.seccion}
                    </option>
                  ))}
                </select>
                <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[20px]">arrow_drop_down</span>
              </div>
              <div className="relative">
                <select
                  className="appearance-none w-full md:w-[150px] px-4 py-2 pr-8 bg-surface border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface cursor-pointer"
                  value={selectedStatusFilter}
                  onChange={(e) => setSelectedStatusFilter(e.target.value)}
                >
                  <option value="">Todos los Estados</option>
                  <option value="Activo">Activos</option>
                  <option value="Inactivo">Inactivos</option>
                  <option value="Graduado">Graduados</option>
                </select>
                <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[20px]">arrow_drop_down</span>
              </div>
            </div>
          </div>
        )}

        {/* Table */}
        <div className="overflow-x-auto">
          {filteredStudents.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-center">
              <span className="material-symbols-outlined text-surface-dim text-6xl mb-3">person_search</span>
              <h3 className="text-headline-md font-headline-md text-on-surface">No se encontraron estudiantes</h3>
              <p className="text-body-md text-on-surface-variant mt-1">Ajusta los filtros o escribe otro término de búsqueda.</p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse min-w-[900px]">
              <thead>
                <tr className="bg-surface-container-lowest border-b border-surface-container-highest">
                  <th className="px-4 py-4 w-12 text-center">
                    <input
                      type="checkbox"
                      className="rounded-[4px] border-surface-container-highest text-primary focus:ring-primary/20 focus:ring-offset-0 bg-surface-bright w-4 h-4 cursor-pointer"
                      checked={isAllSelected}
                      ref={(input) => {
                        if (input) {
                          input.indeterminate = isSomeSelected;
                        }
                      }}
                      onChange={handleSelectAll}
                    />
                  </th>
                  <th className="px-6 py-4 text-label-md font-label-md text-on-surface-variant">Estudiante</th>
                  <th className="px-6 py-4 text-label-md font-label-md text-on-surface-variant">DNI / ID</th>
                  <th className="px-6 py-4 text-label-md font-label-md text-on-surface-variant">Grado y Sección</th>
                  <th className="px-6 py-4 text-label-md font-label-md text-on-surface-variant">Rendimiento (Prom.)</th>
                  <th className="px-6 py-4 text-label-md font-label-md text-on-surface-variant">Asistencia %</th>
                  <th className="px-6 py-4 text-label-md font-label-md text-on-surface-variant">Estado</th>
                  <th className="px-6 py-4 text-label-md font-label-md text-on-surface-variant text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="text-body-sm font-body-sm text-on-surface divide-y divide-surface-container-highest">
                {filteredStudents.map((s) => (
                  <tr key={s.id} className={`hover:bg-surface-container-low transition-colors group ${selectedIds.includes(s.id) ? 'bg-primary/5' : ''}`}>
                    <td className="px-4 py-3 text-center">
                      <input
                        type="checkbox"
                        className="rounded-[4px] border-surface-container-highest text-primary focus:ring-primary/20 focus:ring-offset-0 bg-surface-bright w-4 h-4 cursor-pointer"
                        checked={selectedIds.includes(s.id)}
                        onChange={() => handleSelectRow(s.id)}
                      />
                    </td>
                    <td className="px-6 py-3">
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-full ${s.color || 'bg-surface-container-high text-on-surface-variant'} flex items-center justify-center font-medium text-label-md border border-surface-container-highest flex-shrink-0`}>
                          {s.iniciales || s.nombre.slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-medium text-on-surface leading-tight">{s.nombre}</p>
                          <p className="text-[12px] text-on-surface-variant">{s.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-3 text-on-surface-variant font-mono">{s.id}</td>
                    <td className="px-6 py-3">
                      <div className="flex flex-col">
                        <span className="font-medium">{s.grado} Grado</span>
                        <span className="text-on-surface-variant text-[11px]">Sección {s.seccion}</span>
                      </div>
                    </td>
                    <td className="px-6 py-3">
                      {s.promedio !== null && s.promedio !== undefined ? (
                        <div className="flex items-center gap-1.5">
                          <span className={`font-semibold text-body-md ${s.promedio >= 13 ? 'text-primary' : s.promedio >= 11 ? 'text-tertiary' : 'text-error'}`}>
                            {s.promedio.toFixed(1)}
                          </span>
                          <span className="text-label-sm text-on-surface-variant">/ 20</span>
                        </div>
                      ) : (
                        <span className="text-on-surface-variant italic text-label-sm">Sin notas</span>
                      )}
                    </td>
                    <td className="px-6 py-3">
                      {s.asistencia !== undefined ? (
                        <div className="flex items-center gap-2">
                          <div className="w-12 bg-surface-container-high h-1.5 rounded-full overflow-hidden">
                            <div 
                              className={`h-full rounded-full ${s.asistencia >= 90 ? 'bg-success' : s.asistencia >= 75 ? 'bg-tertiary' : 'bg-error'}`} 
                              style={{ width: `${s.asistencia}%` }} 
                            />
                          </div>
                          <span className={`font-medium ${s.asistencia >= 90 ? 'text-success' : s.asistencia >= 75 ? 'text-tertiary' : 'text-error'}`}>
                            {s.asistencia}%
                          </span>
                        </div>
                      ) : (
                        <span className="text-on-surface-variant italic text-label-sm">Sin datos</span>
                      )}
                    </td>
                    <td className="px-6 py-3">
                      {s.estado === 'Activo' ? (
                        <span className="inline-flex items-center px-2 py-1 rounded-full bg-secondary-container/20 text-on-secondary-container text-label-sm font-label-sm">
                          <span className="w-1.5 h-1.5 rounded-full bg-secondary mr-1.5" />Activo
                        </span>
                      ) : s.estado === 'Graduado' ? (
                        <span className="inline-flex items-center px-2 py-1 rounded-full bg-tertiary-fixed text-on-tertiary-fixed-variant text-label-sm font-label-sm">
                          <span className="w-1.5 h-1.5 rounded-full bg-tertiary mr-1.5" />Graduado
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-1 rounded-full bg-surface-variant text-on-surface-variant text-label-sm font-label-sm">
                          <span className="w-1.5 h-1.5 rounded-full bg-outline mr-1.5" />Inactivo
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-3 text-right">
                      <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button 
                          onClick={() => handleOpenView(s)}
                          className="p-1.5 text-on-surface-variant hover:text-tertiary hover:bg-surface-container rounded-md transition-colors" 
                          title="Ver Ficha Académica"
                        >
                          <span className="material-symbols-outlined text-[18px]">visibility</span>
                        </button>
                        <button 
                          onClick={() => handleOpenEdit(s)}
                          className="p-1.5 text-on-surface-variant hover:text-primary hover:bg-surface-container rounded-md transition-colors" 
                          title="Editar Ficha"
                        >
                          <span className="material-symbols-outlined text-[18px]">edit</span>
                        </button>
                        <button 
                          onClick={() => handleDelete(s.id, s.nombre)}
                          className="p-1.5 text-on-surface-variant hover:text-error hover:bg-error-container rounded-md transition-colors" 
                          title="Eliminar Estudiante"
                        >
                          <span className="material-symbols-outlined text-[18px]">delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer info */}
        <div className="p-4 border-t border-surface-container-highest bg-surface-bright flex items-center justify-between">
          <span className="text-body-sm text-on-surface-variant">
            Mostrando {filteredStudents.length} estudiantes de un total de {students.length}
          </span>
        </div>
      </div>

      {/* View Details Modal */}
      {isViewModalOpen && selectedStudent && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="p-6 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center">
              <div>
                <h3 className="text-headline-md font-headline-md text-on-surface">Ficha del Estudiante</h3>
                <p className="text-label-sm text-on-surface-variant">{selectedStudent.nombre}</p>
              </div>
              <button 
                onClick={() => setIsViewModalOpen(false)}
                className="text-on-surface-variant hover:text-on-surface p-1 rounded-full hover:bg-surface-container transition-colors"
              >
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>

            {/* Modal Tabs */}
            <div className="flex border-b border-surface-container-highest bg-surface-bright px-6">
              {[
                { id: 'profile', label: 'Perfil', icon: 'person' },
                { id: 'grades', label: 'Calificaciones', icon: 'grade' },
                { id: 'attendance', label: 'Asistencia', icon: 'calendar_today' }
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`flex items-center gap-1.5 py-3 px-4 text-label-md font-medium border-b-2 transition-all ${activeTab === tab.id ? 'border-primary text-primary' : 'border-transparent text-on-surface-variant hover:text-on-surface'}`}
                >
                  <span className="material-symbols-outlined text-[18px]">{tab.icon}</span>
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Modal Body */}
            <div className="p-6 max-h-[60vh] overflow-y-auto bg-surface-container-lowest">
              {loadingModalDetails ? (
                <div className="flex items-center justify-center py-12">
                  <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary"></div>
                  <span className="ml-3 text-body-sm text-on-surface-variant">Cargando detalles...</span>
                </div>
              ) : (
                <>
                  {/* TAB 1: PROFILE */}
                  {activeTab === 'profile' && (
                    <div className="flex flex-col items-center gap-4 animate-in fade-in duration-200">
                      <div className={`w-20 h-20 rounded-full ${selectedStudent.color || 'bg-surface-container-high text-on-surface-variant'} flex items-center justify-center font-bold text-headline-lg border-2 border-surface-container-highest shadow-inner`}>
                        {selectedStudent.iniciales}
                      </div>
                      <h4 className="text-headline-md font-semibold text-on-surface text-center leading-tight">{selectedStudent.nombre}</h4>
                      <p className="text-label-sm font-medium text-primary bg-primary/10 px-3 py-1 rounded-full">DNI: {selectedStudent.id}</p>
                      
                      <div className="w-full border-t border-surface-container-highest pt-4 space-y-3 text-body-sm">
                        <div className="flex justify-between py-1.5 border-b border-surface-container-high">
                          <span className="text-on-surface-variant font-medium">Grado y Sección</span>
                          <span className="text-on-surface font-semibold">{selectedStudent.grado} Grado - "{selectedStudent.seccion}"</span>
                        </div>
                        <div className="flex justify-between py-1.5 border-b border-surface-container-high">
                          <span className="text-on-surface-variant font-medium">Correo Institucional</span>
                          <span className="text-on-surface">{selectedStudent.email}</span>
                        </div>
                        <div className="flex justify-between py-1.5 border-b border-surface-container-high">
                          <span className="text-on-surface-variant font-medium">Estado en Sistema</span>
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-label-sm font-label-sm ${selectedStudent.estado === 'Activo' ? 'bg-secondary-container/20 text-on-secondary-container' : selectedStudent.estado === 'Graduado' ? 'bg-tertiary-fixed text-on-tertiary-fixed-variant' : 'bg-surface-variant text-on-surface-variant'}`}>
                            {selectedStudent.estado}
                          </span>
                        </div>
                        <div className="flex justify-between items-center py-1.5">
                          <span className="text-on-surface-variant font-medium flex items-center gap-1.5">
                            <span className="material-symbols-outlined text-[16px] text-on-surface-variant">lock</span>
                            Contraseña de Acceso
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="text-on-surface font-mono font-bold tracking-widest">
                              {showViewPassword
                                ? (selectedStudent.contrasena || 'Sin contraseña')
                                : '•'.repeat((selectedStudent.contrasena || '------').length)}
                            </span>
                            <button
                              type="button"
                              onClick={() => setShowViewPassword(v => !v)}
                              className="p-1 text-on-surface-variant hover:text-primary hover:bg-surface-container rounded-md transition-colors"
                              title={showViewPassword ? 'Ocultar' : 'Ver'}
                            >
                              <span className="material-symbols-outlined text-[18px]">
                                {showViewPassword ? 'visibility_off' : 'visibility'}
                              </span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB 2: GRADES */}
                  {activeTab === 'grades' && (
                    <div className="space-y-4 animate-in fade-in duration-200">
                      <h4 className="text-label-md font-semibold text-on-surface uppercase tracking-wider mb-2">Resumen de Calificaciones</h4>
                      {detailedGrades.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-8 text-center bg-surface-container rounded-xl">
                          <span className="material-symbols-outlined text-surface-dim text-4xl mb-2">assignment_late</span>
                          <p className="text-body-sm text-on-surface-variant">El estudiante no cuenta con calificaciones registradas en este período.</p>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {detailedGrades.map((g) => {
                            const isTeacherCourse = teacher?.cursos?.includes(g.curso);
                            return (
                              <div key={g.id} className={`p-4 rounded-xl border flex flex-col gap-2 ${isTeacherCourse ? 'bg-primary/5 border-primary/20' : 'bg-surface-container-low border-surface-container-high'}`}>
                                <div className="flex justify-between items-start">
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <h5 className="font-semibold text-body-sm text-on-surface">{g.curso}</h5>
                                      {isTeacherCourse && (
                                        <span className="bg-primary/10 text-primary text-[10px] px-1.5 py-0.5 rounded font-semibold">Tú Curso</span>
                                      )}
                                    </div>
                                    <p className="text-label-sm text-on-surface-variant">{g.periodo}</p>
                                  </div>
                                  <div className="text-right">
                                    <span className={`text-headline-sm font-bold ${g.promedio && g.promedio >= 13 ? 'text-primary' : g.promedio && g.promedio >= 11 ? 'text-tertiary' : 'text-error'}`}>
                                      {g.promedio !== null && g.promedio !== undefined ? g.promedio.toFixed(1) : 'N/D'}
                                    </span>
                                    <p className="text-[10px] text-on-surface-variant">Promedio</p>
                                  </div>
                                </div>
                                <div className="grid grid-cols-3 gap-2 mt-2 pt-2 border-t border-surface-container-highest text-center text-label-sm">
                                  <div>
                                    <p className="text-on-surface-variant">Nota 1</p>
                                    <p className="font-bold text-on-surface">{g.nota_1 !== null ? g.nota_1 : '-'}</p>
                                  </div>
                                  <div>
                                    <p className="text-on-surface-variant">Nota 2</p>
                                    <p className="font-bold text-on-surface">{g.nota_2 !== null ? g.nota_2 : '-'}</p>
                                  </div>
                                  <div>
                                    <p className="text-on-surface-variant">Nota 3</p>
                                    <p className="font-bold text-on-surface">{g.nota_3 !== null ? g.nota_3 : '-'}</p>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 3: ATTENDANCE */}
                  {activeTab === 'attendance' && (
                    <div className="space-y-4 animate-in fade-in duration-200">
                      {/* Attendance Summary KPIs */}
                      <div className="grid grid-cols-3 gap-2 text-center mb-4">
                        {[
                          { 
                            label: 'Asistencias', 
                            val: detailedAttendance.filter(a => a.estado === 'P').length, 
                            color: 'text-success bg-success/10' 
                          },
                          { 
                            label: 'Tardanzas', 
                            val: detailedAttendance.filter(a => a.estado === 'T').length, 
                            color: 'text-tertiary bg-tertiary/10' 
                          },
                          { 
                            label: 'Inasistencias', 
                            val: detailedAttendance.filter(a => a.estado === 'F').length, 
                            color: 'text-error bg-error/10' 
                          }
                        ].map(stat => (
                          <div key={stat.label} className={`p-2 rounded-lg ${stat.color}`}>
                            <p className="text-headline-sm font-bold leading-tight">{stat.val}</p>
                            <p className="text-[10px] font-medium uppercase tracking-wider">{stat.label}</p>
                          </div>
                        ))}
                      </div>

                      <h4 className="text-label-md font-semibold text-on-surface uppercase tracking-wider mb-2">Historial Reciente de Asistencia</h4>
                      {detailedAttendance.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-8 text-center bg-surface-container rounded-xl">
                          <span className="material-symbols-outlined text-surface-dim text-4xl mb-2">calendar_today</span>
                          <p className="text-body-sm text-on-surface-variant">No se registran asistencias para este alumno.</p>
                        </div>
                      ) : (
                        <div className="divide-y divide-surface-container-high max-h-[300px] overflow-y-auto pr-1">
                          {detailedAttendance.map((a) => (
                            <div key={a.id} className="flex justify-between items-center py-2.5">
                              <div>
                                <p className="text-body-sm font-medium text-on-surface">
                                  {new Date(a.fecha + 'T12:00:00').toLocaleDateString('es-PE', {
                                    day: 'numeric', month: 'long', year: 'numeric'
                                  })}
                                </p>
                                {a.notas && <p className="text-label-sm text-on-surface-variant italic mt-0.5">Nota: {a.notas}</p>}
                              </div>
                              <div>
                                {a.estado === 'P' ? (
                                  <span className="px-2 py-0.5 rounded-full bg-success/20 text-success text-[11px] font-bold">PRESENTE</span>
                                ) : a.estado === 'T' ? (
                                  <span className="px-2 py-0.5 rounded-full bg-tertiary/20 text-tertiary text-[11px] font-bold">TARDANZA</span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-full bg-error/20 text-error text-[11px] font-bold">FALTA</span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-6 border-t border-surface-container-highest bg-surface-bright flex justify-end">
              <button
                onClick={() => setIsViewModalOpen(false)}
                className="px-5 py-2 bg-primary text-on-primary rounded-lg hover:bg-surface-tint transition-colors text-label-md font-label-md shadow-sm"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Register / Add Student Modal */}
      {isRegisterModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-md overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center">
              <h3 className="text-headline-md font-headline-md text-on-surface">Registrar Estudiante</h3>
              <button 
                onClick={() => setIsRegisterModalOpen(false)}
                className="text-on-surface-variant hover:text-on-surface p-1 rounded-full hover:bg-surface-container transition-colors"
              >
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>
            <form onSubmit={handleRegisterSubmit} className="p-6 flex flex-col gap-4">
              {formError && (
                <div className="p-3 bg-error-container text-on-error-container rounded-lg text-body-sm flex items-start gap-2">
                  <span className="material-symbols-outlined text-[18px]">error</span>
                  <span>{formError}</span>
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <label className="text-label-sm font-label-sm text-on-surface-variant">DNI / Documento Identidad *</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    className="flex-1 px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright font-mono"
                    placeholder="Ej: 74839201"
                    maxLength={10}
                    value={formData.id}
                    onChange={(e) => setFormData(prev => ({ ...prev, id: e.target.value.replace(/[^0-9]/g, '') }))}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, id: generateRandomDni() }))}
                    className="px-3 py-2 bg-surface-container hover:bg-surface-container-high border border-surface-container-highest rounded-lg text-body-sm text-primary transition-all flex items-center justify-center"
                    title="Generar ID aleatorio"
                  >
                    <span className="material-symbols-outlined text-[18px]">autorenew</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-label-sm font-label-sm text-on-surface-variant">Nombre Completo *</label>
                <input
                  type="text"
                  className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright"
                  placeholder="Ej: Valeria Torres Mendez"
                  value={formData.nombre}
                  onChange={(e) => handleNombreChange(e.target.value, 'register')}
                  required
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-label-sm font-label-sm text-on-surface-variant">Correo Institucional (Auto-generado) *</label>
                <input
                  type="email"
                  className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright"
                  placeholder="Ej: v.torres@iemc.edu.pe"
                  value={formData.email}
                  onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                  required
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-label-sm font-label-sm text-on-surface-variant">Contraseña de Acceso (Numérica) *</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    className="flex-1 px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright font-mono font-bold"
                    value={formData.contrasena}
                    onChange={(e) => setFormData(prev => ({ ...prev, contrasena: e.target.value.replace(/[^0-9]/g, '') }))}
                    placeholder="Solo números"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, contrasena: generateRandomPassword() }))}
                    className="px-3 py-2 bg-surface-container hover:bg-surface-container-high border border-surface-container-highest rounded-lg text-body-sm text-primary transition-all flex items-center justify-center"
                    title="Generar contraseña"
                  >
                    <span className="material-symbols-outlined text-[18px]">refresh</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-label-sm font-label-sm text-on-surface-variant">Grado y Sección *</label>
                  <div className="relative">
                    <select
                      className="appearance-none w-full px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer"
                      value={`${formData.grado}-${formData.seccion}`}
                      onChange={(e) => {
                        const [g, s] = e.target.value.split('-');
                        setFormData(prev => ({ ...prev, grado: g, seccion: s }));
                      }}
                    >
                      {sections.map(s => (
                        <option key={`${s.grado}-${s.seccion}`} value={`${s.grado}-${s.seccion}`}>
                          {s.grado} Grado - "{s.seccion}"
                        </option>
                      ))}
                    </select>
                    <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">arrow_drop_down</span>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-label-sm font-label-sm text-on-surface-variant">Estado *</label>
                  <div className="relative">
                    <select
                      className="appearance-none w-full px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer"
                      value={formData.estado}
                      onChange={(e) => setFormData(prev => ({ ...prev, estado: e.target.value }))}
                    >
                      <option value="Activo">Activo</option>
                      <option value="Inactivo">Inactivo</option>
                      <option value="Graduado">Graduado</option>
                    </select>
                    <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">arrow_drop_down</span>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 mt-4">
                <button
                  type="button"
                  onClick={() => setIsRegisterModalOpen(false)}
                  className="px-4 py-2 border border-outline-variant rounded-lg text-label-md font-label-md text-on-surface hover:bg-surface-container-low transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={formSubmitting}
                  className="px-4 py-2 bg-primary text-on-primary rounded-lg hover:bg-surface-tint transition-colors text-label-md font-label-md disabled:opacity-50 flex items-center gap-1.5"
                >
                  {formSubmitting && <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-on-primary"></div>}
                  {formSubmitting ? 'Registrando...' : 'Registrar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Student Modal */}
      {isEditModalOpen && selectedStudent && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-md overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center">
              <h3 className="text-headline-md font-headline-md text-on-surface">Editar Estudiante</h3>
              <button 
                onClick={() => setIsEditModalOpen(false)}
                className="text-on-surface-variant hover:text-on-surface p-1 rounded-full hover:bg-surface-container transition-colors"
              >
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>
            <form onSubmit={handleEditSubmit} className="p-6 flex flex-col gap-4">
              {formError && (
                <div className="p-3 bg-error-container text-on-error-container rounded-lg text-body-sm flex items-start gap-2">
                  <span className="material-symbols-outlined text-[18px]">error</span>
                  <span>{formError}</span>
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <label className="text-label-sm font-label-sm text-on-surface-variant">DNI / Documento Identidad (No editable)</label>
                <input
                  type="text"
                  disabled
                  className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm text-on-surface-variant bg-surface-container cursor-not-allowed font-mono"
                  value={formData.id}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-label-sm font-label-sm text-on-surface-variant">Nombre Completo *</label>
                <input
                  type="text"
                  className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright"
                  value={formData.nombre}
                  onChange={(e) => handleNombreChange(e.target.value, 'edit')}
                  required
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-label-sm font-label-sm text-on-surface-variant">Correo Institucional *</label>
                <input
                  type="email"
                  className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright"
                  value={formData.email}
                  onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                  required
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-label-sm font-label-sm text-on-surface-variant">Contraseña de Acceso (Numérica) *</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    className="flex-1 px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright font-mono font-bold"
                    value={formData.contrasena}
                    onChange={(e) => setFormData(prev => ({ ...prev, contrasena: e.target.value.replace(/[^0-9]/g, '') }))}
                    placeholder="Solo números"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, contrasena: generateRandomPassword() }))}
                    className="px-3 py-2 bg-surface-container hover:bg-surface-container-high border border-surface-container-highest rounded-lg text-body-sm text-primary transition-all flex items-center justify-center"
                    title="Generar contraseña"
                  >
                    <span className="material-symbols-outlined text-[18px]">refresh</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-label-sm font-label-sm text-on-surface-variant">Grado y Sección *</label>
                  <div className="relative">
                    <select
                      className="appearance-none w-full px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer"
                      value={`${formData.grado}-${formData.seccion}`}
                      onChange={(e) => {
                        const [g, s] = e.target.value.split('-');
                        setFormData(prev => ({ ...prev, grado: g, seccion: s }));
                      }}
                    >
                      {sections.map(s => (
                        <option key={`${s.grado}-${s.seccion}`} value={`${s.grado}-${s.seccion}`}>
                          {s.grado} Grado - "{s.seccion}"
                        </option>
                      ))}
                    </select>
                    <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">arrow_drop_down</span>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-label-sm font-label-sm text-on-surface-variant">Estado *</label>
                  <div className="relative">
                    <select
                      className="appearance-none w-full px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer"
                      value={formData.estado}
                      onChange={(e) => setFormData(prev => ({ ...prev, estado: e.target.value }))}
                    >
                      <option value="Activo">Activo</option>
                      <option value="Inactivo">Inactivo</option>
                      <option value="Graduado">Graduado</option>
                    </select>
                    <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">arrow_drop_down</span>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 mt-4">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-4 py-2 border border-outline-variant rounded-lg text-label-md font-label-md text-on-surface hover:bg-surface-container-low transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={formSubmitting}
                  className="px-4 py-2 bg-primary text-on-primary rounded-lg hover:bg-surface-tint transition-colors text-label-md font-label-md disabled:opacity-50 flex items-center gap-1.5"
                >
                  {formSubmitting && <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-on-primary"></div>}
                  {formSubmitting ? 'Guardando...' : 'Guardar Cambios'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
