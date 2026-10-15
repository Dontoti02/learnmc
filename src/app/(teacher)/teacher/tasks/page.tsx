"use client";

import { useEffect, useState, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { getCourseAssignments } from '@/lib/courseAssignments';

interface Task {
  id: string;
  titulo: string;
  descripcion: string;
  curso: string;
  grado_seccion: string;
  fecha_limite: string;
  estado: string;
  entregas: number;
  total_estudiantes: number;
  docente_id: string;
  archivo_url?: string | null;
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

const taskStatusStyle: Record<string, string> = {
  'Activa': 'bg-secondary-container/20 text-on-secondary-container border border-secondary/20',
  'Vencida': 'bg-error-container text-on-error-container border border-error/20',
  'Borrador': 'bg-surface-container text-on-surface-variant border border-surface-container-high',
};

const EMPTY_FORM = {
  titulo: '',
  descripcion: '',
  curso: '',
  grado_seccion: '',
  fecha_limite: '',
  estado: 'Activa',
  total_estudiantes: 0
};

export default function TeacherTasksPage() {
  const [teacher, setTeacher] = useState<TeacherSession | null>(null);
  const [sections, setSections] = useState<MySection[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [selectedCourseFilter, setSelectedCourseFilter] = useState('');
  const [selectedSectionFilter, setSelectedSectionFilter] = useState('');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);

  // Form State
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [formSubmitting, setFormSubmitting] = useState(false);

  // Reference File State
  const [refFile, setRefFile] = useState<File | null>(null);
  const [refFileName, setRefFileName] = useState('');
  const [currentArchivoUrl, setCurrentArchivoUrl] = useState<string | null>(null);
  const refFileInputRef = useRef<HTMLInputElement>(null);

  // Helper to upload file to storage
  const uploadFileToStorage = async (file: File): Promise<string> => {
    const timestamp = Date.now();
    const cleanName = file.name.replace(/[^a-zA-Z0-9.]/g, '_');
    const filePath = `references/${timestamp}_${cleanName}`;
    
    const { data, error } = await supabase.storage
      .from('tareas')
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false
      });

    if (error) throw error;

    const { data: { publicUrl } } = supabase.storage
      .from('tareas')
      .getPublicUrl(filePath);

    return publicUrl;
  };

  const resetUploadState = () => {
    setRefFile(null);
    setRefFileName('');
    setCurrentArchivoUrl(null);
    if (refFileInputRef.current) {
      refFileInputRef.current.value = '';
    }
  };

  // Submissions State
  interface SubmissionWithStudent {
    id: string;
    tarea_id: string;
    estudiante_id: string;
    fecha_entrega: string;
    respuesta: string;
    archivo_url: string | null;
    estado: string;
    calificacion: number | null;
    estudiantes?: {
      nombre: string;
    } | null;
  }

  const [submissions, setSubmissions] = useState<SubmissionWithStudent[]>([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);
  const [gradingScores, setGradingScores] = useState<Record<string, number>>({});

  const loadSubmissions = async (taskId: string) => {
    try {
      setLoadingSubmissions(true);
      const { data, error } = await supabase
        .from('entregas')
        .select('*, estudiantes(nombre)')
        .eq('tarea_id', taskId)
        .order('fecha_entrega', { ascending: false });

      if (error) throw error;
      
      const list = (data || []) as SubmissionWithStudent[];
      setSubmissions(list);

      // Initialize grading scores inputs
      const scores: Record<string, number> = {};
      list.forEach(sub => {
        if (sub.calificacion !== null && sub.calificacion !== undefined) {
          scores[sub.id] = sub.calificacion;
        }
      });
      setGradingScores(scores);
    } catch (err) {
      console.warn('Error cargando entregas de la tarea (la tabla podría no existir aún):', err);
    } finally {
      setLoadingSubmissions(false);
    }
  };

  const handleOpenView = (task: Task) => {
    setSelectedTask(task);
    setIsViewOpen(true);
    loadSubmissions(task.id);
  };

  const handleSaveGrade = async (submissionId: string, score: number) => {
    if (score < 0 || score > 20 || isNaN(score) || score === undefined || score === null) {
      alert('La calificación debe estar entre 0 y 20.');
      return;
    }
    try {
      const { error } = await supabase
        .from('entregas')
        .update({ calificacion: score, estado: 'Calificado' })
        .eq('id', submissionId);

      if (error) throw error;
      
      // Update local state
      setSubmissions(prev => prev.map(s => s.id === submissionId ? { ...s, calificacion: score, estado: 'Calificado' } : s));
      alert('Calificación guardada con éxito.');
    } catch (err: any) {
      console.error('Error al calificar entrega:', err);
      alert('Ocurrió un error al guardar la calificación: ' + err.message);
    }
  };

  const loadInitialData = async (docenteId: string) => {
    try {
      setLoading(true);
      
      // 1. Fetch teacher's sections (both tutor and assigned courses)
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

      // Add assigned course names to teacher cursos list if missing
      if (assignedCourses && assignedCourses.length > 0) {
        setTeacher(prev => {
          if (!prev) return prev;
          const mergedCourses = Array.from(new Set([...(prev.cursos || []), ...assignedCourses.map(ac => ac.curso_nombre)]));
          return { ...prev, cursos: mergedCourses };
        });
      }

      // 2. Fetch teacher's tasks
      const { data: tasksData, error: tasksError } = await supabase
        .from('tareas')
        .select('*')
        .eq('docente_id', docenteId)
        .order('fecha_limite', { ascending: true });

      if (tasksError) throw tasksError;
      setTasks(tasksData || []);

    } catch (err) {
      console.error('Error cargando datos de tareas:', err);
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
        loadInitialData(parsed.id);
      } else {
        setLoading(false);
      }
    } catch (err) {
      console.error('Error al cargar la sesión del docente:', err);
      setLoading(false);
    }
  }, []);

  // Resolve student count for selected grade and section
  const handleSectionChangeInForm = async (gradoSeccionStr: string) => {
    if (!gradoSeccionStr) {
      setForm(prev => ({ ...prev, grado_seccion: '', total_estudiantes: 0 }));
      return;
    }

    // Expecting format "1° A" or "1°-A"
    const cleanStr = gradoSeccionStr.replace(/\s+/g, '');
    const dashIdx = cleanStr.indexOf('-');
    let grado = '';
    let seccion = '';

    if (dashIdx !== -1) {
      grado = cleanStr.substring(0, dashIdx);
      seccion = cleanStr.substring(dashIdx + 1);
    } else {
      // Fallback parse e.g. "1°A"
      grado = cleanStr.substring(0, 2);
      seccion = cleanStr.substring(2);
    }

    try {
      // Query exact student count in DB
      const { count, error } = await supabase
        .from('estudiantes')
        .select('*', { count: 'exact', head: true })
        .eq('grado', grado)
        .eq('seccion', seccion);

      if (error) throw error;

      setForm(prev => ({
        ...prev,
        grado_seccion: gradoSeccionStr,
        total_estudiantes: count || 0
      }));
    } catch (err) {
      console.error('Error obteniendo cantidad de estudiantes:', err);
      // Fallback to section's default count if query fails
      const sec = sections.find(s => `${s.grado}-${s.seccion}` === gradoSeccionStr);
      setForm(prev => ({
        ...prev,
        grado_seccion: gradoSeccionStr,
        total_estudiantes: sec?.alumnos_count || 0
      }));
    }
  };

  const handleOpenCreate = () => {
    if (sections.length === 0 || !teacher) {
      alert('No puedes crear tareas sin cursos o secciones asignadas.');
      return;
    }

    resetUploadState();

    const defaultSec = sections[0];
    const defaultCourse = teacher.cursos[0] || '';
    const secStr = `${defaultSec.grado}-${defaultSec.seccion}`;

    setForm({
      titulo: '',
      descripcion: '',
      curso: defaultCourse,
      grado_seccion: secStr,
      fecha_limite: '',
      estado: 'Activa',
      total_estudiantes: defaultSec.alumnos_count || 0
    });
    setFormError('');
    setIsCreateOpen(true);

    // Fetch live student count for default section
    handleSectionChangeInForm(secStr);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.titulo || !form.curso || !form.grado_seccion || !form.fecha_limite) {
      setFormError('Por favor completa todos los campos obligatorios.');
      return;
    }

    setFormSubmitting(true);
    setFormError('');

    try {
      // 1. Upload reference file if chosen
      let uploadedFileUrl = null;
      if (refFile) {
        uploadedFileUrl = await uploadFileToStorage(refFile);
      }

      // Format grado_seccion cleanly for display (replace dash with space for consistency)
      const formattedGradoSeccion = form.grado_seccion.replace('-', ' ');

      const { error } = await supabase
        .from('tareas')
        .insert([{
          titulo: form.titulo.trim(),
          descripcion: form.descripcion.trim(),
          curso: form.curso,
          grado_seccion: formattedGradoSeccion,
          fecha_limite: form.fecha_limite,
          estado: form.estado,
          total_estudiantes: form.total_estudiantes,
          entregas: 0,
          docente_id: teacher!.id,
          archivo_url: uploadedFileUrl
        }]);

      if (error) throw error;

      await loadInitialData(teacher!.id);
      setIsCreateOpen(false);
      setForm(EMPTY_FORM);
      resetUploadState();
    } catch (err: any) {
      console.error('Error al crear tarea:', err);
      setFormError(err.message || 'Ocurrió un error al guardar la tarea.');
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleOpenEdit = (task: Task) => {
    setSelectedTask(task);
    resetUploadState();
    setCurrentArchivoUrl(task.archivo_url || null);

    // Reverse format from "1° A" to "1°-A" for selection matching
    const sectionVal = task.grado_seccion.replace(' ', '-');
    setForm({
      titulo: task.titulo,
      descripcion: task.descripcion || '',
      curso: task.curso,
      grado_seccion: sectionVal,
      fecha_limite: task.fecha_limite,
      estado: task.estado,
      total_estudiantes: task.total_estudiantes
    });
    setFormError('');
    setIsEditOpen(true);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTask || !form.titulo || !form.curso || !form.grado_seccion || !form.fecha_limite) {
      setFormError('Por favor completa todos los campos obligatorios.');
      return;
    }

    setFormSubmitting(true);
    setFormError('');

    try {
      // 1. Upload new reference file if selected, otherwise keep currentArchivoUrl (which can be null if deleted)
      let finalArchivoUrl = currentArchivoUrl;
      if (refFile) {
        finalArchivoUrl = await uploadFileToStorage(refFile);
      }

      const formattedGradoSeccion = form.grado_seccion.replace('-', ' ');

      const { error } = await supabase
        .from('tareas')
        .update({
          titulo: form.titulo.trim(),
          descripcion: form.descripcion.trim(),
          curso: form.curso,
          grado_seccion: formattedGradoSeccion,
          fecha_limite: form.fecha_limite,
          estado: form.estado,
          total_estudiantes: form.total_estudiantes,
          archivo_url: finalArchivoUrl
        })
        .eq('id', selectedTask.id);

      if (error) throw error;

      await loadInitialData(teacher!.id);
      setIsEditOpen(false);
      resetUploadState();
    } catch (err: any) {
      console.error('Error al actualizar tarea:', err);
      setFormError(err.message || 'Ocurrió un error al guardar los cambios.');
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleDelete = async (taskId: string, taskTitle: string) => {
    if (!confirm(`¿Estás seguro de que deseas eliminar la tarea "${taskTitle}"?`)) return;

    try {
      setLoading(true);
      const { error } = await supabase
        .from('tareas')
        .delete()
        .eq('id', taskId);

      if (error) throw error;

      await loadInitialData(teacher!.id);
      alert('Tarea eliminada con éxito.');
    } catch (err) {
      console.error('Error al eliminar tarea:', err);
      alert('Error al eliminar la tarea de la base de datos.');
      setLoading(false);
    }
  };

  // Filter tasks based on search and selected filters
  const filteredTasks = tasks.filter((t) => {
    const matchesSearch = t.titulo.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          t.descripcion?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCourse = selectedCourseFilter === '' || t.curso === selectedCourseFilter;
    
    // Check section filter (matches "1° A" format with space)
    const matchesSection = selectedSectionFilter === '' || t.grado_seccion === selectedSectionFilter.replace('-', ' ');
    const matchesStatus = selectedStatusFilter === '' || t.estado === selectedStatusFilter;

    return matchesSearch && matchesCourse && matchesSection && matchesStatus;
  });

  // Calculate dynamic KPIs
  const activeTasks = tasks.filter(t => t.estado === 'Activa');
  const totalStudentsSum = tasks.reduce((sum, t) => sum + (t.total_estudiantes || 0), 0);
  const totalSubmissionsSum = tasks.reduce((sum, t) => sum + (t.entregas || 0), 0);
  const pendingReview = activeTasks.filter(t => t.entregas < t.total_estudiantes);
  const completionRate = totalStudentsSum > 0 ? Math.round((totalSubmissionsSum / totalStudentsSum) * 100) : 100;

  const getWeekRange = () => {
    const today = new Date();
    const day = today.getDay();
    const diff = today.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(today); monday.setDate(diff); monday.setHours(0, 0, 0, 0);
    const sunday = new Date(monday); sunday.setDate(monday.getDate() + 6); sunday.setHours(23, 59, 59, 999);
    return { monday, sunday };
  };
  const { monday, sunday } = getWeekRange();
  const thisWeekTasks = tasks.filter(t => { 
    const d = new Date(t.fecha_limite + 'T00:00:00'); 
    return d >= monday && d <= sunday; 
  }).length;

  const renderTaskFormContent = (isEdit?: boolean) => (
    <form onSubmit={isEdit ? handleEditSubmit : handleCreateSubmit} className="p-6 flex flex-col gap-4">
      {formError && (
        <div className="p-3 bg-error-container text-on-error-container rounded-lg text-body-sm flex items-start gap-2 border border-error/10">
          <span className="material-symbols-outlined text-[18px]">error</span>
          <span>{formError}</span>
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <label className="text-label-sm font-label-sm text-on-surface-variant">Título de la Tarea *</label>
        <input 
          type="text" 
          className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright"
          placeholder="Ej: Ensayo sobre el Climatología del Perú" 
          value={form.titulo} 
          onChange={e => setForm(p => ({ ...p, titulo: e.target.value }))} 
          required 
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="text-label-sm font-label-sm text-on-surface-variant">Descripción / Instrucciones</label>
        <textarea 
          rows={3} 
          className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright resize-none"
          placeholder="Escribe las instrucciones detalladas de la tarea..." 
          value={form.descripcion} 
          onChange={e => setForm(p => ({ ...p, descripcion: e.target.value }))} 
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5">
          <label className="text-label-sm font-label-sm text-on-surface-variant">Curso *</label>
          <div className="relative">
            <select 
              className="appearance-none w-full px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer"
              value={form.curso} 
              onChange={e => setForm(p => ({ ...p, curso: e.target.value }))}
            >
              {teacher?.cursos.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">arrow_drop_down</span>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-label-sm font-label-sm text-on-surface-variant">Grado y Sección *</label>
          <div className="relative">
            <select 
              className="appearance-none w-full px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer"
              value={form.grado_seccion} 
              onChange={e => handleSectionChangeInForm(e.target.value)}
            >
              {sections.map(s => (
                <option key={`${s.grado}-${s.seccion}`} value={`${s.grado}-${s.seccion}`}>
                  {s.grado} "{s.seccion}"
                </option>
              ))}
            </select>
            <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">arrow_drop_down</span>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-label-sm font-label-sm text-on-surface-variant">Fecha Límite *</label>
          <input 
            type="date" 
            className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright"
            value={form.fecha_limite} 
            onChange={e => setForm(p => ({ ...p, fecha_limite: e.target.value }))} 
            required 
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-label-sm font-label-sm text-on-surface-variant">Total Alumnos (Auto-calculado)</label>
          <input 
            type="number" 
            disabled 
            className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm text-on-surface-variant bg-surface-container cursor-not-allowed font-semibold"
            value={form.total_estudiantes} 
          />
        </div>

        <div className="flex flex-col gap-1.5 col-span-2">
          <label className="text-label-sm font-label-sm text-on-surface-variant">Estado de Publicación</label>
          <div className="relative">
            <select 
              className="appearance-none w-full px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer"
              value={form.estado} 
              onChange={e => setForm(p => ({ ...p, estado: e.target.value }))}
            >
              <option value="Activa">Activa / Publicada</option>
              <option value="Borrador">Borrador</option>
              <option value="Vencida">Vencida</option>
            </select>
            <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">arrow_drop_down</span>
          </div>
        </div>

        {/* Archivo de Referencia */}
        <div className="flex flex-col gap-1.5 col-span-2">
          <label className="text-label-sm font-label-sm text-on-surface-variant">Archivo de Referencia (opcional)</label>
          {currentArchivoUrl && (
            <div className="flex items-center justify-between p-2.5 bg-surface-container rounded-lg border border-surface-container-highest mb-2">
              <div className="flex items-center gap-2 text-body-sm text-primary font-medium truncate">
                <span className="material-symbols-outlined text-[20px]">description</span>
                <a href={currentArchivoUrl} target="_blank" rel="noopener noreferrer" className="hover:underline truncate text-primary">
                  {currentArchivoUrl.split('/').pop()?.split('_').slice(1).join('_') || 'Ver archivo actual'}
                </a>
              </div>
              <button
                type="button"
                onClick={() => setCurrentArchivoUrl(null)}
                className="text-error hover:bg-error/10 p-1.5 rounded-full transition-colors flex items-center justify-center"
                title="Eliminar archivo de referencia"
              >
                <span className="material-symbols-outlined text-[18px]">delete</span>
              </button>
            </div>
          )}
          <div className="flex items-center gap-3">
            <input
              type="file"
              ref={refFileInputRef}
              onChange={(e) => {
                const file = e.target.files?.[0] || null;
                setRefFile(file);
                setRefFileName(file ? file.name : '');
              }}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => refFileInputRef.current?.click()}
              className="flex items-center gap-2 border border-outline-variant px-4 py-2 rounded-lg text-label-md font-semibold text-on-surface hover:bg-surface-container-low transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">upload_file</span>
              <span>{refFileName ? 'Cambiar archivo' : 'Seleccionar archivo'}</span>
            </button>
            {refFileName && (
              <span className="text-body-sm text-on-surface-variant font-medium truncate max-w-[200px]" title={refFileName}>
                {refFileName}
              </span>
            )}
          </div>
          <p className="text-[11px] text-on-surface-variant italic pl-1 mt-1">
            Permite subir cualquier archivo (PDF, Word, imágenes, etc.) para que el alumno lo use como referencia.
          </p>
        </div>
      </div>

      <div className="flex justify-end gap-3 mt-4 border-t border-surface-container-highest pt-4">
        <button 
          type="button" 
          onClick={() => isEdit ? setIsEditOpen(false) : setIsCreateOpen(false)}
          className="px-4 py-2 border border-outline-variant rounded-lg text-label-md font-label-md text-on-surface hover:bg-surface-container-low transition-colors"
        >
          Cancelar
        </button>
        <button 
          type="submit" 
          disabled={formSubmitting}
          className="px-5 py-2 bg-primary text-on-primary rounded-lg hover:bg-surface-tint transition-colors text-label-md font-semibold disabled:opacity-50 flex items-center gap-1.5 shadow-sm"
        >
          {formSubmitting && <div className="animate-spin rounded-full h-4 w-4 border-2 border-t-transparent border-on-primary"></div>}
          {formSubmitting ? 'Guardando...' : isEdit ? 'Guardar Cambios' : 'Publicar Tarea'}
        </button>
      </div>
    </form>
  );

  return (
    <div className="flex flex-col gap-section-gap max-w-max-content-width w-full mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-headline-xl font-headline-xl text-on-surface">Gestión de Tareas</h2>
          <p className="text-body-md font-body-md text-on-surface-variant mt-1">
            Publica y realiza el seguimiento de las actividades y tareas asignadas.
          </p>
        </div>
        <button 
          onClick={handleOpenCreate}
          className="flex items-center gap-2 bg-primary text-on-primary px-5 py-2.5 rounded-lg text-label-md font-semibold hover:bg-surface-tint transition-colors shadow-sm cursor-pointer"
        >
          <span className="material-symbols-outlined text-[20px]">add</span>
          <span>Nueva Tarea</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter animate-in fade-in duration-200">
        {[
          { label: 'Tareas Activas', value: loading ? '...' : activeTasks.length.toString(), icon: 'assignment', color: 'text-primary bg-primary/10 border-primary/15' },
          { label: 'Pendientes de Revisar', value: loading ? '...' : pendingReview.length.toString(), icon: 'assignment_late', color: 'text-error bg-error/10 border-error/15' },
          { label: 'Tasa de Entrega', value: loading ? '...' : `${completionRate}%`, desc: `${totalSubmissionsSum} de ${totalStudentsSum} entregadas`, icon: 'task_alt', color: 'text-success bg-success/10 border-success/15' },
          { label: 'Vencen esta semana', value: loading ? '...' : thisWeekTasks.toString(), icon: 'calendar_today', color: 'text-tertiary bg-tertiary/10 border-tertiary/15' },
        ].map(k => (
          <div key={k.label} className={`rounded-xl p-4 border flex items-center justify-between ${k.color}`}>
            <div>
              <span className="text-label-sm font-semibold opacity-85 uppercase tracking-wider block">{k.label}</span>
              <span className="text-headline-xl font-headline-xl mt-1 block">{k.value}</span>
              {k.desc && <p className="text-[11px] opacity-75 mt-0.5">{k.desc}</p>}
            </div>
            <span className="material-symbols-outlined text-[32px]" style={{ fontVariationSettings: "'FILL' 1" }}>{k.icon}</span>
          </div>
        ))}
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-4 p-4 bg-surface-container-lowest rounded-xl border border-surface-container-highest shadow-sm">
        {/* Course Filter */}
        <div className="flex flex-col gap-1">
          <label className="text-label-sm font-semibold text-on-surface-variant">Curso</label>
          <div className="relative">
            <select
              className="appearance-none pl-3 pr-9 py-2 border border-surface-container-highest rounded-lg text-body-sm font-medium focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer min-w-[150px]"
              value={selectedCourseFilter}
              onChange={(e) => setSelectedCourseFilter(e.target.value)}
            >
              <option value="">Todos mis cursos</option>
              {teacher?.cursos.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <span className="material-symbols-outlined absolute right-2.5 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[20px]">arrow_drop_down</span>
          </div>
        </div>

        {/* Section Filter */}
        <div className="flex flex-col gap-1">
          <label className="text-label-sm font-semibold text-on-surface-variant">Sección</label>
          <div className="relative">
            <select
              className="appearance-none pl-3 pr-9 py-2 border border-surface-container-highest rounded-lg text-body-sm font-medium focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer min-w-[150px]"
              value={selectedSectionFilter}
              onChange={(e) => setSelectedSectionFilter(e.target.value)}
            >
              <option value="">Todas mis secciones</option>
              {sections.map(s => (
                <option key={`${s.grado}-${s.seccion}`} value={`${s.grado}-${s.seccion}`}>
                  {s.grado} "{s.seccion}"
                </option>
              ))}
            </select>
            <span className="material-symbols-outlined absolute right-2.5 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[20px]">arrow_drop_down</span>
          </div>
        </div>

        {/* Status Filter */}
        <div className="flex flex-col gap-1">
          <label className="text-label-sm font-semibold text-on-surface-variant">Estado</label>
          <div className="relative">
            <select
              className="appearance-none pl-3 pr-9 py-2 border border-surface-container-highest rounded-lg text-body-sm font-medium focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer min-w-[120px]"
              value={selectedStatusFilter}
              onChange={(e) => setSelectedStatusFilter(e.target.value)}
            >
              <option value="">Todos</option>
              <option value="Activa">Activa</option>
              <option value="Borrador">Borrador</option>
              <option value="Vencida">Vencida</option>
            </select>
            <span className="material-symbols-outlined absolute right-2.5 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[20px]">arrow_drop_down</span>
          </div>
        </div>

        {/* Search Input */}
        <div className="flex flex-col gap-1 flex-1 min-w-[200px] max-w-xs md:ml-auto">
          <label className="text-label-sm font-semibold text-on-surface-variant">Buscar Tarea</label>
          <div className="relative">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]">search</span>
            <input
              className="w-full pl-9 pr-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright"
              placeholder="Buscar por título o descripción..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Task Cards Grid */}
      {loading ? (
        <div className="flex items-center justify-center p-16">
          <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-primary"></div>
          <span className="ml-3 text-body-md text-on-surface-variant">Cargando tareas...</span>
        </div>
      ) : filteredTasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-16 text-center bg-surface border border-surface-container-highest rounded-xl shadow-sm">
          <span className="material-symbols-outlined text-surface-dim text-6xl mb-3">assignment_turned_in</span>
          <h3 className="text-headline-md font-headline-md text-on-surface">No se encontraron tareas</h3>
          <p className="text-body-md text-on-surface-variant mt-1">No hay tareas que coincidan con la búsqueda o filtros aplicados.</p>
          <button 
            onClick={handleOpenCreate}
            className="mt-4 flex items-center gap-2 bg-primary text-on-primary px-4 py-2 rounded-lg text-label-md font-medium hover:bg-surface-tint transition-all"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            <span>Crear Tarea</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter animate-in fade-in duration-200">
          {filteredTasks.map((task) => {
            const pct = task.total_estudiantes > 0 ? Math.round((task.entregas / task.total_estudiantes) * 100) : 0;
            const [year, month, day] = task.fecha_limite.split('-').map(Number);
            const localDueDate = new Date(year, month - 1, day);
            const dateLabel = localDueDate.toLocaleDateString('es-PE', { day: 'numeric', month: 'long', year: 'numeric' });
            
            return (
              <div key={task.id} className="bg-surface-container-lowest rounded-xl border border-surface-container-highest p-5 hover:shadow-md transition-shadow relative overflow-hidden group flex flex-col justify-between min-h-[180px]">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-label-sm font-label-sm ${taskStatusStyle[task.estado] || 'bg-surface-container text-on-surface-variant'}`}>
                      {task.estado}
                    </span>
                    <span className="text-label-sm font-medium text-on-surface bg-surface-container-high px-2 py-0.5 rounded-full">{task.curso}</span>
                    <span className="text-label-sm font-semibold text-tertiary bg-tertiary-fixed/30 px-2 py-0.5 rounded-full">Secc. {task.grado_seccion}</span>
                  </div>
                  <h3 className="text-headline-md font-bold text-on-surface mb-1.5 leading-tight">{task.titulo}</h3>
                  {task.descripcion && <p className="text-body-sm text-on-surface-variant mb-4 line-clamp-2">{task.descripcion}</p>}
                </div>

                <div className="border-t border-surface-container-high pt-4 mt-auto">
                  <div className="flex justify-between items-end gap-4">
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-1 text-label-sm text-on-surface-variant">
                        <span className="material-symbols-outlined text-[16px]">calendar_today</span>
                        <span>Vence: {dateLabel}</span>
                      </div>
                      <p className="text-body-sm font-medium text-on-surface mt-1">
                        Entregas: <span className="font-bold text-primary">{task.entregas}</span> / {task.total_estudiantes}
                      </p>
                    </div>

                    <div className="flex flex-col items-end gap-1.5 w-1/3">
                      <span className="text-label-sm font-bold text-on-surface">{pct}%</span>
                      <div className="w-full h-2 bg-surface-container-high rounded-full overflow-hidden">
                        <div 
                          className={`h-full rounded-full transition-all duration-300 ${pct === 100 ? 'bg-success' : pct > 50 ? 'bg-tertiary' : 'bg-primary'}`} 
                          style={{ width: `${pct}%` }} 
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 mt-4 pt-2 border-t border-surface-container-highest opacity-0 group-hover:opacity-100 transition-opacity">
                    <button 
                      onClick={() => handleOpenView(task)}
                      className="p-1.5 text-on-surface-variant hover:text-tertiary hover:bg-surface-container rounded-md transition-colors" 
                      title="Ver Tarea"
                    >
                      <span className="material-symbols-outlined text-[18px]">visibility</span>
                    </button>
                    <button 
                      onClick={() => handleOpenEdit(task)}
                      className="p-1.5 text-on-surface-variant hover:text-primary hover:bg-surface-container rounded-md transition-colors" 
                      title="Editar Tarea"
                    >
                      <span className="material-symbols-outlined text-[18px]">edit</span>
                    </button>
                    <button 
                      onClick={() => handleDelete(task.id, task.titulo)}
                      className="p-1.5 text-on-surface-variant hover:text-error hover:bg-error-container rounded-md transition-colors" 
                      title="Eliminar Tarea"
                    >
                      <span className="material-symbols-outlined text-[18px]">delete</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Modal */}
      {isCreateOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center sticky top-0 z-10">
              <h3 className="text-headline-md font-headline-md text-on-surface">Nueva Tarea</h3>
              <button 
                onClick={() => setIsCreateOpen(false)} 
                className="text-on-surface-variant hover:text-on-surface p-1 rounded-full hover:bg-surface-container transition-colors"
              >
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>
            {renderTaskFormContent()}
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {isEditOpen && selectedTask && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center sticky top-0 z-10">
              <h3 className="text-headline-md font-headline-md text-on-surface">Editar Tarea</h3>
              <button 
                onClick={() => setIsEditOpen(false)} 
                className="text-on-surface-variant hover:text-on-surface p-1 rounded-full hover:bg-surface-container transition-colors"
              >
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>
            {renderTaskFormContent(true)}
          </div>
        </div>
      )}

      {/* View Modal */}
      {isViewOpen && selectedTask && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-4xl shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center">
              <h3 className="text-headline-md font-headline-md text-on-surface">Detalle de Tarea y Entregas</h3>
              <button 
                onClick={() => setIsViewOpen(false)} 
                className="text-on-surface-variant hover:text-on-surface p-1 rounded-full hover:bg-surface-container transition-colors"
              >
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>
            <div className="p-6 flex flex-col md:flex-row gap-6 max-h-[75vh] overflow-y-auto">
              {/* Left Column: Task Info */}
              <div className="flex-1 flex flex-col gap-4">
                <div className="flex flex-wrap gap-2">
                  <span className={`px-2.5 py-0.5 rounded-full text-label-sm font-semibold ${taskStatusStyle[selectedTask.estado]}`}>
                    {selectedTask.estado}
                  </span>
                  <span className="text-label-sm font-medium text-on-surface bg-surface-container-high px-2 py-0.5 rounded-full">{selectedTask.curso}</span>
                  <span className="text-label-sm font-bold text-tertiary bg-tertiary-fixed/30 px-2 py-0.5 rounded-full">Secc. {selectedTask.grado_seccion}</span>
                </div>
                
                <h4 className="text-headline-md font-bold text-on-surface">{selectedTask.titulo}</h4>
                
                {selectedTask.descripcion ? (
                  <div className="bg-surface-container-low rounded-xl p-4 border border-surface-container-high">
                    <p className="text-body-sm text-on-surface">{selectedTask.descripcion}</p>
                  </div>
                ) : (
                  <p className="text-body-sm text-on-surface-variant italic">Sin descripción adjunta.</p>
                )}

                <div className="border-t border-surface-container-highest pt-4 space-y-3 text-body-sm">
                  <div className="flex justify-between py-1 border-b border-surface-container-high">
                    <span className="text-on-surface-variant font-medium">Fecha Límite</span>
                    <span className="text-on-surface font-semibold">
                      {(() => {
                        const [year, month, day] = selectedTask.fecha_limite.split('-').map(Number);
                        return new Date(year, month - 1, day).toLocaleDateString('es-PE', {
                          weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
                        });
                      })()}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-surface-container-high">
                    <span className="text-on-surface-variant font-medium">Entregas Realizadas</span>
                    <span className="text-on-surface font-semibold">{selectedTask.entregas} de {selectedTask.total_estudiantes} estudiantes</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-on-surface-variant font-medium">Tasa de Finalización</span>
                    <span className={`font-bold ${selectedTask.entregas === selectedTask.total_estudiantes ? 'text-success' : 'text-primary'}`}>
                      {selectedTask.total_estudiantes > 0 ? Math.round((selectedTask.entregas / selectedTask.total_estudiantes) * 100) : 0}%
                    </span>
                  </div>
                  {selectedTask.archivo_url && (
                    <div className="flex justify-between items-center py-2 border-t border-surface-container-high mt-1">
                      <span className="text-on-surface-variant font-medium">Archivo de Referencia</span>
                      <a 
                        href={selectedTask.archivo_url} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="text-primary font-semibold flex items-center gap-1 hover:underline text-[13px] bg-primary/5 px-2.5 py-1 rounded-lg border border-primary/10"
                      >
                        <span className="material-symbols-outlined text-[16px]">download</span>
                        <span>Descargar</span>
                      </a>
                    </div>
                  )}
                </div>

                <div className="flex gap-3 mt-4 border-t border-surface-container-highest pt-4">
                  <button 
                    onClick={() => { setIsViewOpen(false); handleOpenEdit(selectedTask); }}
                    className="px-4 py-2 border border-outline-variant rounded-lg text-label-md font-semibold text-on-surface hover:bg-surface-container-low flex items-center gap-1.5 transition-colors"
                  >
                    <span className="material-symbols-outlined text-[16px]">edit</span>
                    <span>Editar Tarea</span>
                  </button>
                  <button 
                    onClick={() => setIsViewOpen(false)}
                    className="px-5 py-2 bg-outline text-on-surface border border-outline rounded-lg hover:bg-surface-container transition-colors text-label-md font-semibold"
                  >
                    Cerrar
                  </button>
                </div>
              </div>

              {/* Right Column: Submissions Listing */}
              <div className="flex-1 border-t md:border-t-0 md:border-l border-surface-container-high pt-4 md:pt-0 md:pl-6 flex flex-col gap-4 min-w-[320px]">
                <h5 className="text-body-md font-bold text-on-surface flex items-center gap-1.5 border-b border-surface-container-high pb-2">
                  <span className="material-symbols-outlined text-primary">upload_file</span>
                  <span>Respuestas de Estudiantes ({submissions.length})</span>
                </h5>
                
                {loadingSubmissions ? (
                  <div className="flex flex-col items-center justify-center py-16 gap-2 text-body-sm text-on-surface-variant">
                    <div className="animate-spin rounded-full h-5 w-5 border-2 border-t-transparent border-primary"></div>
                    <span>Cargando entregas...</span>
                  </div>
                ) : submissions.length === 0 ? (
                  <div className="text-center py-12 text-on-surface-variant bg-surface-container-low rounded-xl border border-surface-container-high flex flex-col items-center justify-center gap-1.5">
                    <span className="material-symbols-outlined text-surface-dim text-4xl">inbox</span>
                    <p className="text-body-sm font-semibold">Sin entregas registradas</p>
                    <p className="text-[11px] max-w-[200px]">Ningún estudiante ha entregado esta tarea en la base de datos todavía.</p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3 overflow-y-auto max-h-[48vh] pr-1">
                    {submissions.map(sub => {
                      const studentName = sub.estudiantes?.nombre || `DNI: ${sub.estudiante_id}`;
                      const submissionDate = new Date(sub.fecha_entrega).toLocaleDateString('es-PE', {
                        day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
                      });
                      const score = gradingScores[sub.id] ?? '';

                      return (
                        <div key={sub.id} className="p-3.5 bg-surface-container-low border border-surface-container-high rounded-xl flex flex-col gap-2 transition-all hover:border-surface-container-highest">
                          <div className="flex justify-between items-start gap-2">
                            <div>
                              <p className="text-body-sm font-bold text-on-surface leading-tight">{studentName}</p>
                              <span className="text-[10px] text-on-surface-variant">{submissionDate}</span>
                            </div>
                            <span className={`text-[10px] px-2 py-0.5 font-bold rounded-full border ${sub.estado === 'Calificado' ? 'bg-secondary-container/20 text-on-secondary-container border-secondary/20' : 'bg-tertiary-fixed text-on-tertiary-fixed-variant border-tertiary/20'}`}>
                              {sub.estado}
                            </span>
                          </div>
                          
                          <p className="text-body-sm text-on-surface-variant bg-surface-bright p-2.5 rounded-lg border border-surface-container-highest max-h-24 overflow-y-auto whitespace-pre-line leading-relaxed">
                            {sub.respuesta}
                          </p>

                          {sub.archivo_url && (
                            <div className="flex items-center justify-between bg-surface-bright border border-surface-container-highest p-2 rounded-lg gap-2">
                              <span className="text-[11px] font-semibold text-primary truncate flex items-center gap-1 min-w-0" title={sub.archivo_url.split('/').pop()}>
                                <span className="material-symbols-outlined text-[15px] shrink-0">attach_file</span>
                                <span className="truncate">{sub.archivo_url.split('/').pop()?.split('_').slice(1).join('_') || 'archivo_adjunto'}</span>
                              </span>
                              <a 
                                href={sub.archivo_url} 
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="text-label-sm font-bold text-primary hover:underline flex items-center gap-0.5 shrink-0"
                              >
                                <span className="material-symbols-outlined text-[14px]">download</span>
                                <span>Descargar</span>
                              </a>
                            </div>
                          )}

                          {/* Calificación input */}
                          <div className="flex items-center gap-2 border-t border-surface-container-high pt-2.5 mt-1">
                            <span className="text-[11px] font-bold text-on-surface-variant flex-1">Calificar Tarea (0-20):</span>
                            <input 
                              type="number" 
                              min={0}
                              max={20}
                              step={1}
                              className="w-12 px-1 py-1 border border-surface-container-highest rounded bg-surface-bright text-center text-body-sm font-bold focus:outline-none focus:border-primary text-on-surface"
                              value={score}
                              onChange={e => {
                                const val = parseFloat(e.target.value);
                                setGradingScores(prev => ({ ...prev, [sub.id]: isNaN(val) ? '' as any : val }));
                              }}
                            />
                            <button
                              onClick={() => handleSaveGrade(sub.id, gradingScores[sub.id])}
                              className="bg-primary text-on-primary hover:bg-surface-tint text-[11px] font-bold px-3 py-1.5 rounded-lg transition-all shadow-sm cursor-pointer shrink-0"
                            >
                              Guardar Nota
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
