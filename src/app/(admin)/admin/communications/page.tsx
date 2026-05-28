"use client";

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

interface Notice {
  id: string;
  titulo: string;
  contenido: string;
  categoria: string;
  destinatarios: string;
  prioridad: string;
  vistas: number;
  fecha: string;
}

const priorityStyle: Record<string, string> = {
  'Alta': 'bg-error-container text-on-error-container',
  'Media': 'bg-tertiary-fixed text-on-tertiary-fixed-variant',
  'Baja': 'bg-surface-container text-on-surface-variant',
};

const categoryStyle: Record<string, string> = {
  'Académico': 'bg-tertiary-fixed/50 text-tertiary',
  'Administrativo': 'bg-primary-fixed/50 text-primary',
  'Evento': 'bg-secondary-fixed/50 text-secondary',
};

const EMPTY_FORM = { titulo: '', contenido: '', categoria: 'Académico', destinatarios: 'Todos', prioridad: 'Media', fecha: new Date().toISOString().split('T')[0] };

export default function CommunicationsPage() {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [totalPeople, setTotalPeople] = useState(413);
  const [loading, setLoading] = useState(true);

  // Modal states
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [selectedNotice, setSelectedNotice] = useState<Notice | null>(null);

  // Form
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [formSubmitting, setFormSubmitting] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase.from('comunicados').select('*').order('fecha', { ascending: false });
      if (error) throw error;
      if (data) setNotices(data);

      const { count: sc } = await supabase.from('estudiantes').select('*', { count: 'exact', head: true });
      const { count: tc } = await supabase.from('docentes').select('*', { count: 'exact', head: true });
      if (sc !== null && tc !== null) setTotalPeople(sc + tc);
    } catch (err) {
      console.error('Error cargando comunicados:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  const totalPublished = notices.length;
  const totalViews = notices.reduce((sum, n) => sum + (n.vistas || 0), 0);
  const oneWeekAgo = new Date(); oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
  const thisWeekNotices = notices.filter(n => new Date(n.fecha) >= oneWeekAgo).length;

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.titulo || !form.categoria || !form.destinatarios) {
      setFormError('Completa todos los campos obligatorios.');
      return;
    }
    setFormSubmitting(true); setFormError('');
    try {
      const { error } = await supabase.from('comunicados').insert([{ ...form, vistas: 0 }]);
      if (error) throw error;
      await loadData();
      setIsCreateOpen(false);
      setForm(EMPTY_FORM);
    } catch (err: any) {
      setFormError(err.message || 'Error al publicar el comunicado.');
    } finally {
      setFormSubmitting(false);
    }
  };

  const openEdit = (n: Notice) => {
    setSelectedNotice(n);
    setForm({ titulo: n.titulo, contenido: n.contenido || '', categoria: n.categoria, destinatarios: n.destinatarios, prioridad: n.prioridad, fecha: n.fecha });
    setFormError('');
    setIsEditOpen(true);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedNotice || !form.titulo) { setFormError('El título es obligatorio.'); return; }
    setFormSubmitting(true); setFormError('');
    try {
      const { error } = await supabase.from('comunicados').update({ ...form }).eq('id', selectedNotice.id);
      if (error) throw error;
      await loadData();
      setIsEditOpen(false);
    } catch (err: any) {
      setFormError(err.message || 'Error al actualizar el comunicado.');
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleDelete = async (id: string, titulo: string) => {
    if (!confirm(`¿Eliminar el comunicado "${titulo}"?`)) return;
    try {
      const { error } = await supabase.from('comunicados').delete().eq('id', id);
      if (error) throw error;
      setNotices(prev => prev.filter(n => n.id !== id));
    } catch {
      alert('Error al eliminar el comunicado.');
    }
  };

  const NoticeForm = ({ isEdit }: { isEdit?: boolean }) => (
    <form onSubmit={isEdit ? handleEditSubmit : handleCreateSubmit} className="p-6 flex flex-col gap-4">
      {formError && (
        <div className="p-3 bg-error-container text-on-error-container rounded-lg text-body-sm flex items-start gap-2">
          <span className="material-symbols-outlined text-[18px]">error</span><span>{formError}</span>
        </div>
      )}
      <div className="flex flex-col gap-1.5">
        <label className="text-label-sm font-label-sm text-on-surface-variant">Título *</label>
        <input type="text" className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright"
          placeholder="Ej: Cronograma de Exámenes Finales" value={form.titulo} onChange={e => setForm(p => ({ ...p, titulo: e.target.value }))} required />
      </div>
      <div className="flex flex-col gap-1.5">
        <label className="text-label-sm font-label-sm text-on-surface-variant">Contenido</label>
        <textarea rows={4} className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright resize-none"
          placeholder="Describe el comunicado en detalle..." value={form.contenido} onChange={e => setForm(p => ({ ...p, contenido: e.target.value }))} />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5">
          <label className="text-label-sm font-label-sm text-on-surface-variant">Categoría *</label>
          <div className="relative">
            <select className="appearance-none w-full px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer"
              value={form.categoria} onChange={e => setForm(p => ({ ...p, categoria: e.target.value }))}>
              <option value="Académico">Académico</option>
              <option value="Administrativo">Administrativo</option>
              <option value="Evento">Evento</option>
            </select>
            <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">arrow_drop_down</span>
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-label-sm font-label-sm text-on-surface-variant">Prioridad</label>
          <div className="relative">
            <select className="appearance-none w-full px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer"
              value={form.prioridad} onChange={e => setForm(p => ({ ...p, prioridad: e.target.value }))}>
              <option value="Alta">Alta</option>
              <option value="Media">Media</option>
              <option value="Baja">Baja</option>
            </select>
            <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">arrow_drop_down</span>
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-label-sm font-label-sm text-on-surface-variant">Destinatarios *</label>
          <div className="relative">
            <select className="appearance-none w-full px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer"
              value={form.destinatarios} onChange={e => setForm(p => ({ ...p, destinatarios: e.target.value }))}>
              <option value="Todos">Todos</option>
              <option value="Estudiantes">Solo Estudiantes</option>
              <option value="Docentes">Solo Docentes</option>
              <option value="Padres de Familia">Padres de Familia</option>
            </select>
            <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">arrow_drop_down</span>
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-label-sm font-label-sm text-on-surface-variant">Fecha *</label>
          <input type="date" className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright"
            value={form.fecha} onChange={e => setForm(p => ({ ...p, fecha: e.target.value }))} required />
        </div>
      </div>
      <div className="flex justify-end gap-3 mt-2">
        <button type="button" onClick={() => isEdit ? setIsEditOpen(false) : setIsCreateOpen(false)}
          className="px-4 py-2 border border-outline-variant rounded-lg text-label-md font-label-md text-on-surface hover:bg-surface-container-low transition-colors">Cancelar</button>
        <button type="submit" disabled={formSubmitting}
          className="px-4 py-2 bg-primary text-on-primary rounded-lg hover:bg-surface-tint transition-colors text-label-md font-label-md disabled:opacity-50 flex items-center gap-1.5">
          {formSubmitting && <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-on-primary"></div>}
          {formSubmitting ? 'Guardando...' : isEdit ? 'Guardar Cambios' : 'Publicar Comunicado'}
        </button>
      </div>
    </form>
  );

  return (
    <div className="flex flex-col gap-section-gap max-w-max-content-width w-full mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-headline-xl font-headline-xl text-on-surface">Panel de Comunicados</h2>
          <p className="text-body-md font-body-md text-on-surface-variant mt-1">Gestión y publicación de comunicados institucionales.</p>
        </div>
        <button onClick={() => { setForm(EMPTY_FORM); setFormError(''); setIsCreateOpen(true); }}
          className="flex items-center gap-2 bg-primary text-on-primary px-4 py-2 rounded-DEFAULT text-label-md font-label-md hover:bg-surface-tint transition-colors shadow-sm">
          <span className="material-symbols-outlined text-[18px]">add</span>Nuevo Comunicado
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-gutter">
        {[
          { label: 'Publicados', value: loading ? '...' : totalPublished.toString(), icon: 'campaign', color: 'text-primary' },
          { label: 'Esta Semana', value: loading ? '...' : thisWeekNotices.toString(), icon: 'calendar_today', color: 'text-tertiary' },
          { label: 'Total Vistas', value: loading ? '...' : totalViews.toLocaleString('es-PE'), icon: 'visibility', color: 'text-secondary' },
          { label: 'Destinatarios', value: loading ? '...' : `${totalPeople}+`, icon: 'groups', color: 'text-tertiary' },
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

      {/* Notice cards */}
      {loading ? (
        <div className="flex items-center justify-center p-12">
          <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary"></div>
          <span className="ml-3 text-body-md text-on-surface-variant">Cargando comunicados...</span>
        </div>
      ) : notices.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-12 text-center bg-surface-container-lowest border border-surface-container-highest rounded-lg shadow-sm">
          <span className="material-symbols-outlined text-surface-dim text-6xl mb-3">campaign</span>
          <h3 className="text-headline-md font-headline-md text-on-surface">No hay comunicados publicados</h3>
          <p className="text-body-md text-on-surface-variant mt-1">Sé el primero en publicar un comunicado institucional.</p>
          <button onClick={() => { setForm(EMPTY_FORM); setFormError(''); setIsCreateOpen(true); }}
            className="mt-4 flex items-center gap-2 bg-primary text-on-primary px-4 py-2 rounded-DEFAULT text-label-md font-label-md hover:bg-surface-tint transition-colors">
            <span className="material-symbols-outlined text-[18px]">add</span>Crear primer comunicado
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {notices.map((n) => {
            const [year, month, day] = n.fecha.split('-').map(Number);
            const localDate = new Date(year, month - 1, day);
            const dateLabel = localDate.toLocaleDateString('es-PE', { day: 'numeric', month: 'long', year: 'numeric' });
            return (
              <div key={n.id} className="bg-surface-container-lowest rounded-lg border border-surface-container-highest p-5 hover:shadow-md transition-shadow elevation-1 group">
                <div className="flex flex-col sm:flex-row justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-label-sm font-label-sm ${priorityStyle[n.prioridad] || 'bg-surface-container'}`}>
                        {n.prioridad === 'Alta' && <span className="material-symbols-outlined text-[12px] mr-1">priority_high</span>}
                        {n.prioridad}
                      </span>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-label-sm font-label-sm ${categoryStyle[n.categoria] || 'bg-surface-container'}`}>{n.categoria}</span>
                    </div>
                    <h3 className="text-headline-md font-headline-md text-on-surface mb-2">{n.titulo}</h3>
                    {n.contenido && <p className="text-body-sm text-on-surface-variant mb-3 whitespace-pre-line line-clamp-3">{n.contenido}</p>}
                    <div className="flex flex-wrap gap-4 text-label-sm text-on-surface-variant">
                      <span className="flex items-center gap-1"><span className="material-symbols-outlined text-[14px]">groups</span>{n.destinatarios}</span>
                      <span className="flex items-center gap-1"><span className="material-symbols-outlined text-[14px]">calendar_today</span>{dateLabel}</span>
                      <span className="flex items-center gap-1"><span className="material-symbols-outlined text-[14px]">visibility</span>{n.vistas} vistas</span>
                    </div>
                  </div>
                  <div className="flex gap-2 items-start opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onClick={() => { setSelectedNotice(n); setIsViewOpen(true); }}
                      className="p-2 text-on-surface-variant hover:text-tertiary hover:bg-surface-container rounded transition-colors" title="Ver">
                      <span className="material-symbols-outlined text-[18px]">visibility</span>
                    </button>
                    <button onClick={() => openEdit(n)}
                      className="p-2 text-on-surface-variant hover:text-primary hover:bg-surface-container rounded transition-colors" title="Editar">
                      <span className="material-symbols-outlined text-[18px]">edit</span>
                    </button>
                    <button onClick={() => handleDelete(n.id, n.titulo)}
                      className="p-2 text-on-surface-variant hover:text-error hover:bg-error-container rounded transition-colors" title="Eliminar">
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
            <div className="p-6 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center sticky top-0">
              <h3 className="text-headline-md font-headline-md text-on-surface">Nuevo Comunicado</h3>
              <button onClick={() => setIsCreateOpen(false)} className="text-on-surface-variant hover:text-on-surface p-1 rounded-full hover:bg-surface-container transition-colors">
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>
            <NoticeForm />
          </div>
        </div>
      )}

      {/* View Modal */}
      {isViewOpen && selectedNotice && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-md shadow-2xl">
            <div className="p-6 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center">
              <h3 className="text-headline-md font-headline-md text-on-surface">Detalle del Comunicado</h3>
              <button onClick={() => setIsViewOpen(false)} className="text-on-surface-variant hover:text-on-surface p-1 rounded-full hover:bg-surface-container transition-colors">
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>
            <div className="p-6 flex flex-col gap-4">
              <div className="flex flex-wrap gap-2">
                <span className={`px-2 py-0.5 rounded-full text-label-sm font-label-sm ${priorityStyle[selectedNotice.prioridad]}`}>{selectedNotice.prioridad}</span>
                <span className={`px-2 py-0.5 rounded-full text-label-sm font-label-sm ${categoryStyle[selectedNotice.categoria] || 'bg-surface-container'}`}>{selectedNotice.categoria}</span>
              </div>
              <h4 className="text-headline-md font-semibold text-on-surface">{selectedNotice.titulo}</h4>
              {selectedNotice.contenido && <p className="text-body-sm text-on-surface-variant whitespace-pre-line">{selectedNotice.contenido}</p>}
              <div className="border-t border-surface-container-highest pt-4 space-y-2 text-body-sm">
                {[
                  { label: 'Destinatarios', value: selectedNotice.destinatarios },
                  { label: 'Fecha', value: selectedNotice.fecha },
                  { label: 'Vistas', value: `${selectedNotice.vistas}` },
                ].map(r => (
                  <div key={r.label} className="flex justify-between border-b border-surface-container-high last:border-none py-1">
                    <span className="text-on-surface-variant">{r.label}</span>
                    <span className="text-on-surface font-medium">{r.value}</span>
                  </div>
                ))}
              </div>
              <div className="flex justify-end gap-3 mt-2">
                <button onClick={() => { setIsViewOpen(false); openEdit(selectedNotice); }}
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
      {isEditOpen && selectedNotice && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center sticky top-0">
              <h3 className="text-headline-md font-headline-md text-on-surface">Editar Comunicado</h3>
              <button onClick={() => setIsEditOpen(false)} className="text-on-surface-variant hover:text-on-surface p-1 rounded-full hover:bg-surface-container transition-colors">
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>
            <NoticeForm isEdit />
          </div>
        </div>
      )}
    </div>
  );
}
