"use client";

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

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
}

const taskStatus: Record<string, string> = {
  'Activa': 'bg-secondary-container/20 text-on-secondary-container',
  'Vencida': 'bg-error-container text-on-error-container',
  'Borrador': 'bg-surface-container text-on-surface-variant',
};

const CURSOS = [
  'Ingles',
  'Comunicación',
  'Matemáticas',
  'Arte y cultura',
  'Desarrollo personal y civica',
  'Educación para el trabajo',
  'Ciencia y tecnología',
  'Ciencias Sociales',
  'Religion'
];
const GRADOS_SECCIONES = ['1°A', '1°B', '2°A', '2°B', '3°A', '3°B', '4°A', '4°B', '5°A', '5°B'];
const EMPTY_FORM = { titulo: '', descripcion: '', curso: 'Matemática', grado_seccion: '1°A', fecha_limite: '', estado: 'Activa', total_estudiantes: 30 };

export default function TasksPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal states
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);

  // Form
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [formSubmitting, setFormSubmitting] = useState(false);

  const loadTasks = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase.from('tareas').select('*').order('fecha_limite', { ascending: true });
      if (error) throw error;
      if (data) setTasks(data);
    } catch (err) {
      console.error('Error cargando tareas:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadTasks(); }, []);

  const activeTasks = tasks.filter(t => t.estado === 'Activa').length;
  const totalStudentsSum = tasks.reduce((sum, t) => sum + (t.total_estudiantes || 0), 0);
  const totalSubmissionsSum = tasks.reduce((sum, t) => sum + (t.entregas || 0), 0);
  const pendingSubmissions = Math.max(0, totalStudentsSum - totalSubmissionsSum);
  const completionRate = totalStudentsSum > 0 ? Math.round((totalSubmissionsSum / totalStudentsSum) * 100) : 0;

  const getWeekRange = () => {
    const today = new Date();
    const day = today.getDay();
    const diff = today.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(today); monday.setDate(diff); monday.setHours(0, 0, 0, 0);
    const sunday = new Date(monday); sunday.setDate(monday.getDate() + 6); sunday.setHours(23, 59, 59, 999);
    return { monday, sunday };
  };
  const { monday, sunday } = getWeekRange();
  const thisWeekTasks = tasks.filter(t => { const d = new Date(t.fecha_limite); return d >= monday && d <= sunday; }).length;

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.titulo || !form.fecha_limite) { setFormError('Completa todos los campos obligatorios.'); return; }
    setFormSubmitting(true); setFormError('');
    try {
      const { error } = await supabase.from('tareas').insert([{ ...form, entregas: 0 }]);
      if (error) throw error;
      await loadTasks();
      setIsCreateOpen(false);
      setForm(EMPTY_FORM);
    } catch (err: any) {
      setFormError(err.message || 'Error al crear la tarea.');
    } finally {
      setFormSubmitting(false);
    }
  };

  const openEdit = (t: Task) => {
    setSelectedTask(t);
    setForm({ titulo: t.titulo, descripcion: t.descripcion || '', curso: t.curso, grado_seccion: t.grado_seccion, fecha_limite: t.fecha_limite, estado: t.estado, total_estudiantes: t.total_estudiantes });
    setFormError('');
    setIsEditOpen(true);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTask || !form.titulo) { setFormError('El título es obligatorio.'); return; }
    setFormSubmitting(true); setFormError('');
    try {
      const { error } = await supabase.from('tareas').update({ ...form }).eq('id', selectedTask.id);
      if (error) throw error;
      await loadTasks();
      setIsEditOpen(false);
    } catch (err: any) {
      setFormError(err.message || 'Error al actualizar la tarea.');
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleDelete = async (id: string, titulo: string) => {
    if (!confirm(`¿Eliminar la tarea "${titulo}"?`)) return;
    try {
      const { error } = await supabase.from('tareas').delete().eq('id', id);
      if (error) throw error;
      setTasks(prev => prev.filter(t => t.id !== id));
    } catch {
      alert('Error al eliminar la tarea.');
    }
  };

  const TaskForm = ({ isEdit }: { isEdit?: boolean }) => (
    <form onSubmit={isEdit ? handleEditSubmit : handleCreateSubmit} className="p-6 flex flex-col gap-4">
      {formError && (
        <div className="p-3 bg-error-container text-on-error-container rounded-lg text-body-sm flex items-start gap-2">
          <span className="material-symbols-outlined text-[18px]">error</span><span>{formError}</span>
        </div>
      )}
      <div className="flex flex-col gap-1.5">
        <label className="text-label-sm font-label-sm text-on-surface-variant">Título *</label>
        <input type="text" className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright"
          placeholder="Ej: Ejercicios de Derivadas – Capítulo 5" value={form.titulo} onChange={e => setForm(p => ({ ...p, titulo: e.target.value }))} required />
      </div>
      <div className="flex flex-col gap-1.5">
        <label className="text-label-sm font-label-sm text-on-surface-variant">Descripción</label>
        <textarea rows={3} className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright resize-none"
          placeholder="Instrucciones o descripción de la tarea..." value={form.descripcion} onChange={e => setForm(p => ({ ...p, descripcion: e.target.value }))} />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5">
          <label className="text-label-sm font-label-sm text-on-surface-variant">Curso *</label>
          <div className="relative">
            <select className="appearance-none w-full px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer"
              value={form.curso} onChange={e => setForm(p => ({ ...p, curso: e.target.value }))}>
              {CURSOS.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">arrow_drop_down</span>
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-label-sm font-label-sm text-on-surface-variant">Grado y Sección *</label>
          <div className="relative">
            <select className="appearance-none w-full px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer"
              value={form.grado_seccion} onChange={e => setForm(p => ({ ...p, grado_seccion: e.target.value }))}>
              {GRADOS_SECCIONES.map(g => <option key={g} value={g}>{g}</option>)}
            </select>
            <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">arrow_drop_down</span>
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-label-sm font-label-sm text-on-surface-variant">Fecha Límite *</label>
          <input type="date" className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright"
            value={form.fecha_limite} onChange={e => setForm(p => ({ ...p, fecha_limite: e.target.value }))} required />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-label-sm font-label-sm text-on-surface-variant">Total Estudiantes</label>
          <input type="number" min={1} className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright"
            value={form.total_estudiantes} onChange={e => setForm(p => ({ ...p, total_estudiantes: Number(e.target.value) }))} />
        </div>
        <div className="flex flex-col gap-1.5 col-span-2">
          <label className="text-label-sm font-label-sm text-on-surface-variant">Estado</label>
          <div className="relative">
            <select className="appearance-none w-full px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer"
              value={form.estado} onChange={e => setForm(p => ({ ...p, estado: e.target.value }))}>
              <option value="Activa">Activa</option>
              <option value="Borrador">Borrador</option>
              <option value="Vencida">Vencida</option>
            </select>
            <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">arrow_drop_down</span>
          </div>
        </div>
      </div>
      <div className="flex justify-end gap-3 mt-2">
        <button type="button" onClick={() => isEdit ? setIsEditOpen(false) : setIsCreateOpen(false)}
          className="px-4 py-2 border border-outline-variant rounded-lg text-label-md font-label-md text-on-surface hover:bg-surface-container-low transition-colors">Cancelar</button>
        <button type="submit" disabled={formSubmitting}
          className="px-4 py-2 bg-primary text-on-primary rounded-lg hover:bg-surface-tint transition-colors text-label-md font-label-md disabled:opacity-50 flex items-center gap-1.5">
          {formSubmitting && <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-on-primary"></div>}
          {formSubmitting ? 'Guardando...' : isEdit ? 'Guardar Cambios' : 'Publicar Tarea'}
        </button>
      </div>
    </form>
  );

  return (
    <div className="flex flex-col gap-section-gap max-w-max-content-width w-full mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-headline-xl font-headline-xl text-on-surface">Publicación de Tareas</h2>
          <p className="text-body-md font-body-md text-on-surface-variant mt-1">Gestión centralizada de tareas y actividades académicas.</p>
        </div>
        <button onClick={() => { setForm(EMPTY_FORM); setFormError(''); setIsCreateOpen(true); }}
          className="flex items-center gap-2 bg-primary text-on-primary px-4 py-2 rounded-DEFAULT text-label-md font-label-md hover:bg-surface-tint transition-colors shadow-sm">
          <span className="material-symbols-outlined text-[18px]">add</span>Nueva Tarea
        </button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-gutter">
        {[
          { label: 'Tareas Activas', value: loading ? '...' : activeTasks.toString(), icon: 'assignment', color: 'text-primary' },
          { label: 'Entregas Pendientes', value: loading ? '...' : pendingSubmissions.toString(), icon: 'pending', color: 'text-error' },
          { label: 'Completadas', value: loading ? '...' : `${completionRate}%`, icon: 'task_alt', color: 'text-secondary' },
          { label: 'Esta Semana', value: loading ? '...' : thisWeekTasks.toString(), icon: 'calendar_today', color: 'text-tertiary' },
        ].map(k => (
          <div key={k.label} className="bg-surface-container-lowest rounded-lg p-4 border border-surface-container-highest elevation-1">
            <div className="flex justify-between mb-2">
              <span className="text-label-sm font-label-sm text-on-surface-variant">{k.label}</span>
              <span className={`material-symbols-outlined text-[20px] ${k.color}`} style={{ fontVariationSettings: "'FILL' 1" }}>{k.icon}</span>
            </div>
            <span className={`text-headline-xl font-headline-xl ${k.color}`}>{k.value}</span>
          </div>
        ))}
      </div>

      {/* Task cards */}
      {loading ? (
        <div className="flex items-center justify-center p-12">
          <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary"></div>
          <span className="ml-3 text-body-md text-on-surface-variant">Cargando tareas...</span>
        </div>
      ) : tasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-12 text-center bg-surface-container-lowest border border-surface-container-highest rounded-lg shadow-sm">
          <span className="material-symbols-outlined text-surface-dim text-6xl mb-3">assignment_turned_in</span>
          <h3 className="text-headline-md font-headline-md text-on-surface">No hay tareas publicadas</h3>
          <p className="text-body-md text-on-surface-variant mt-1">Comienza creando una nueva tarea para los alumnos.</p>
          <button onClick={() => { setForm(EMPTY_FORM); setFormError(''); setIsCreateOpen(true); }}
            className="mt-4 flex items-center gap-2 bg-primary text-on-primary px-4 py-2 rounded-DEFAULT text-label-md font-label-md hover:bg-surface-tint transition-colors">
            <span className="material-symbols-outlined text-[18px]">add</span>Crear primera tarea
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-gutter">
          {tasks.map((task) => {
            const pct = task.total_estudiantes > 0 ? Math.round((task.entregas / task.total_estudiantes) * 100) : 0;
            const [year, month, day] = task.fecha_limite.split('-').map(Number);
            const localDueDate = new Date(year, month - 1, day);
            const dateLabel = localDueDate.toLocaleDateString('es-PE', { day: 'numeric', month: 'long', year: 'numeric' });
            return (
              <div key={task.id} className="bg-surface-container-lowest rounded-lg border border-surface-container-highest p-5 hover:shadow-md transition-shadow elevation-1 group">
                <div className="flex flex-col sm:flex-row justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-label-sm font-label-sm ${taskStatus[task.estado] || 'bg-surface-container text-on-surface-variant'}`}>{task.estado}</span>
                      <span className="text-label-sm font-label-sm text-on-surface-variant bg-surface-container px-2 py-0.5 rounded-full">{task.curso}</span>
                      <span className="text-label-sm font-label-sm text-on-surface-variant bg-tertiary-fixed/50 px-2 py-0.5 rounded-full">{task.grado_seccion}</span>
                    </div>
                    <h3 className="text-headline-md font-headline-md text-on-surface mb-1">{task.titulo}</h3>
                    {task.descripcion && <p className="text-body-sm text-on-surface-variant mb-2 line-clamp-2">{task.descripcion}</p>}
                    <div className="flex items-center gap-1 text-body-sm text-on-surface-variant">
                      <span className="material-symbols-outlined text-[16px]">calendar_today</span>
                      Vence: {dateLabel}
                    </div>
                  </div>
                  <div className="flex flex-col items-end justify-between gap-2 min-w-[160px]">
                    <div className="text-right">
                      <p className="text-label-sm font-label-sm text-on-surface-variant">Entregas</p>
                      <p className="text-headline-md font-headline-md text-on-surface">{task.entregas}<span className="text-body-sm text-on-surface-variant">/{task.total_estudiantes}</span></p>
                    </div>
                    <div className="w-full">
                      <div className="flex justify-between text-label-sm text-on-surface-variant mb-1">
                        <span>Completado</span><span>{pct}%</span>
                      </div>
                      <div className="h-1.5 bg-surface-container-highest rounded-full overflow-hidden">
                        <div className={`h-full rounded-full ${pct === 100 ? 'bg-secondary' : pct > 50 ? 'bg-tertiary' : 'bg-primary'}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                    <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => { setSelectedTask(task); setIsViewOpen(true); }}
                        className="p-1.5 text-on-surface-variant hover:text-tertiary hover:bg-surface-container rounded transition-colors" title="Ver">
                        <span className="material-symbols-outlined text-[18px]">visibility</span>
                      </button>
                      <button onClick={() => openEdit(task)}
                        className="p-1.5 text-on-surface-variant hover:text-primary hover:bg-surface-container rounded transition-colors" title="Editar">
                        <span className="material-symbols-outlined text-[18px]">edit</span>
                      </button>
                      <button onClick={() => handleDelete(task.id, task.titulo)}
                        className="p-1.5 text-on-surface-variant hover:text-error hover:bg-error-container rounded transition-colors" title="Eliminar">
                        <span className="material-symbols-outlined text-[18px]">delete</span>
                      </button>
                    </div>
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
            <div className="p-6 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center sticky top-0">
              <h3 className="text-headline-md font-headline-md text-on-surface">Nueva Tarea</h3>
              <button onClick={() => setIsCreateOpen(false)} className="text-on-surface-variant hover:text-on-surface p-1 rounded-full hover:bg-surface-container transition-colors">
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>
            <TaskForm />
          </div>
        </div>
      )}

      {/* View Modal */}
      {isViewOpen && selectedTask && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-md shadow-2xl">
            <div className="p-6 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center">
              <h3 className="text-headline-md font-headline-md text-on-surface">Detalle de Tarea</h3>
              <button onClick={() => setIsViewOpen(false)} className="text-on-surface-variant hover:text-on-surface p-1 rounded-full hover:bg-surface-container transition-colors">
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>
            <div className="p-6 flex flex-col gap-4">
              <div className="flex flex-wrap gap-2">
                <span className={`px-2 py-0.5 rounded-full text-label-sm font-label-sm ${taskStatus[selectedTask.estado]}`}>{selectedTask.estado}</span>
                <span className="text-label-sm text-on-surface-variant bg-surface-container px-2 py-0.5 rounded-full">{selectedTask.curso}</span>
                <span className="text-label-sm text-tertiary bg-tertiary-fixed/50 px-2 py-0.5 rounded-full">{selectedTask.grado_seccion}</span>
              </div>
              <h4 className="text-headline-md font-semibold text-on-surface">{selectedTask.titulo}</h4>
              {selectedTask.descripcion && <p className="text-body-sm text-on-surface-variant">{selectedTask.descripcion}</p>}
              <div className="border-t border-surface-container-highest pt-4 space-y-2 text-body-sm">
                {[
                  { label: 'Fecha Límite', value: selectedTask.fecha_limite },
                  { label: 'Entregas', value: `${selectedTask.entregas} / ${selectedTask.total_estudiantes}` },
                  { label: 'Completado', value: `${selectedTask.total_estudiantes > 0 ? Math.round((selectedTask.entregas / selectedTask.total_estudiantes) * 100) : 0}%` },
                ].map(r => (
                  <div key={r.label} className="flex justify-between border-b border-surface-container-high last:border-none py-1">
                    <span className="text-on-surface-variant">{r.label}</span>
                    <span className="text-on-surface font-medium">{r.value}</span>
                  </div>
                ))}
              </div>
              <div className="flex justify-end gap-3 mt-2">
                <button onClick={() => { setIsViewOpen(false); openEdit(selectedTask); }}
                  className="px-4 py-2 border border-outline-variant rounded-lg text-label-md font-label-md text-on-surface hover:bg-surface-container-low flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px]">edit</span>Editar
                </button>
                <button onClick={() => setIsViewOpen(false)}
                  className="px-4 py-2 bg-primary text-on-primary rounded-lg hover:bg-surface-tint transition-colors text-label-md font-label-md">Cerrar</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {isEditOpen && selectedTask && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center sticky top-0">
              <h3 className="text-headline-md font-headline-md text-on-surface">Editar Tarea</h3>
              <button onClick={() => setIsEditOpen(false)} className="text-on-surface-variant hover:text-on-surface p-1 rounded-full hover:bg-surface-container transition-colors">
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>
            <TaskForm isEdit />
          </div>
        </div>
      )}
    </div>
  );
}
