"use client";

import { useEffect, useState, useRef } from 'react';
import { supabase } from '@/lib/supabase';

interface StudentSession {
  id: string; // DNI
  nombre: string;
  email: string;
  grado: string;
  seccion: string;
  role: string;
}

interface Task {
  id: string;
  titulo: string;
  descripcion: string;
  curso: string;
  grado_seccion: string;
  fecha_limite: string;
  estado: string; // Activa, Vencida, Borrador
  entregas: number;
  docente_id: string;
  archivo_url?: string | null;
}

interface TeacherRecord {
  id: string;
  nombre: string;
  cursos: string[];
}

interface LocalSubmission {
  submittedAt: string;
  response: string;
  fileName: string;
  fileUrl?: string;
  status: 'Entregado' | 'Calificado';
  calificacion?: number;
}

const statusStyle: Record<string, string> = {
  'Pendiente': 'bg-error-container text-on-error-container border border-error/20',
  'Entregado': 'bg-tertiary-fixed text-on-tertiary-fixed-variant border border-tertiary/20',
  'Calificado': 'bg-secondary-container/20 text-on-secondary-container border border-secondary/20',
};

export default function StudentTasksPage() {
  const [student, setStudent] = useState<StudentSession | null>(null);
  const [loading, setLoading] = useState(true);

  const [tasks, setTasks] = useState<Task[]>([]);
  const [teachers, setTeachers] = useState<TeacherRecord[]>([]);
  const [localSubmissions, setLocalSubmissions] = useState<Record<string, LocalSubmission>>({});
  
  const [activeTab, setActiveTab] = useState<'Todas' | 'Pendientes' | 'Entregadas' | 'Calificadas'>('Todas');

  // Modal states
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);

  // Form states
  const [responseForm, setResponseForm] = useState({
    response: '',
    fileName: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Delivery File States
  const [deliveryFile, setDeliveryFile] = useState<File | null>(null);
  const [deliveryFileName, setDeliveryFileName] = useState('');
  const deliveryFileInputRef = useRef<HTMLInputElement>(null);

  const uploadDeliveryToStorage = async (file: File): Promise<string> => {
    const timestamp = Date.now();
    const cleanName = file.name.replace(/[^a-zA-Z0-9.]/g, '_');
    const filePath = `deliveries/${student?.id || 'unknown'}_${timestamp}_${cleanName}`;
    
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

  const resetDeliveryState = () => {
    setDeliveryFile(null);
    setDeliveryFileName('');
    if (deliveryFileInputRef.current) {
      deliveryFileInputRef.current.value = '';
    }
  };

  const loadTasksData = async (studentUser: StudentSession) => {
    try {
      setLoading(true);

      // 1. Fetch tasks for student
      const { data: tasksData, error: tasksError } = await supabase
        .from('tareas')
        .select('*')
        .eq('estado', 'Activa')
        .order('fecha_limite', { ascending: true });
      if (tasksError) throw tasksError;

      // Robust matching helper
      const isTaskForStudent = (taskGradoSeccion: string, studentGrado: string, studentSeccion: string) => {
        if (!taskGradoSeccion) return false;
        const normalizeText = (text: string) => {
          return text
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[°º]/g, "")
            .replace(/\s+/g, "")
            .replace(/o|er|do|er|to/g, "");
        };
        const normTask = normalizeText(taskGradoSeccion);
        const normGrade = normalizeText(studentGrado);
        const normSection = normalizeText(studentSeccion);
        if (normTask.startsWith(normGrade)) {
          const sectionPart = normTask.substring(normGrade.length);
          const sections = sectionPart.split(/[^a-z0-9]/i);
          return sections.includes(normSection);
        }
        return false;
      };

      const filteredTasksData = (tasksData || []).filter(t => 
        isTaskForStudent(t.grado_seccion, studentUser.grado, studentUser.seccion)
      );

      setTasks(filteredTasksData);

      // 2. Fetch teachers
      const { data: teachersData, error: teachersError } = await supabase
        .from('docentes')
        .select('id, nombre, cursos');
      if (teachersError) throw teachersError;

      setTeachers(teachersData || []);

      // 3. Load submissions from database (with local cache as fallback)
      const submissionsMap: Record<string, LocalSubmission> = {};
      try {
        const { data: dbSubmissions, error: dbSubmissionsErr } = await supabase
          .from('entregas')
          .select('*')
          .eq('estudiante_id', studentUser.id);

        if (dbSubmissionsErr) throw dbSubmissionsErr;

        if (dbSubmissions) {
          dbSubmissions.forEach(sub => {
            submissionsMap[sub.tarea_id] = {
              submittedAt: sub.fecha_entrega,
              response: sub.respuesta,
              fileName: sub.archivo_url ? sub.archivo_url.split('/').pop()?.split('_').slice(1).join('_') || 'archivo_adjunto' : 'respuesta_tarea.pdf',
              fileUrl: sub.archivo_url || undefined,
              status: sub.estado as 'Entregado' | 'Calificado',
              calificacion: sub.calificacion !== null && sub.calificacion !== undefined ? Number(sub.calificacion) : undefined
            };
          });
        }
        setLocalSubmissions(submissionsMap);
      } catch (err) {
        console.warn('DB submissions query failed (table might not exist yet). Falling back to localStorage:', err);
        const submissionsKey = `submitted_tasks_${studentUser.id}`;
        const savedSubmissions = localStorage.getItem(submissionsKey);
        if (savedSubmissions) {
          setLocalSubmissions(JSON.parse(savedSubmissions));
        }
      }

    } catch (err) {
      console.error('Error cargando tareas del estudiante:', err);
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
          loadTasksData(parsed);
        } else {
          window.location.href = '/login';
        }
      } else {
        window.location.href = '/login';
      }
    } catch (err) {
      console.error('Error cargando sesión de estudiante en tareas:', err);
      window.location.href = '/login';
    }
  }, []);

  const getTeacherForTask = (course: string) => {
    const match = teachers.find(t => 
      t.cursos?.some((c: string) => {
        const cNorm = c.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        const courseNorm = course.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        return cNorm.includes(courseNorm) || courseNorm.includes(cNorm);
      })
    );
    return match ? `Prof. ${match.nombre.split(' ').slice(0, 2).join(' ')}` : 'Docente por asignar';
  };

  const handleOpenSubmit = (task: Task) => {
    setSelectedTask(task);
    setResponseForm({ response: '', fileName: '' });
    resetDeliveryState();
    setFormError('');
    setIsSubmitModalOpen(true);
  };

  const handleOpenView = (task: Task) => {
    setSelectedTask(task);
    setIsViewModalOpen(true);
  };

  const handleSubmitTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTask || !student) return;
    if (!responseForm.response) {
      setFormError('Por favor redacta una respuesta para la entrega.');
      return;
    }

    setSubmitting(true);
    setFormError('');

    try {
      // 1. Upload delivery file if selected
      let uploadedUrl = '';
      let finalFileName = responseForm.fileName.trim();
      
      if (deliveryFile) {
        uploadedUrl = await uploadDeliveryToStorage(deliveryFile);
        finalFileName = deliveryFile.name;
      } else if (!finalFileName) {
        finalFileName = 'respuesta_tarea.pdf';
      }

      // 2. Increment entregas count in database
      const { data: currentTask, error: selectErr } = await supabase
        .from('tareas')
        .select('entregas')
        .eq('id', selectedTask.id)
        .single();
      
      if (selectErr) throw selectErr;

      const newEntregas = (currentTask?.entregas || 0) + 1;

      const { error: updateErr } = await supabase
        .from('tareas')
        .update({ entregas: newEntregas })
        .eq('id', selectedTask.id);

      if (updateErr) throw updateErr;

      // 2.5. Save submission to Supabase table
      try {
        const { error: insertErr } = await supabase
          .from('entregas')
          .upsert([{
            tarea_id: selectedTask.id,
            estudiante_id: student.id,
            respuesta: responseForm.response.trim(),
            archivo_url: uploadedUrl || null,
            estado: 'Entregado',
            fecha_entrega: new Date().toISOString()
          }], { onConflict: 'tarea_id,estudiante_id' });

        if (insertErr) throw insertErr;
      } catch (dbErr) {
        console.warn('Could not save submission to DB table (table might not exist yet):', dbErr);
      }

      // 3. Save submission locally in localStorage
      const submissionsKey = `submitted_tasks_${student.id}`;
      const newSubmission: LocalSubmission = {
        submittedAt: new Date().toISOString(),
        response: responseForm.response.trim(),
        fileName: finalFileName,
        fileUrl: uploadedUrl || undefined,
        status: 'Entregado'
      };

      const updatedSubmissions = {
        ...localSubmissions,
        [selectedTask.id]: newSubmission
      };

      localStorage.setItem(submissionsKey, JSON.stringify(updatedSubmissions));
      setLocalSubmissions(updatedSubmissions);

      // Update local task list view counts
      setTasks(prev => prev.map(t => t.id === selectedTask.id ? { ...t, entregas: newEntregas } : t));

      setIsSubmitModalOpen(false);
      resetDeliveryState();
      alert('¡Tarea entregada con éxito!');

    } catch (err: any) {
      console.error('Error al entregar la tarea:', err);
      setFormError(err.message || 'Error al conectar con el servidor.');
    } finally {
      setSubmitting(false);
    }
  };

  // Filter and display tasks
  const enrichedTasks = tasks.map(t => {
    const submission = localSubmissions[t.id];
    let status: 'Pendiente' | 'Entregado' | 'Calificado' = 'Pendiente';
    
    if (submission) {
      status = submission.status;
    }

    // Check if the task deadline is past
    const today = new Date();
    today.setHours(0,0,0,0);
    const limitDate = new Date(t.fecha_limite + 'T00:00:00');
    const urgent = status === 'Pendiente' && (limitDate.getTime() - today.getTime()) <= 3600000 * 24;

    return {
      ...t,
      status,
      urgent,
      teacherName: getTeacherForTask(t.curso)
    };
  });

  const filteredTasks = enrichedTasks.filter(t => {
    if (activeTab === 'Pendientes') return t.status === 'Pendiente';
    if (activeTab === 'Entregadas') return t.status === 'Entregado';
    if (activeTab === 'Calificadas') return t.status === 'Calificado';
    return true; // 'Todas'
  });

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
        <p className="text-body-md text-on-surface-variant font-medium animate-pulse">Cargando tus tareas...</p>
      </div>
    );
  }

  if (!student) return null;

  return (
    <div className="flex flex-col gap-section-gap max-w-max-content-width w-full mx-auto animate-in fade-in duration-200">
      <div>
        <h2 className="text-headline-xl font-headline-xl text-on-surface">Mis Tareas</h2>
        <p className="text-body-md font-body-md text-on-surface-variant mt-1">Gestión de tus actividades y entregas académicas.</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 bg-surface-container rounded-xl w-fit">
        {(['Todas', 'Pendientes', 'Entregadas', 'Calificadas'] as const).map(tab => (
          <button 
            key={tab} 
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 rounded-lg text-label-md font-label-md transition-all ${activeTab === tab ? 'bg-surface-container-lowest shadow-sm text-on-surface' : 'text-on-surface-variant hover:text-on-surface'}`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Task list */}
      {filteredTasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-4 text-center bg-surface-container-lowest border border-surface-container-highest rounded-xl shadow-sm">
          <span className="material-symbols-outlined text-surface-dim text-6xl mb-3">task</span>
          <h3 className="text-headline-md font-headline-md text-on-surface">No hay tareas</h3>
          <p className="text-body-md text-on-surface-variant mt-1">No tienes tareas en esta categoría por el momento.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filteredTasks.map((t) => (
            <div key={t.id} className={`bg-surface-container-lowest rounded-lg border p-5 hover:shadow-md transition-shadow elevation-1 group ${t.urgent ? 'border-error/30' : 'border-surface-container-highest'}`}>
              <div className="flex flex-col sm:flex-row justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-label-sm font-label-sm ${statusStyle[t.status]}`}>{t.status}</span>
                    <span className="text-label-sm text-on-surface-variant bg-surface-container px-2 py-0.5 rounded-full">{t.curso}</span>
                    {t.urgent && (
                      <span className="text-label-sm text-error font-semibold flex items-center gap-0.5 animate-pulse">
                        <span className="material-symbols-outlined text-[14px]">priority_high</span>Urgente
                      </span>
                    )}
                  </div>
                  <h3 className="text-headline-md font-bold text-on-surface mb-1.5 leading-tight">{t.titulo}</h3>
                  <p className="text-body-sm text-on-surface-variant mb-3 line-clamp-3">{t.descripcion}</p>
                  <div className="flex flex-wrap gap-4 text-label-sm text-on-surface-variant">
                    <span className="flex items-center gap-1"><span className="material-symbols-outlined text-[14px]">school</span>{t.teacherName}</span>
                    <span className={`flex items-center gap-1 ${t.urgent ? 'text-error font-semibold' : ''}`}>
                      <span className="material-symbols-outlined text-[14px]">calendar_today</span>
                      Vence: {new Date(t.fecha_limite + 'T00:00:00').toLocaleDateString('es-PE', { day: 'numeric', month: 'long', year: 'numeric' })}
                    </span>
                  </div>
                </div>
                <div className="flex flex-col gap-2 items-end justify-start self-start sm:self-center">
                  {t.status === 'Pendiente' ? (
                    <button 
                      onClick={() => handleOpenSubmit(t)}
                      className="flex items-center gap-2 bg-primary text-on-primary px-4 py-2 rounded-lg text-label-md font-semibold hover:bg-surface-tint transition-all whitespace-nowrap cursor-pointer shadow-sm"
                    >
                      <span className="material-symbols-outlined text-[18px]">upload_file</span>
                      <span>Entregar</span>
                    </button>
                  ) : (
                    <button 
                      onClick={() => handleOpenView(t)}
                      className="flex items-center gap-2 border border-surface-container-highest px-4 py-2 rounded-lg text-label-md font-semibold text-on-surface-variant hover:bg-surface-container transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]">visibility</span>
                      <span>Ver entrega</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Submit Task Modal */}
      {isSubmitModalOpen && selectedTask && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center">
              <h3 className="text-headline-md font-headline-md text-on-surface">Entregar Tarea</h3>
              <button 
                onClick={() => setIsSubmitModalOpen(false)} 
                className="text-on-surface-variant hover:text-on-surface p-1 rounded-full hover:bg-surface-container transition-colors"
              >
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>
            
            <form onSubmit={handleSubmitTask} className="p-6 flex flex-col gap-4">
              {formError && (
                <div className="p-3 bg-error-container text-on-error-container rounded-lg text-body-sm flex items-start gap-2 border border-error/15">
                  <span className="material-symbols-outlined text-[18px]">error</span>
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <p className="text-label-sm font-semibold text-primary uppercase tracking-wide">{selectedTask.curso}</p>
                <h4 className="text-headline-md font-bold text-on-surface mb-2">{selectedTask.titulo}</h4>
                <div className="bg-surface-container-low rounded-xl p-4 border border-surface-container-high text-body-sm text-on-surface-variant">
                  <p className="font-semibold text-on-surface mb-1">Instrucciones:</p>
                  <p className="whitespace-pre-line">{selectedTask.descripcion}</p>
                </div>
                {selectedTask.archivo_url && (
                  <div className="mt-3 bg-primary/5 border border-primary/15 rounded-xl p-3 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-body-sm font-semibold text-primary min-w-0">
                      <span className="material-symbols-outlined text-[20px] shrink-0">description</span>
                      <span className="truncate" title={selectedTask.archivo_url.split('/').pop()?.split('_').slice(1).join('_')}>
                        {selectedTask.archivo_url.split('/').pop()?.split('_').slice(1).join('_') || 'Archivo de referencia'}
                      </span>
                    </div>
                    <a 
                      href={selectedTask.archivo_url} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5 bg-primary text-on-primary px-3.5 py-1.5 rounded-lg text-label-sm font-bold hover:bg-surface-tint transition-all shadow-sm cursor-pointer shrink-0 ml-2"
                    >
                      <span className="material-symbols-outlined text-[16px]">download</span>
                      <span>Descargar</span>
                    </a>
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-1.5 mt-2">
                <label className="text-label-sm font-semibold text-on-surface-variant">Tu Respuesta / Comentarios *</label>
                <textarea 
                  rows={4} 
                  required
                  placeholder="Redacta aquí tu respuesta o explicaciones para el docente..."
                  className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright resize-none"
                  value={responseForm.response}
                  onChange={e => setResponseForm(prev => ({ ...prev, response: e.target.value }))}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-label-sm font-semibold text-on-surface-variant">Adjuntar Archivo de Entrega (opcional)</label>
                <div className="flex items-center gap-3">
                  <input 
                    type="file" 
                    ref={deliveryFileInputRef}
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null;
                      setDeliveryFile(file);
                      setDeliveryFileName(file ? file.name : '');
                    }}
                    className="hidden"
                  />
                  <button 
                    type="button" 
                    onClick={() => deliveryFileInputRef.current?.click()}
                    className="flex items-center gap-2 border border-outline-variant px-4 py-2 rounded-lg text-label-md font-semibold text-on-surface hover:bg-surface-container-low transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[20px]">upload_file</span>
                    <span>{deliveryFileName ? 'Cambiar archivo' : 'Seleccionar archivo'}</span>
                  </button>
                  {deliveryFileName ? (
                    <span className="text-body-sm text-on-surface-variant font-medium truncate max-w-[200px]" title={deliveryFileName}>
                      {deliveryFileName}
                    </span>
                  ) : (
                    <span className="text-body-sm text-on-surface-variant/60 italic">Ningún archivo seleccionado</span>
                  )}
                </div>
                <p className="text-[11px] text-on-surface-variant italic pl-1 mt-1">Sube tu documento de entrega (PDF, Word, imagen, ZIP, etc.).</p>
              </div>

              <div className="flex justify-end gap-3 mt-4 border-t border-surface-container-high pt-4">
                <button 
                  type="button" 
                  onClick={() => setIsSubmitModalOpen(false)}
                  className="px-4 py-2 border border-outline-variant rounded-lg text-label-md font-semibold text-on-surface hover:bg-surface-container-low transition-colors"
                >
                  Cancelar
                </button>
                <button 
                  type="submit" 
                  disabled={submitting}
                  className="px-5 py-2 bg-primary text-on-primary rounded-lg hover:bg-surface-tint transition-colors text-label-md font-semibold disabled:opacity-50 flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  {submitting && <div className="animate-spin rounded-full h-4 w-4 border-2 border-t-transparent border-on-primary"></div>}
                  <span>{submitting ? 'Enviando...' : 'Enviar Entrega'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Delivery Details Modal */}
      {isViewModalOpen && selectedTask && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center">
              <h3 className="text-headline-md font-headline-md text-on-surface">Detalle de tu Entrega</h3>
              <button 
                onClick={() => setIsViewModalOpen(false)} 
                className="text-on-surface-variant hover:text-on-surface p-1 rounded-full hover:bg-surface-container transition-colors"
              >
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>
            
            <div className="p-6 flex flex-col gap-4">
              <div>
                <span className="text-label-sm font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-full">{selectedTask.curso}</span>
                <h4 className="text-headline-md font-bold text-on-surface mt-2 mb-1">{selectedTask.titulo}</h4>
                <p className="text-label-sm text-on-surface-variant">
                  Docente: {getTeacherForTask(selectedTask.curso)}
                </p>
                {selectedTask.archivo_url && (
                  <div className="mt-3 bg-primary/5 border border-primary/15 rounded-xl p-3 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-body-sm font-semibold text-primary min-w-0">
                      <span className="material-symbols-outlined text-[20px] shrink-0">description</span>
                      <span className="truncate" title={selectedTask.archivo_url.split('/').pop()?.split('_').slice(1).join('_')}>
                        {selectedTask.archivo_url.split('/').pop()?.split('_').slice(1).join('_') || 'Archivo de referencia'}
                      </span>
                    </div>
                    <a 
                      href={selectedTask.archivo_url} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5 bg-primary text-on-primary px-3 py-1 rounded-lg text-label-sm font-bold hover:bg-surface-tint transition-all shadow-sm cursor-pointer shrink-0 ml-2"
                    >
                      <span className="material-symbols-outlined text-[16px]">download</span>
                      <span>Descargar</span>
                    </a>
                  </div>
                )}
              </div>

              {localSubmissions[selectedTask.id] && (
                <div className="space-y-4">
                  <div className="bg-surface-container-low rounded-xl p-4 border border-surface-container-high">
                    <p className="text-label-sm font-bold text-on-surface mb-1">Tu Respuesta Enviada:</p>
                    <p className="text-body-sm text-on-surface whitespace-pre-line bg-surface-bright p-3 rounded-lg border border-surface-container-highest shadow-inner">
                      {localSubmissions[selectedTask.id].response}
                    </p>
                  </div>

                  <div className="flex flex-col gap-2.5 text-body-sm">
                    <div className="flex justify-between py-1.5 border-b border-surface-container-high">
                      <span className="text-on-surface-variant font-medium">Fecha de Entrega</span>
                      <span className="text-on-surface font-semibold">
                        {new Date(localSubmissions[selectedTask.id].submittedAt).toLocaleDateString('es-PE', {
                          day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit'
                        })}
                      </span>
                    </div>

                    <div className="flex justify-between items-center py-1.5 border-b border-surface-container-high">
                      <span className="text-on-surface-variant font-medium">Archivo Adjunto</span>
                      {localSubmissions[selectedTask.id].fileUrl ? (
                        <a 
                          href={localSubmissions[selectedTask.id].fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary font-mono text-[12px] font-semibold bg-primary/5 px-2 py-0.5 rounded flex items-center gap-1 border border-primary/10 hover:underline"
                        >
                          <span className="material-symbols-outlined text-[14px]">attach_file</span>
                          {localSubmissions[selectedTask.id].fileName}
                        </a>
                      ) : (
                        <span className="text-primary font-mono text-[12px] font-semibold bg-primary/5 px-2 py-0.5 rounded flex items-center gap-1 border border-primary/10">
                          <span className="material-symbols-outlined text-[14px]">attach_file</span>
                          {localSubmissions[selectedTask.id].fileName}
                        </span>
                      )}
                    </div>

                    <div className="flex justify-between items-center py-1.5">
                      <span className="text-on-surface-variant font-medium">Estado de la Tarea</span>
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-label-sm font-semibold border ${statusStyle[localSubmissions[selectedTask.id].status]}`}>
                        {localSubmissions[selectedTask.id].status}
                      </span>
                    </div>

                    {localSubmissions[selectedTask.id].calificacion !== undefined && (
                      <div className="flex justify-between items-center py-2 bg-secondary-container/10 border border-secondary/20 rounded-xl p-4 mt-2">
                        <span className="text-on-secondary-container font-semibold">Calificación Obtenida</span>
                        <span className="text-headline-md font-bold text-secondary">{localSubmissions[selectedTask.id].calificacion} / 20</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-3 mt-2 border-t border-surface-container-high pt-4">
                <button 
                  onClick={() => setIsViewModalOpen(false)}
                  className="px-5 py-2 bg-primary text-on-primary rounded-lg hover:bg-surface-tint transition-colors text-label-md font-semibold shadow-sm cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
