"use client";

import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import {
  CourseAssignment,
  getCourseAssignments,
  createCourseAssignment,
  deleteCourseAssignment
} from '@/lib/courseAssignments';

interface Curso {
  id: string;
  nombre: string;
  descripcion: string;
  estado: string;
  creado_en: string;
}

interface DocenteItem {
  id: string;
  nombre: string;
  departamento: string;
}

interface DbSection {
  id: string;
  grado: string;
  seccion: string;
  alumnos_count: number;
  turno: string;
  docente_id: string | null;
  docentes: { nombre: string } | null;
}

interface SectionInfo {
  id: string;
  name: string;
  teacher: string;
  docenteId: string | null;
  students: number;
  morning: boolean;
}

interface GradeGroup {
  grade: string;
  sections: SectionInfo[];
}

const EMPTY_FORM = { nombre: '', descripcion: '', estado: 'Activo' };
const EMPTY_ASSIGN_FORM = {
  curso_id: '',
  curso_nombre: '',
  docente_id: '',
  grado: '1°',
  seccion: 'A',
  turno: 'Mañana'
};
const EDIT_SECTION_DEFAULTS = { turno: 'Mañana', docente_id: '' };

export default function CoursesPage() {
  const [activeTab, setActiveTab] = useState<'catalog' | 'assignments' | 'sections'>('catalog');

  // Courses state
  const [courses, setCourses] = useState<Curso[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');

  // Course Modal states
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [selectedCurso, setSelectedCurso] = useState<Curso | null>(null);

  // Course Form state
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [formSubmitting, setFormSubmitting] = useState(false);

  // Assignments state
  const [assignments, setAssignments] = useState<CourseAssignment[]>([]);
  const [loadingAssignments, setLoadingAssignments] = useState(false);
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [assignForm, setAssignForm] = useState(EMPTY_ASSIGN_FORM);
  const [assignError, setAssignError] = useState('');
  const [assignSubmitting, setAssignSubmitting] = useState(false);
  const [assignFilterCourse, setAssignFilterCourse] = useState('');
  const [assignFilterTeacher, setAssignFilterTeacher] = useState('');
  const [assignFilterGrade, setAssignFilterGrade] = useState('');
  const [assignSuccessMsg, setAssignSuccessMsg] = useState('');

  // Sections (Grados y Secciones) state
  const [sections, setSections] = useState<DbSection[]>([]);
  const [loadingSections, setLoadingSections] = useState(false);
  const [syncingSections, setSyncingSections] = useState(false);
  const [syncMsg, setSyncMsg] = useState('');

  // Edit Section Modal
  const [isEditSectionOpen, setIsEditSectionOpen] = useState(false);
  const [selectedSection, setSelectedSection] = useState<DbSection | null>(null);
  const [editSectionForm, setEditSectionForm] = useState(EDIT_SECTION_DEFAULTS);
  const [editSectionError, setEditSectionError] = useState('');
  const [editSectionSubmitting, setEditSectionSubmitting] = useState(false);

  // Student list modal (from section)
  const [isStudentListOpen, setIsStudentListOpen] = useState(false);
  const [studentList, setStudentList] = useState<{ id: string; nombre: string }[]>([]);
  const [studentListTitle, setStudentListTitle] = useState('');
  const [studentListLoading, setStudentListLoading] = useState(false);

  // Teachers list
  const [teachers, setTeachers] = useState<DocenteItem[]>([]);

  // Check URL parameters for tab
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem('learnmc_curso_asignaciones_cache');
        if (raw && (raw.includes('seed-') || raw.includes('Elena Rodriguez Salas'))) {
          localStorage.removeItem('learnmc_curso_asignaciones_cache');
        }
      } catch {}

      const params = new URLSearchParams(window.location.search);
      const tab = params.get('tab');
      if (tab === 'grades-sections' || tab === 'sections') {
        setActiveTab('sections');
      } else if (tab === 'assignments') {
        setActiveTab('assignments');
      }
    }
  }, []);

  const loadCourses = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase.from('cursos').select('*').order('nombre', { ascending: true });
      if (error) {
        console.error('Error cargando cursos:', error);
        setCourses([]);
      } else if (data) {
        setCourses(data);
      }
    } catch (err) {
      console.error('Error cargando cursos:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadAssignmentsData = async () => {
    try {
      setLoadingAssignments(true);
      const { data } = await getCourseAssignments();
      setAssignments(data);
    } catch (err) {
      console.error('Error cargando asignaciones:', err);
    } finally {
      setLoadingAssignments(false);
    }
  };

  const loadSectionsData = useCallback(async () => {
    try {
      setLoadingSections(true);
      const { data, error } = await supabase
        .from('grados_secciones')
        .select('id, grado, seccion, alumnos_count, turno, docente_id, docentes(nombre)')
        .order('grado', { ascending: true })
        .order('seccion', { ascending: true });
      if (error) throw error;
      if (data) setSections(data as unknown as DbSection[]);
    } catch (err) {
      console.error('Error cargando grados y secciones:', err);
    } finally {
      setLoadingSections(false);
    }
  }, []);

  const loadTeachersList = async () => {
    try {
      const { data } = await supabase.from('docentes').select('id, nombre, departamento').order('nombre', { ascending: true });
      if (data) {
        setTeachers(data);
      }
    } catch (e) {
      console.warn('Error cargando lista de docentes:', e);
    }
  };

  useEffect(() => {
    loadCourses();
    loadAssignmentsData();
    loadSectionsData();
    loadTeachersList();
  }, [loadSectionsData]);

  // Sync Sections from Students Table
  const handleSyncSections = async () => {
    setSyncingSections(true);
    setSyncMsg('');
    try {
      const { data: studentsData, error: studErr } = await supabase
        .from('estudiantes')
        .select('grado, seccion');
      if (studErr) throw studErr;

      if (!studentsData || studentsData.length === 0) {
        setSyncMsg('No hay estudiantes registrados aún.');
        return;
      }

      const pairs = new Map<string, { grado: string; seccion: string }>();
      studentsData.forEach(s => {
        const key = `${s.grado}|${s.seccion}`;
        if (!pairs.has(key)) pairs.set(key, { grado: s.grado, seccion: s.seccion });
      });

      for (const pair of pairs.values()) {
        await supabase
          .from('grados_secciones')
          .upsert(
            { grado: pair.grado, seccion: pair.seccion, turno: 'Mañana' },
            { onConflict: 'grado,seccion', ignoreDuplicates: true }
          );
      }

      const { data: allSections } = await supabase
        .from('grados_secciones')
        .select('id, grado, seccion');

      if (allSections) {
        for (const sec of allSections) {
          const count = studentsData.filter(
            s => s.grado === sec.grado && s.seccion === sec.seccion
          ).length;
          await supabase
            .from('grados_secciones')
            .update({ alumnos_count: count })
            .eq('id', sec.id);
        }
      }

      await loadSectionsData();
      setSyncMsg(`✓ Sincronizado correctamente. ${pairs.size} secciones detectadas.`);
      setTimeout(() => setSyncMsg(''), 4000);
    } catch (err: any) {
      console.error('Error sincronizando secciones:', err);
      setSyncMsg(`Error: ${err.message || 'No se pudo sincronizar.'}`);
    } finally {
      setSyncingSections(false);
    }
  };

  // Open Section Edit
  const openEditSection = (sec: DbSection) => {
    setSelectedSection(sec);
    setEditSectionForm({ turno: sec.turno || 'Mañana', docente_id: sec.docente_id || '' });
    setEditSectionError('');
    setIsEditSectionOpen(true);
  };

  // Submit Section Edit
  const handleEditSectionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSection) return;
    setEditSectionSubmitting(true);
    setEditSectionError('');
    try {
      const { error } = await supabase
        .from('grados_secciones')
        .update({
          turno: editSectionForm.turno,
          docente_id: editSectionForm.docente_id || null
        })
        .eq('id', selectedSection.id);
      if (error) throw error;
      await loadSectionsData();
      setIsEditSectionOpen(false);
    } catch (err: any) {
      setEditSectionError(err.message || 'Error al actualizar la sección.');
    } finally {
      setEditSectionSubmitting(false);
    }
  };

  // View Students List for a section
  const handleViewSectionStudents = async (grade: string, sec: string) => {
    setStudentListTitle(`Alumnos de ${grade} Grado – Sección ${sec}`);
    setStudentList([]);
    setIsStudentListOpen(true);
    setStudentListLoading(true);
    const { data } = await supabase
      .from('estudiantes')
      .select('id, nombre')
      .eq('grado', grade)
      .eq('seccion', sec)
      .order('nombre');
    if (data) setStudentList(data);
    setStudentListLoading(false);
  };

  // Grouped sections by grade
  const groupedGrades: GradeGroup[] = [];
  sections.forEach((s) => {
    let group = groupedGrades.find(g => g.grade === s.grado);
    if (!group) { group = { grade: s.grado, sections: [] }; groupedGrades.push(group); }
    group.sections.push({
      id: s.id,
      name: s.seccion,
      teacher: s.docentes ? s.docentes.nombre : 'Sin tutor asignado',
      docenteId: s.docente_id,
      students: s.alumnos_count,
      morning: s.turno === 'Mañana'
    });
  });

  const totalStudentsInSections = sections.reduce((sum, s) => sum + (s.alumnos_count || 0), 0);
  const assignedTutorsCount = Array.from(new Set(sections.map(s => s.docentes?.nombre).filter(Boolean))).length;

  const filteredCourses = courses.filter((c) => {
    const matchesSearch = c.nombre.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          (c.descripcion && c.descripcion.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesStatus = selectedStatus === '' || c.estado === selectedStatus;
    return matchesSearch && matchesStatus;
  });

  const filteredAssignments = assignments.filter((a) => {
    const matchesCourse = !assignFilterCourse || a.curso_nombre === assignFilterCourse;
    const matchesTeacher = !assignFilterTeacher || a.docente_id === assignFilterTeacher;
    const matchesGrade = !assignFilterGrade || a.grado === assignFilterGrade;
    return matchesCourse && matchesTeacher && matchesGrade;
  });

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nombre.trim()) {
      setFormError('El nombre del curso es obligatorio.');
      return;
    }
    setFormSubmitting(true);
    setFormError('');
    try {
      const { error } = await supabase.from('cursos').insert([{
        nombre: form.nombre.trim(),
        descripcion: form.descripcion.trim(),
        estado: form.estado
      }]);
      if (error) throw error;
      await loadCourses();
      setIsRegisterOpen(false);
      setForm(EMPTY_FORM);
    } catch (err: any) {
      setFormError(err.message || 'Error al registrar el curso. Asegúrate de que el nombre no esté duplicado.');
    } finally {
      setFormSubmitting(false);
    }
  };

  const openEdit = (c: Curso) => {
    setSelectedCurso(c);
    setForm({
      nombre: c.nombre,
      descripcion: c.descripcion || '',
      estado: c.estado
    });
    setFormError('');
    setIsEditOpen(true);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCurso) return;
    if (!form.nombre.trim()) {
      setFormError('El nombre del curso es obligatorio.');
      return;
    }
    setFormSubmitting(true);
    setFormError('');
    try {
      const { error } = await supabase.from('cursos').update({
        nombre: form.nombre.trim(),
        descripcion: form.descripcion.trim(),
        estado: form.estado
      }).eq('id', selectedCurso.id);
      if (error) throw error;
      await loadCourses();
      setIsEditOpen(false);
    } catch (err: any) {
      setFormError(err.message || 'Error al actualizar el curso.');
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleDelete = async (id: string, nombre: string) => {
    if (!confirm(`¿Estás seguro de que deseas eliminar el curso "${nombre}"?`)) return;
    try {
      const { error } = await supabase.from('cursos').delete().eq('id', id);
      if (error) throw error;
      setCourses(prev => prev.filter(c => c.id !== id));
    } catch (err) {
      alert('Error al eliminar el curso.');
    }
  };

  const openAssignModalForCourse = (courseName: string, courseId?: string) => {
    setAssignForm({
      curso_id: courseId || '',
      curso_nombre: courseName,
      docente_id: teachers[0]?.id || '',
      grado: '1°',
      seccion: 'A',
      turno: 'Mañana'
    });
    setAssignError('');
    setIsAssignModalOpen(true);
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignForm.curso_nombre || !assignForm.docente_id) {
      setAssignError('Debes seleccionar un curso y un docente.');
      return;
    }

    setAssignSubmitting(true);
    setAssignError('');

    const teacher = teachers.find(t => t.id === assignForm.docente_id);

    const result = await createCourseAssignment({
      curso_id: assignForm.curso_id || undefined,
      curso_nombre: assignForm.curso_nombre,
      docente_id: assignForm.docente_id,
      docente_nombre: teacher?.nombre || 'Docente',
      docente_depto: teacher?.departamento || '',
      grado: assignForm.grado,
      seccion: assignForm.seccion,
      turno: assignForm.turno
    });

    setAssignSubmitting(false);

    if (result.success && result.data) {
      setAssignments(prev => [result.data!, ...prev.filter(a => a.id !== result.data!.id)]);
      setIsAssignModalOpen(false);
      setAssignSuccessMsg(`¡Curso ${assignForm.curso_nombre} asignado a ${teacher?.nombre || 'docente'} exitosamente!`);
      setTimeout(() => setAssignSuccessMsg(''), 4000);
    } else {
      setAssignError(result.error || 'Error al guardar la asignación.');
    }
  };

  const handleDeleteAssignment = async (id: string, curso: string, docente: string) => {
    if (!confirm(`¿Deseas desasignar el curso "${curso}" del docente "${docente}"?`)) return;
    await deleteCourseAssignment(id);
    setAssignments(prev => prev.filter(a => a.id !== id));
  };

  const renderCursoForm = (isEdit?: boolean) => (
    <form onSubmit={isEdit ? handleEditSubmit : handleRegisterSubmit} className="p-6 flex flex-col gap-4">
      {formError && (
        <div className="p-3 bg-error-container text-on-error-container rounded-lg text-body-sm flex items-start gap-2">
          <span className="material-symbols-outlined text-[18px]">error</span>
          <span>{formError}</span>
        </div>
      )}
      <div className="flex flex-col gap-1.5">
        <label className="text-label-sm font-label-sm text-on-surface-variant font-semibold">Nombre del Curso *</label>
        <input 
          type="text" 
          className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright"
          placeholder="Ej: Matemáticas, Ciencias, Computación..." 
          value={form.nombre} 
          onChange={(e) => setForm(p => ({ ...p, nombre: e.target.value }))} 
          required 
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label className="text-label-sm font-label-sm text-on-surface-variant font-semibold">Descripción</label>
        <textarea 
          rows={3}
          className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright resize-none"
          placeholder="Breve descripción del curso..." 
          value={form.descripcion} 
          onChange={(e) => setForm(p => ({ ...p, descripcion: e.target.value }))} 
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label className="text-label-sm font-label-sm text-on-surface-variant font-semibold">Estado</label>
        <div className="relative">
          <select 
            className="appearance-none w-full px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer"
            value={form.estado} 
            onChange={(e) => setForm(p => ({ ...p, estado: e.target.value }))}
          >
            <option value="Activo">Activo</option>
            <option value="Inactivo">Inactivo</option>
          </select>
          <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">arrow_drop_down</span>
        </div>
      </div>
      <div className="flex justify-end gap-3 mt-2">
        <button 
          type="button" 
          onClick={() => isEdit ? setIsEditOpen(false) : setIsRegisterOpen(false)}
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
          {formSubmitting ? 'Guardando...' : isEdit ? 'Guardar Cambios' : 'Registrar Curso'}
        </button>
      </div>
    </form>
  );

  return (
    <div className="flex flex-col gap-section-gap max-w-max-content-width w-full mx-auto font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-headline-xl font-headline-xl text-on-surface font-semibold tracking-tight">Gestión de Cursos y Aulas</h2>
          <p className="text-body-md font-body-md text-on-surface-variant mt-1">
            Administra los cursos, grados, secciones y las asignaciones académicas de los docentes.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {activeTab === 'sections' ? (
            <button
              onClick={handleSyncSections}
              disabled={syncingSections}
              className="flex items-center gap-2 bg-primary text-on-primary px-4 py-2 rounded-lg text-label-md font-medium hover:bg-surface-tint transition-all shadow-sm active:scale-95 disabled:opacity-60"
            >
              <span className={`material-symbols-outlined text-[18px] ${syncingSections ? 'animate-spin' : ''}`}>sync</span>
              {syncingSections ? 'Sincronizando...' : 'Sincronizar desde Estudiantes'}
            </button>
          ) : (
            <>
              <button 
                onClick={() => {
                  setAssignForm({
                    curso_id: courses[0]?.id || '',
                    curso_nombre: courses[0]?.nombre || 'Matemáticas',
                    docente_id: teachers[0]?.id || '',
                    grado: '1°',
                    seccion: 'A',
                    turno: 'Mañana'
                  });
                  setAssignError('');
                  setIsAssignModalOpen(true);
                }}
                className="flex items-center gap-2 bg-[#6366f1] text-white px-4 py-2 rounded-lg text-label-md font-medium hover:bg-[#4f46e5] transition-all shadow-sm active:scale-95"
              >
                <span className="material-symbols-outlined text-[18px]">person_add</span>
                Asignar Curso a Docente
              </button>

              <button 
                onClick={() => { setForm(EMPTY_FORM); setFormError(''); setIsRegisterOpen(true); }}
                className="flex items-center gap-2 bg-primary text-on-primary px-4 py-2 rounded-lg text-label-md font-medium hover:bg-surface-tint transition-all shadow-sm active:scale-95"
              >
                <span className="material-symbols-outlined text-[18px]">add</span>
                Registrar Curso
              </button>
            </>
          )}
        </div>
      </div>

      {/* Notifications */}
      {assignSuccessMsg && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl flex items-center justify-between animate-in fade-in">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-emerald-600">check_circle</span>
            <span className="text-body-sm font-medium">{assignSuccessMsg}</span>
          </div>
          <button onClick={() => setAssignSuccessMsg('')} className="text-emerald-700 hover:text-emerald-900">
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>
      )}

      {syncMsg && (
        <div className="p-4 bg-indigo-50 border border-indigo-200 text-indigo-800 rounded-xl flex items-center justify-between animate-in fade-in">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-indigo-600">sync_saved_locally</span>
            <span className="text-body-sm font-medium">{syncMsg}</span>
          </div>
          <button onClick={() => setSyncMsg('')} className="text-indigo-700 hover:text-indigo-900">
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>
      )}

      {/* Modern 3 Tabs: Catálogo, Asignaciones, Grados y Secciones */}
      <div className="flex border-b border-surface-container-highest gap-1 overflow-x-auto">
        <button
          onClick={() => setActiveTab('catalog')}
          className={`flex items-center gap-2 py-3 px-5 border-b-2 font-medium text-body-md transition-all whitespace-nowrap ${
            activeTab === 'catalog'
              ? 'border-primary text-primary font-semibold'
              : 'border-transparent text-on-surface-variant hover:text-on-surface'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">menu_book</span>
          Catálogo de Cursos
          <span className="ml-1 text-[12px] px-2 py-0.5 rounded-full bg-surface-container font-semibold">
            {courses.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('assignments')}
          className={`flex items-center gap-2 py-3 px-5 border-b-2 font-medium text-body-md transition-all whitespace-nowrap ${
            activeTab === 'assignments'
              ? 'border-primary text-primary font-semibold'
              : 'border-transparent text-on-surface-variant hover:text-on-surface'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">assignment_ind</span>
          Asignaciones a Docentes
          <span className="ml-1 text-[12px] px-2 py-0.5 rounded-full bg-[#e0e7ff] text-[#4f46e5] font-semibold">
            {assignments.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('sections')}
          className={`flex items-center gap-2 py-3 px-5 border-b-2 font-medium text-body-md transition-all whitespace-nowrap ${
            activeTab === 'sections'
              ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400 font-semibold'
              : 'border-transparent text-on-surface-variant hover:text-on-surface'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">layers</span>
          Grados y Secciones
          <span className="ml-1 text-[12px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 font-semibold">
            {sections.length}
          </span>
        </button>
      </div>

      {/* TAB 1: CATÁLOGO DE CURSOS */}
      {activeTab === 'catalog' && (
        <div className="bg-surface-container-lowest rounded-xl border border-surface-container-highest shadow-sm flex flex-col overflow-hidden">
          <div className="p-4 border-b border-surface-container-highest bg-surface-bright flex flex-col sm:flex-row gap-4 justify-between items-center">
            <div className="relative w-full sm:w-96 border border-surface-container-highest rounded-lg bg-surface-container-lowest flex items-center px-3 py-2 focus-within:border-primary transition-all">
              <span className="material-symbols-outlined text-on-surface-variant mr-2 text-[20px]">search</span>
              <input 
                className="w-full bg-transparent border-none p-0 text-body-md font-body-md text-on-surface placeholder:text-on-surface-variant focus:ring-0 focus:outline-none"
                placeholder="Buscar por nombre o descripción..." 
                type="text" 
                value={searchQuery} 
                onChange={(e) => setSearchQuery(e.target.value)} 
              />
            </div>
            <div className="flex gap-2 w-full sm:w-auto">
              <div className="relative">
                <select 
                  className="appearance-none border border-surface-container-highest pl-3 pr-8 py-2 rounded-lg text-label-md font-label-md text-on-surface-variant bg-surface-container-lowest focus:outline-none cursor-pointer"
                  value={selectedStatus} 
                  onChange={(e) => setSelectedStatus(e.target.value)}
                >
                  <option value="">Todos los Estados</option>
                  <option value="Activo">Activos</option>
                  <option value="Inactivo">Inactivos</option>
                </select>
                <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">arrow_drop_down</span>
              </div>
            </div>
          </div>

          {/* Course list */}
          <div className="overflow-x-auto w-full">
            {loading ? (
              <div className="flex items-center justify-center p-12">
                <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary"></div>
                <span className="ml-3 text-body-md text-on-surface-variant">Cargando cursos...</span>
              </div>
            ) : filteredCourses.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-12 text-center max-w-lg mx-auto">
                <span className="material-symbols-outlined text-primary text-6xl mb-3">book</span>
                <h3 className="text-headline-md font-headline-md text-on-surface font-semibold">No se encontraron cursos</h3>
                <p className="text-body-md text-on-surface-variant mt-2 mb-4">
                  Crea tu primer curso para comenzar a asignarlo a los docentes.
                </p>
                <button 
                  onClick={() => { setForm(EMPTY_FORM); setFormError(''); setIsRegisterOpen(true); }}
                  className="inline-flex items-center gap-2 bg-primary text-on-primary px-4 py-2 rounded-lg text-label-md font-medium hover:bg-surface-tint transition-all shadow-sm"
                >
                  <span className="material-symbols-outlined text-[18px]">add</span>Crear mi primer curso
                </button>
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead className="bg-surface-container-low text-label-md font-semibold text-on-surface sticky top-0 border-b border-surface-container-highest">
                  <tr>
                    <th className="py-3.5 px-4 font-semibold">Nombre del Curso</th>
                    <th className="py-3.5 px-4 font-semibold">Descripción</th>
                    <th className="py-3.5 px-4 font-semibold">Docentes Asignados</th>
                    <th className="py-3.5 px-4 font-semibold">Estado</th>
                    <th className="py-3.5 px-4 font-semibold text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="text-body-sm font-body-sm text-on-surface divide-y divide-surface-container-highest">
                  {filteredCourses.map((c) => {
                    const assignedTeachersCount = assignments.filter(a => a.curso_nombre.toLowerCase() === c.nombre.toLowerCase()).length;

                    return (
                      <tr key={c.id} className="hover:bg-surface-container-low/60 transition-colors group">
                        <td className="py-3.5 px-4 font-semibold text-body-md text-on-surface">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center font-bold">
                              <span className="material-symbols-outlined text-[18px]">menu_book</span>
                            </div>
                            <span>{c.nombre}</span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-on-surface-variant max-w-xs truncate" title={c.descripcion}>
                          {c.descripcion || <span className="italic text-on-surface-variant/55">Sin descripción</span>}
                        </td>
                        <td className="py-3.5 px-4">
                          {assignedTeachersCount > 0 ? (
                            <button
                              onClick={() => {
                                setAssignFilterCourse(c.nombre);
                                setActiveTab('assignments');
                              }}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-medium bg-[#e0e7ff] text-[#4338ca] hover:bg-[#c7d2fe] transition-colors"
                            >
                              <span className="material-symbols-outlined text-[14px]">groups</span>
                              {assignedTeachersCount} {assignedTeachersCount === 1 ? 'sección' : 'secciones'}
                            </button>
                          ) : (
                            <span className="text-[12px] text-on-surface-variant italic">Sin docentes</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-label-sm font-medium ${
                            c.estado === 'Activo' 
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300' 
                              : 'bg-rose-100 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
                          }`}>
                            {c.estado}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => openAssignModalForCourse(c.nombre, c.id)}
                              className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-md text-[12px] font-medium transition-colors flex items-center gap-1"
                              title="Asignar a un docente"
                            >
                              <span className="material-symbols-outlined text-[15px]">person_add</span>
                              Asignar
                            </button>
                            <button 
                              onClick={() => openEdit(c)}
                              className="p-1.5 text-on-surface-variant hover:text-primary hover:bg-surface-container rounded-md transition-colors" 
                              title="Editar"
                            >
                              <span className="material-symbols-outlined text-[18px]">edit</span>
                            </button>
                            <button 
                              onClick={() => handleDelete(c.id, c.nombre)}
                              className="p-1.5 text-on-surface-variant hover:text-error hover:bg-error-container rounded-md transition-colors" 
                              title="Eliminar"
                            >
                              <span className="material-symbols-outlined text-[18px]">delete</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
          <div className="p-4 border-t border-surface-container-highest bg-surface-bright flex justify-between items-center text-label-sm font-label-sm text-on-surface-variant">
            <span>Mostrando {filteredCourses.length} cursos</span>
          </div>
        </div>
      )}

      {/* TAB 2: ASIGNACIONES DE CURSOS A DOCENTES */}
      {activeTab === 'assignments' && (
        <div className="bg-surface-container-lowest rounded-xl border border-surface-container-highest shadow-sm flex flex-col overflow-hidden">
          <div className="p-4 border-b border-surface-container-highest bg-surface-bright flex flex-wrap gap-3 justify-between items-center">
            <div className="flex flex-wrap gap-2 items-center flex-1">
              <select
                value={assignFilterCourse}
                onChange={e => setAssignFilterCourse(e.target.value)}
                className="px-3 py-1.5 border border-surface-container-highest rounded-lg text-body-sm text-on-surface bg-surface-container-lowest focus:outline-none"
              >
                <option value="">Todos los Cursos</option>
                {courses.map(c => (
                  <option key={c.id} value={c.nombre}>{c.nombre}</option>
                ))}
              </select>

              <select
                value={assignFilterTeacher}
                onChange={e => setAssignFilterTeacher(e.target.value)}
                className="px-3 py-1.5 border border-surface-container-highest rounded-lg text-body-sm text-on-surface bg-surface-container-lowest focus:outline-none"
              >
                <option value="">Todos los Docentes</option>
                {teachers.map(t => (
                  <option key={t.id} value={t.id}>{t.nombre}</option>
                ))}
              </select>

              <select
                value={assignFilterGrade}
                onChange={e => setAssignFilterGrade(e.target.value)}
                className="px-3 py-1.5 border border-surface-container-highest rounded-lg text-body-sm text-on-surface bg-surface-container-lowest focus:outline-none"
              >
                <option value="">Todos los Grados</option>
                {['1°', '2°', '3°', '4°', '5°'].map(g => (
                  <option key={g} value={g}>{g} Grado</option>
                ))}
              </select>

              {(assignFilterCourse || assignFilterTeacher || assignFilterGrade) && (
                <button
                  onClick={() => { setAssignFilterCourse(''); setAssignFilterTeacher(''); setAssignFilterGrade(''); }}
                  className="text-primary text-[12px] font-semibold hover:underline px-2"
                >
                  Limpiar filtros
                </button>
              )}
            </div>

            <button
              onClick={() => {
                setAssignForm({
                  curso_id: courses[0]?.id || '',
                  curso_nombre: courses[0]?.nombre || 'Matemáticas',
                  docente_id: teachers[0]?.id || '',
                  grado: '1°',
                  seccion: 'A',
                  turno: 'Mañana'
                });
                setAssignError('');
                setIsAssignModalOpen(true);
              }}
              className="flex items-center gap-1.5 bg-[#6366f1] text-white px-3.5 py-1.5 rounded-lg text-body-sm font-medium hover:bg-[#4f46e5] transition-all shadow-sm"
            >
              <span className="material-symbols-outlined text-[16px]">add</span>
              Nueva Asignación
            </button>
          </div>

          <div className="overflow-x-auto w-full">
            {loadingAssignments ? (
              <div className="flex items-center justify-center p-12">
                <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary"></div>
                <span className="ml-3 text-body-md text-on-surface-variant">Cargando asignaciones...</span>
              </div>
            ) : filteredAssignments.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-12 text-center max-w-md mx-auto">
                <span className="material-symbols-outlined text-surface-dim text-6xl mb-2">assignment_ind</span>
                <h4 className="text-headline-md font-semibold text-on-surface">No hay asignaciones registradas</h4>
                <p className="text-body-sm text-on-surface-variant mt-1 mb-4">
                  Asigna cursos a tus docentes con grado y sección para que aparezcan en su portal.
                </p>
                <button
                  onClick={() => {
                    setAssignForm({
                      curso_id: courses[0]?.id || '',
                      curso_nombre: courses[0]?.nombre || 'Matemáticas',
                      docente_id: teachers[0]?.id || '',
                      grado: '1°',
                      seccion: 'A',
                      turno: 'Mañana'
                    });
                    setIsAssignModalOpen(true);
                  }}
                  className="px-4 py-2 bg-primary text-on-primary rounded-lg text-body-sm font-medium hover:bg-surface-tint"
                >
                  Crear Primera Asignación
                </button>
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead className="bg-surface-container-low text-label-md font-semibold text-on-surface sticky top-0 border-b border-surface-container-highest">
                  <tr>
                    <th className="py-3.5 px-4 font-semibold">Curso</th>
                    <th className="py-3.5 px-4 font-semibold">Docente Asignado</th>
                    <th className="py-3.5 px-4 font-semibold">Grado y Sección</th>
                    <th className="py-3.5 px-4 font-semibold">Turno</th>
                    <th className="py-3.5 px-4 font-semibold text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="text-body-sm font-body-sm text-on-surface divide-y divide-surface-container-highest">
                  {filteredAssignments.map((a) => (
                    <tr key={a.id} className="hover:bg-surface-container-low/60 transition-colors group">
                      <td className="py-3.5 px-4 font-semibold text-body-md text-on-surface">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
                            <span className="material-symbols-outlined text-[18px]">menu_book</span>
                          </div>
                          <span>{a.curso_nombre}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div>
                          <p className="font-semibold text-on-surface">{a.docente_nombre}</p>
                          <p className="text-[12px] text-on-surface-variant">{a.docente_depto || 'Docente de Aula'}</p>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[13px] font-semibold bg-surface-container text-on-surface">
                          {a.grado} Grado — Sección {a.seccion}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[12px] font-medium ${
                          a.turno === 'Mañana' ? 'bg-amber-100 text-amber-800' : 'bg-purple-100 text-purple-800'
                        }`}>
                          {a.turno}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => handleDeleteAssignment(a.id, a.curso_nombre, a.docente_nombre || '')}
                          className="px-2.5 py-1 text-rose-600 hover:bg-rose-50 rounded-md text-[13px] font-medium transition-colors inline-flex items-center gap-1"
                          title="Eliminar asignación"
                        >
                          <span className="material-symbols-outlined text-[16px]">delete</span>
                          Desasignar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="p-4 border-t border-surface-container-highest bg-surface-bright flex justify-between items-center text-label-sm font-label-sm text-on-surface-variant">
            <span>Total: {filteredAssignments.length} asignaciones</span>
          </div>
        </div>
      )}

      {/* TAB 3: GRADOS Y SECCIONES (SECCIÓN INTEGRADA) */}
      {activeTab === 'sections' && (
        <div className="flex flex-col gap-6">
          {/* KPIs Overview Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-surface-container-lowest p-4 rounded-xl border border-surface-container-highest shadow-sm">
              <span className="text-[12px] font-semibold text-on-surface-variant uppercase tracking-wider">Total Grados</span>
              <p className="text-headline-xl font-bold text-on-surface mt-1">{groupedGrades.length}</p>
              <p className="text-[12px] text-on-surface-variant mt-0.5">1° a 5° de Secundaria</p>
            </div>
            <div className="bg-surface-container-lowest p-4 rounded-xl border border-surface-container-highest shadow-sm">
              <span className="text-[12px] font-semibold text-on-surface-variant uppercase tracking-wider">Total Secciones</span>
              <p className="text-headline-xl font-bold text-emerald-600 mt-1">{sections.length}</p>
              <p className="text-[12px] text-on-surface-variant mt-0.5">Aulas registradas</p>
            </div>
            <div className="bg-surface-container-lowest p-4 rounded-xl border border-surface-container-highest shadow-sm">
              <span className="text-[12px] font-semibold text-on-surface-variant uppercase tracking-wider">Estudiantes</span>
              <p className="text-headline-xl font-bold text-primary mt-1">{totalStudentsInSections}</p>
              <p className="text-[12px] text-on-surface-variant mt-0.5">Matriculados en total</p>
            </div>
            <div className="bg-surface-container-lowest p-4 rounded-xl border border-surface-container-highest shadow-sm">
              <span className="text-[12px] font-semibold text-on-surface-variant uppercase tracking-wider">Tutores Asignados</span>
              <p className="text-headline-xl font-bold text-indigo-600 mt-1">{assignedTutorsCount}</p>
              <p className="text-[12px] text-on-surface-variant mt-0.5">Docentes con tutoría</p>
            </div>
          </div>

          {/* Grados y Secciones Content */}
          {loadingSections ? (
            <div className="flex items-center justify-center p-12 bg-surface-container-lowest rounded-xl border border-surface-container-highest">
              <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary"></div>
              <span className="ml-3 text-body-md text-on-surface-variant">Cargando grados y secciones...</span>
            </div>
          ) : sections.length === 0 ? (
            <div className="bg-surface-container-lowest rounded-xl border border-surface-container-highest p-12 text-center flex flex-col items-center">
              <span className="material-symbols-outlined text-surface-dim text-6xl mb-3">layers</span>
              <h4 className="text-headline-md font-bold text-on-surface">No hay secciones registradas</h4>
              <p className="text-body-sm text-on-surface-variant max-w-md mt-1 mb-4">
                Haz clic en el botón de sincronización para detectar automáticamente los grados y secciones a partir de tus estudiantes matriculados.
              </p>
              <button
                onClick={handleSyncSections}
                className="px-4 py-2 bg-primary text-on-primary rounded-lg text-body-sm font-semibold hover:bg-surface-tint flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-[18px]">sync</span>
                Sincronizar Secciones Ahora
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {groupedGrades.map(group => (
                <div key={group.grade} className="bg-surface-container-lowest rounded-xl border border-surface-container-highest p-5 shadow-sm">
                  <div className="flex items-center justify-between border-b border-surface-container-highest pb-3 mb-4">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 flex items-center justify-center font-bold text-sm">
                        {group.grade}
                      </div>
                      <h4 className="text-headline-md font-bold text-on-surface">
                        {group.grade} Grado de Secundaria
                      </h4>
                    </div>
                    <span className="text-[12px] font-semibold text-on-surface-variant bg-surface-container px-2.5 py-1 rounded-full">
                      {group.sections.length} {group.sections.length === 1 ? 'sección' : 'secciones'}
                    </span>
                  </div>

                  {/* Grid de Secciones */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {group.sections.map(sec => {
                      const fullDbSec = sections.find(s => s.id === sec.id);

                      return (
                        <div
                          key={sec.id}
                          className="bg-surface-bright rounded-xl border border-surface-container-highest p-4 hover:border-primary/50 transition-all flex flex-col justify-between group shadow-xs"
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2 mb-2">
                              <span className="text-[16px] font-bold text-on-surface bg-surface-container px-2.5 py-0.5 rounded-lg">
                                Sección {sec.name}
                              </span>
                              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                                sec.morning ? 'bg-amber-100 text-amber-800' : 'bg-purple-100 text-purple-800'
                              }`}>
                                {sec.morning ? 'Mañana' : 'Tarde'}
                              </span>
                            </div>

                            <p className="text-[12px] text-on-surface-variant font-medium flex items-center gap-1.5 mt-2">
                              <span className="material-symbols-outlined text-[16px] text-primary">groups</span>
                              <span className="font-bold text-on-surface">{sec.students}</span> alumnos matriculados
                            </p>

                            <div className="mt-3 pt-2.5 border-t border-surface-container-highest/60">
                              <p className="text-[11px] uppercase font-bold text-on-surface-variant tracking-wider">Tutor Asignado</p>
                              <p className="text-[13px] font-semibold text-on-surface truncate mt-0.5" title={sec.teacher}>
                                {sec.teacher}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center justify-end gap-1.5 mt-4 pt-2 border-t border-surface-container-highest/60">
                            <button
                              onClick={() => handleViewSectionStudents(group.grade, sec.name)}
                              className="px-2.5 py-1 text-[12px] font-semibold text-primary hover:bg-primary/10 rounded-md transition-colors flex items-center gap-1"
                              title="Ver lista de alumnos"
                            >
                              <span className="material-symbols-outlined text-[15px]">group</span>
                              Alumnos
                            </button>
                            {fullDbSec && (
                              <button
                                onClick={() => openEditSection(fullDbSec)}
                                className="p-1.5 text-on-surface-variant hover:text-primary hover:bg-surface-container rounded-md transition-colors"
                                title="Editar turno o tutor"
                              >
                                <span className="material-symbols-outlined text-[16px]">edit</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* MODAL EDITAR SECCIÓN (TURNO Y TUTOR) */}
      {isEditSectionOpen && selectedSection && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-in fade-in">
            <div className="p-5 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center">
              <h3 className="text-headline-md font-bold text-on-surface">
                Editar {selectedSection.grado} Grado – Sección {selectedSection.seccion}
              </h3>
              <button onClick={() => setIsEditSectionOpen(false)} className="text-on-surface-variant hover:text-on-surface">
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>

            <form onSubmit={handleEditSectionSubmit} className="p-6 space-y-4">
              {editSectionError && (
                <div className="p-3 bg-error-container text-on-error-container rounded-lg text-body-sm">
                  {editSectionError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[12px] font-bold text-on-surface-variant">Grado</label>
                  <input
                    type="text"
                    disabled
                    value={`${selectedSection.grado} Grado`}
                    className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm bg-surface-container text-on-surface-variant cursor-not-allowed"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[12px] font-bold text-on-surface-variant">Sección</label>
                  <input
                    type="text"
                    disabled
                    value={`Sección ${selectedSection.seccion}`}
                    className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm bg-surface-container text-on-surface-variant cursor-not-allowed"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-bold text-on-surface-variant">Turno</label>
                <select
                  value={editSectionForm.turno}
                  onChange={e => setEditSectionForm(p => ({ ...p, turno: e.target.value }))}
                  className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm text-on-surface bg-surface-bright focus:outline-none focus:border-primary"
                >
                  <option value="Mañana">Mañana</option>
                  <option value="Tarde">Tarde</option>
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-bold text-on-surface-variant">Docente Tutor / Responsable</label>
                <select
                  value={editSectionForm.docente_id}
                  onChange={e => setEditSectionForm(p => ({ ...p, docente_id: e.target.value }))}
                  className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm text-on-surface bg-surface-bright focus:outline-none focus:border-primary cursor-pointer"
                >
                  <option value="">Sin tutor asignado</option>
                  {teachers.map(t => (
                    <option key={t.id} value={t.id}>{t.nombre}</option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditSectionOpen(false)}
                  className="px-4 py-2 border border-outline-variant rounded-lg text-body-sm text-on-surface hover:bg-surface-container"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={editSectionSubmitting}
                  className="px-4 py-2 bg-primary text-on-primary rounded-lg text-body-sm font-semibold hover:bg-surface-tint disabled:opacity-50"
                >
                  {editSectionSubmitting ? 'Guardando...' : 'Guardar Cambios'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL LISTA DE ESTUDIANTES POR SECCIÓN */}
      {isStudentListOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-lg shadow-2xl flex flex-col max-h-[80vh] overflow-hidden animate-in fade-in">
            <div className="p-5 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center">
              <div>
                <h4 className="text-headline-sm font-bold text-on-surface">{studentListTitle}</h4>
                <p className="text-[12px] text-on-surface-variant">{studentList.length} estudiantes registrados</p>
              </div>
              <button onClick={() => setIsStudentListOpen(false)} className="text-on-surface-variant hover:text-on-surface">
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>

            <div className="p-4 overflow-y-auto flex-1">
              {studentListLoading ? (
                <div className="flex items-center justify-center p-8">
                  <div className="animate-spin rounded-full h-6 w-6 border-2 border-primary border-t-transparent" />
                  <span className="ml-2 text-body-sm text-on-surface-variant">Cargando alumnos...</span>
                </div>
              ) : studentList.length === 0 ? (
                <div className="p-8 text-center text-on-surface-variant">
                  No hay estudiantes matriculados en esta sección.
                </div>
              ) : (
                <ul className="divide-y divide-surface-container-highest/60 text-body-sm">
                  {studentList.map((st, i) => (
                    <li key={st.id} className="py-2.5 px-3 flex items-center justify-between hover:bg-surface-bright rounded-lg">
                      <div className="flex items-center gap-2.5">
                        <span className="text-[12px] font-bold text-on-surface-variant w-6 text-right">{i + 1}.</span>
                        <span className="font-semibold text-on-surface">{st.nombre}</span>
                      </div>
                      <span className="text-[11px] font-mono text-on-surface-variant bg-surface-container px-2 py-0.5 rounded">
                        DNI: {st.id}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="p-3 border-t border-surface-container-highest bg-surface-bright flex justify-end">
              <button
                onClick={() => setIsStudentListOpen(false)}
                className="px-4 py-1.5 bg-surface-container text-on-surface rounded-lg text-body-sm font-medium hover:bg-surface-container-high"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: ASIGNAR CURSO A DOCENTE */}
      {isAssignModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden animate-in fade-in">
            <div className="p-6 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#6366f1]/10 text-[#6366f1] flex items-center justify-center">
                  <span className="material-symbols-outlined text-[20px]">person_add</span>
                </div>
                <h3 className="text-headline-md font-headline-md text-on-surface font-semibold">
                  Asignar Curso a Docente
                </h3>
              </div>
              <button
                onClick={() => setIsAssignModalOpen(false)}
                className="text-on-surface-variant hover:text-on-surface p-1 rounded-full hover:bg-surface-container transition-colors"
              >
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>

            <form onSubmit={handleAssignSubmit} className="p-6 flex flex-col gap-4">
              {assignError && (
                <div className="p-3 bg-error-container text-on-error-container rounded-lg text-body-sm flex items-start gap-2">
                  <span className="material-symbols-outlined text-[18px]">error</span>
                  <span>{assignError}</span>
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <label className="text-label-sm font-semibold text-on-surface-variant">Curso a Asignar *</label>
                <select
                  required
                  value={assignForm.curso_nombre}
                  onChange={e => {
                    const cName = e.target.value;
                    const cObj = courses.find(c => c.nombre === cName);
                    setAssignForm(p => ({ ...p, curso_nombre: cName, curso_id: cObj?.id || '' }));
                  }}
                  className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm text-on-surface bg-surface-bright focus:outline-none focus:border-primary cursor-pointer"
                >
                  {courses.map(c => (
                    <option key={c.id} value={c.nombre}>{c.nombre}</option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-label-sm font-semibold text-on-surface-variant">Docente *</label>
                {teachers.length === 0 ? (
                  <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 rounded-lg text-body-sm flex items-start gap-2">
                    <span className="material-symbols-outlined text-[18px] text-amber-600 shrink-0 mt-0.5">info</span>
                    <div>
                      <p className="font-semibold">No hay docentes registrados en la base de datos</p>
                      <p className="text-[12px] mt-0.5 text-amber-800 dark:text-amber-300">
                        Primero registra docentes en la sección &quot;Docentes&quot; para poder asignarles cursos y aulas.
                      </p>
                    </div>
                  </div>
                ) : (
                  <select
                    required
                    value={assignForm.docente_id}
                    onChange={e => setAssignForm(p => ({ ...p, docente_id: e.target.value }))}
                    className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm text-on-surface bg-surface-bright focus:outline-none focus:border-primary cursor-pointer"
                  >
                    <option value="">Selecciona un docente...</option>
                    {teachers.map(t => (
                      <option key={t.id} value={t.id}>{t.nombre} — {t.departamento || 'Docente'}</option>
                    ))}
                  </select>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label className="text-label-sm font-semibold text-on-surface-variant">Grado *</label>
                  <select
                    value={assignForm.grado}
                    onChange={e => setAssignForm(p => ({ ...p, grado: e.target.value }))}
                    className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm text-on-surface bg-surface-bright focus:outline-none focus:border-primary cursor-pointer"
                  >
                    {['1°', '2°', '3°', '4°', '5°'].map(g => (
                      <option key={g} value={g}>{g} Grado</option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-label-sm font-semibold text-on-surface-variant">Sección *</label>
                  <select
                    value={assignForm.seccion}
                    onChange={e => setAssignForm(p => ({ ...p, seccion: e.target.value }))}
                    className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm text-on-surface bg-surface-bright focus:outline-none focus:border-primary cursor-pointer"
                  >
                    {['A', 'B', 'C', 'D'].map(s => (
                      <option key={s} value={s}>Sección {s}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-label-sm font-semibold text-on-surface-variant">Turno</label>
                <div className="grid grid-cols-2 gap-3">
                  {['Mañana', 'Tarde'].map(t => (
                    <label
                      key={t}
                      className={`flex items-center justify-center gap-2 p-2.5 rounded-lg border cursor-pointer text-body-sm font-medium transition-all ${
                        assignForm.turno === t
                          ? 'border-[#6366f1] bg-[#e0e7ff]/30 text-[#4338ca]'
                          : 'border-surface-container-highest text-on-surface hover:bg-surface-container'
                      }`}
                    >
                      <input
                        type="radio"
                        name="turno"
                        value={t}
                        checked={assignForm.turno === t}
                        onChange={() => setAssignForm(p => ({ ...p, turno: t }))}
                        className="hidden"
                      />
                      <span>{t}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-3 mt-4 pt-3 border-t border-surface-container-highest">
                <button
                  type="button"
                  onClick={() => setIsAssignModalOpen(false)}
                  className="px-4 py-2 border border-outline-variant rounded-lg text-label-md font-medium text-on-surface hover:bg-surface-container-low transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={assignSubmitting || teachers.length === 0}
                  className="px-5 py-2 bg-[#6366f1] text-white rounded-lg hover:bg-[#4f46e5] transition-colors text-label-md font-medium disabled:opacity-50 flex items-center gap-1.5 shadow-sm"
                >
                  {assignSubmitting && <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>}
                  {assignSubmitting ? 'Guardando...' : teachers.length === 0 ? 'Sin docentes registrados' : 'Asignar Curso'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Registrar Curso */}
      {isRegisterOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center sticky top-0">
              <h3 className="text-headline-md font-headline-md text-on-surface font-semibold">Registrar Nuevo Curso</h3>
              <button onClick={() => setIsRegisterOpen(false)} className="text-on-surface-variant hover:text-on-surface p-1 rounded-full hover:bg-surface-container transition-colors">
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>
            {renderCursoForm()}
          </div>
        </div>
      )}

      {/* Modal Editar Curso */}
      {isEditOpen && selectedCurso && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center sticky top-0">
              <h3 className="text-headline-md font-headline-md text-on-surface font-semibold">Editar Curso</h3>
              <button onClick={() => setIsEditOpen(false)} className="text-on-surface-variant hover:text-on-surface p-1 rounded-full hover:bg-surface-container transition-colors">
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>
            {renderCursoForm(true)}
          </div>
        </div>
      )}
    </div>
  );
}
