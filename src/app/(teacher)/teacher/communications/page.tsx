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
  'Alta': 'bg-error-container text-on-error-container border border-error/20',
  'Media': 'bg-tertiary-fixed text-on-tertiary-fixed-variant border border-tertiary/20',
  'Baja': 'bg-surface-container text-on-surface-variant border border-surface-container-high',
};

const categoryStyle: Record<string, string> = {
  'Académico': 'bg-tertiary-fixed/50 text-tertiary',
  'Administrativo': 'bg-primary-fixed/50 text-primary',
  'Evento': 'bg-secondary-fixed/50 text-secondary',
};

const EMPTY_FORM = {
  titulo: '',
  contenido: '',
  categoria: 'Académico',
  destinatarios: 'Todos',
  prioridad: 'Media',
  fecha: new Date().toISOString().split('T')[0]
};

export default function TeacherCommunicationsPage() {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [totalPeople, setTotalPeople] = useState(0);
  const [loading, setLoading] = useState(true);

  // Filters
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('');
  const [selectedPriorityFilter, setSelectedPriorityFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [selectedNotice, setSelectedNotice] = useState<Notice | null>(null);

  // Form State
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [formSubmitting, setFormSubmitting] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      
      // 1. Fetch announcements
      const { data, error } = await supabase
        .from('comunicados')
        .select('*')
        .order('fecha', { ascending: false });

      if (error) throw error;
      if (data) setNotices(data);

      // 2. Calculate approximate total recipients (students + teachers)
      const { count: sc } = await supabase.from('estudiantes').select('*', { count: 'exact', head: true });
      const { count: tc } = await supabase.from('docentes').select('*', { count: 'exact', head: true });
      if (sc !== null && tc !== null) {
        setTotalPeople(sc + tc);
      }
    } catch (err) {
      console.error('Error cargando comunicados:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const totalPublished = notices.length;
  const totalViews = notices.reduce((sum, n) => sum + (n.vistas || 0), 0);
  
  const oneWeekAgo = new Date();
  oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
  const thisWeekNotices = notices.filter(n => new Date(n.fecha + 'T00:00:00') >= oneWeekAgo).length;
  const highPriorityCount = notices.filter(n => n.prioridad === 'Alta').length;

  const handleOpenCreate = () => {
    setForm({
      ...EMPTY_FORM,
      fecha: new Date().toISOString().split('T')[0]
    });
    setFormError('');
    setIsCreateOpen(true);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.titulo || !form.categoria || !form.destinatarios) {
      setFormError('Por favor completa todos los campos obligatorios.');
      return;
    }

    setFormSubmitting(true);
    setFormError('');

    try {
      const { error } = await supabase
        .from('comunicados')
        .insert([{
          titulo: form.titulo.trim(),
          contenido: form.contenido.trim(),
          categoria: form.categoria,
          destinatarios: form.destinatarios,
          prioridad: form.prioridad,
          fecha: form.fecha,
          vistas: 0
        }]);

      if (error) throw error;

      await loadData();
      setIsCreateOpen(false);
      setForm(EMPTY_FORM);
    } catch (err: any) {
      console.error('Error al guardar comunicado:', err);
      setFormError(err.message || 'Error al guardar el comunicado.');
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleOpenView = async (notice: Notice) => {
    setSelectedNotice(notice);
    setIsViewOpen(true);

    try {
      // Increment views count in database
      const newVistas = (notice.vistas || 0) + 1;
      const { error } = await supabase
        .from('comunicados')
        .update({ vistas: newVistas })
        .eq('id', notice.id);

      if (!error) {
        // Update local state to show updated views instantly
        setNotices(prev => prev.map(n => n.id === notice.id ? { ...n, vistas: newVistas } : n));
        setSelectedNotice(prev => prev ? { ...prev, vistas: newVistas } : null);
      }
    } catch (err) {
      console.error('Error incrementando vistas de comunicado:', err);
    }
  };

  const handleOpenEdit = (notice: Notice) => {
    setSelectedNotice(notice);
    setForm({
      titulo: notice.titulo,
      contenido: notice.contenido || '',
      categoria: notice.categoria,
      destinatarios: notice.destinatarios,
      prioridad: notice.prioridad,
      fecha: notice.fecha
    });
    setFormError('');
    setIsEditOpen(true);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedNotice || !form.titulo) {
      setFormError('El título es obligatorio.');
      return;
    }

    setFormSubmitting(true);
    setFormError('');

    try {
      const { error } = await supabase
        .from('comunicados')
        .update({
          titulo: form.titulo.trim(),
          contenido: form.contenido.trim(),
          categoria: form.categoria,
          destinatarios: form.destinatarios,
          prioridad: form.prioridad,
          fecha: form.fecha
        })
        .eq('id', selectedNotice.id);

      if (error) throw error;

      await loadData();
      setIsEditOpen(false);
    } catch (err: any) {
      console.error('Error al actualizar comunicado:', err);
      setFormError(err.message || 'Error al guardar los cambios.');
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleDelete = async (id: string, titulo: string) => {
    if (!confirm(`¿Estás seguro de que deseas eliminar el comunicado "${titulo}"?`)) return;

    try {
      setLoading(true);
      const { error } = await supabase
        .from('comunicados')
        .delete()
        .eq('id', id);

      if (error) throw error;

      await loadData();
      alert('Comunicado eliminado con éxito.');
    } catch (err) {
      console.error('Error al eliminar comunicado:', err);
      alert('Error al eliminar el comunicado de la base de datos.');
      setLoading(false);
    }
  };

  // Filter notices
  const filteredNotices = notices.filter((n) => {
    const matchesSearch = n.titulo.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          n.contenido?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategoryFilter === '' || n.categoria === selectedCategoryFilter;
    const matchesPriority = selectedPriorityFilter === '' || n.prioridad === selectedPriorityFilter;

    return matchesSearch && matchesCategory && matchesPriority;
  });

  const renderNoticeFormContent = (isEdit?: boolean) => (
    <form onSubmit={isEdit ? handleEditSubmit : handleCreateSubmit} className="p-6 flex flex-col gap-4">
      {formError && (
        <div className="p-3 bg-error-container text-on-error-container rounded-lg text-body-sm flex items-start gap-2 border border-error/10">
          <span className="material-symbols-outlined text-[18px]">error</span>
          <span>{formError}</span>
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <label className="text-label-sm font-label-sm text-on-surface-variant">Título *</label>
        <input 
          type="text" 
          className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright"
          placeholder="Ej: Suspensión de actividades por feriado" 
          value={form.titulo} 
          onChange={e => setForm(p => ({ ...p, titulo: e.target.value }))} 
          required 
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="text-label-sm font-label-sm text-on-surface-variant">Contenido / Cuerpo *</label>
        <textarea 
          rows={4} 
          className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright resize-none"
          placeholder="Escribe el cuerpo del comunicado en detalle..." 
          value={form.contenido} 
          onChange={e => setForm(p => ({ ...p, contenido: e.target.value }))} 
          required
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5">
          <label className="text-label-sm font-label-sm text-on-surface-variant">Categoría *</label>
          <div className="relative">
            <select 
              className="appearance-none w-full px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer"
              value={form.categoria} 
              onChange={e => setForm(p => ({ ...p, categoria: e.target.value }))}
            >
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
            <select 
              className="appearance-none w-full px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer"
              value={form.prioridad} 
              onChange={e => setForm(p => ({ ...p, prioridad: e.target.value }))}
            >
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
            <select 
              className="appearance-none w-full px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer"
              value={form.destinatarios} 
              onChange={e => setForm(p => ({ ...p, destinatarios: e.target.value }))}
            >
              <option value="Todos">Todos</option>
              <option value="Estudiantes">Solo Estudiantes</option>
              <option value="Docentes">Solo Docentes</option>
              <option value="Padres de Familia">Padres de Familia</option>
            </select>
            <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">arrow_drop_down</span>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-label-sm font-label-sm text-on-surface-variant">Fecha de Publicación *</label>
          <input 
            type="date" 
            className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright"
            value={form.fecha} 
            onChange={e => setForm(p => ({ ...p, fecha: e.target.value }))} 
            required 
          />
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
          {formSubmitting ? 'Publicando...' : isEdit ? 'Guardar Cambios' : 'Publicar Comunicado'}
        </button>
      </div>
    </form>
  );

  return (
    <div className="flex flex-col gap-section-gap max-w-max-content-width w-full mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-headline-xl font-headline-xl text-on-surface">Panel de Comunicados</h2>
          <p className="text-body-md font-body-md text-on-surface-variant mt-1">
            Visualiza, publica y gestiona comunicados institucionales y circulares.
          </p>
        </div>
        <button 
          onClick={handleOpenCreate}
          className="flex items-center gap-2 bg-primary text-on-primary px-5 py-2.5 rounded-lg text-label-md font-semibold hover:bg-surface-tint transition-colors shadow-sm cursor-pointer"
        >
          <span className="material-symbols-outlined text-[20px]">add</span>
          <span>Nuevo Comunicado</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter animate-in fade-in duration-200">
        {[
          { label: 'Publicados', value: loading ? '...' : totalPublished.toString(), icon: 'campaign', color: 'text-primary bg-primary/10 border-primary/15' },
          { label: 'Esta Semana', value: loading ? '...' : thisWeekNotices.toString(), icon: 'calendar_today', color: 'text-tertiary bg-tertiary/10 border-tertiary/15' },
          { label: 'Total Visualizaciones', value: loading ? '...' : totalViews.toLocaleString('es-PE'), icon: 'visibility', color: 'text-secondary bg-secondary/10 border-secondary/15' },
          { label: 'Prioridad Alta', value: loading ? '...' : highPriorityCount.toString(), icon: 'warning', color: 'text-error bg-error/10 border-error/15' },
        ].map(k => (
          <div key={k.label} className={`rounded-xl p-4 border flex items-center justify-between ${k.color}`}>
            <div>
              <span className="text-label-sm font-semibold opacity-85 uppercase tracking-wider block">{k.label}</span>
              <span className="text-headline-xl font-headline-xl mt-1 block">{k.value}</span>
            </div>
            <span className="material-symbols-outlined text-[32px]" style={{ fontVariationSettings: "'FILL' 1" }}>{k.icon}</span>
          </div>
        ))}
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-4 p-4 bg-surface-container-lowest rounded-xl border border-surface-container-highest shadow-sm">
        {/* Category Filter */}
        <div className="flex flex-col gap-1">
          <label className="text-label-sm font-semibold text-on-surface-variant">Categoría</label>
          <div className="relative">
            <select
              className="appearance-none pl-3 pr-9 py-2 border border-surface-container-highest rounded-lg text-body-sm font-medium focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer min-w-[150px]"
              value={selectedCategoryFilter}
              onChange={(e) => setSelectedCategoryFilter(e.target.value)}
            >
              <option value="">Todas</option>
              <option value="Académico">Académico</option>
              <option value="Administrativo">Administrativo</option>
              <option value="Evento">Evento</option>
            </select>
            <span className="material-symbols-outlined absolute right-2.5 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[20px]">arrow_drop_down</span>
          </div>
        </div>

        {/* Priority Filter */}
        <div className="flex flex-col gap-1">
          <label className="text-label-sm font-semibold text-on-surface-variant">Prioridad</label>
          <div className="relative">
            <select
              className="appearance-none pl-3 pr-9 py-2 border border-surface-container-highest rounded-lg text-body-sm font-medium focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer min-w-[120px]"
              value={selectedPriorityFilter}
              onChange={(e) => setSelectedPriorityFilter(e.target.value)}
            >
              <option value="">Todas</option>
              <option value="Alta">Alta</option>
              <option value="Media">Media</option>
              <option value="Baja">Baja</option>
            </select>
            <span className="material-symbols-outlined absolute right-2.5 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[20px]">arrow_drop_down</span>
          </div>
        </div>

        {/* Search Input */}
        <div className="flex flex-col gap-1 flex-1 min-w-[200px] max-w-xs md:ml-auto">
          <label className="text-label-sm font-semibold text-on-surface-variant">Buscar Comunicado</label>
          <div className="relative">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]">search</span>
            <input
              className="w-full pl-9 pr-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright"
              placeholder="Buscar por título o contenido..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Notice Cards List */}
      {loading ? (
        <div className="flex items-center justify-center p-16">
          <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-primary"></div>
          <span className="ml-3 text-body-md text-on-surface-variant">Cargando comunicados...</span>
        </div>
      ) : filteredNotices.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-16 text-center bg-surface border border-surface-container-highest rounded-xl shadow-sm">
          <span className="material-symbols-outlined text-surface-dim text-6xl mb-3">campaign</span>
          <h3 className="text-headline-md font-headline-md text-on-surface">No hay comunicados</h3>
          <p className="text-body-md text-on-surface-variant mt-1">No hay ningún comunicado que coincida con tu búsqueda o filtros.</p>
          <button 
            onClick={handleOpenCreate}
            className="mt-4 flex items-center gap-2 bg-primary text-on-primary px-4 py-2 rounded-lg text-label-md font-medium hover:bg-surface-tint transition-all"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            <span>Crear Comunicado</span>
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-4 animate-in fade-in duration-200">
          {filteredNotices.map((n) => {
            const [year, month, day] = n.fecha.split('-').map(Number);
            const localDate = new Date(year, month - 1, day);
            const dateLabel = localDate.toLocaleDateString('es-PE', { day: 'numeric', month: 'long', year: 'numeric' });
            
            return (
              <div key={n.id} className="bg-surface-container-lowest rounded-xl border border-surface-container-highest p-5 hover:shadow-md transition-shadow relative overflow-hidden group flex flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-label-sm font-semibold ${priorityStyle[n.prioridad] || 'bg-surface-container'}`}>
                      {n.prioridad === 'Alta' && <span className="material-symbols-outlined text-[12px] mr-1">priority_high</span>}
                      {n.prioridad}
                    </span>
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-label-sm font-semibold ${categoryStyle[n.categoria] || 'bg-surface-container'}`}>
                      {n.categoria}
                    </span>
                  </div>
                  
                  <h3 className="text-headline-md font-bold text-on-surface mb-2 leading-tight">{n.titulo}</h3>
                  {n.contenido && <p className="text-body-sm text-on-surface-variant mb-4 whitespace-pre-line line-clamp-3">{n.contenido}</p>}
                </div>

                <div className="border-t border-surface-container-high pt-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                  <div className="flex flex-wrap gap-x-6 gap-y-2 text-label-sm text-on-surface-variant">
                    <span className="flex items-center gap-1">
                      <span className="material-symbols-outlined text-[16px]">groups</span>
                      <span>Destinatarios: <b>{n.destinatarios}</b></span>
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="material-symbols-outlined text-[16px]">calendar_today</span>
                      <span>{dateLabel}</span>
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="material-symbols-outlined text-[16px]">visibility</span>
                      <span>{n.vistas} vistas</span>
                    </span>
                  </div>

                  <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity self-end sm:self-auto">
                    <button 
                      onClick={() => handleOpenView(n)}
                      className="p-1.5 text-on-surface-variant hover:text-tertiary hover:bg-surface-container rounded-md transition-colors" 
                      title="Ver Detalles"
                    >
                      <span className="material-symbols-outlined text-[18px]">visibility</span>
                    </button>
                    <button 
                      onClick={() => handleOpenEdit(n)}
                      className="p-1.5 text-on-surface-variant hover:text-primary hover:bg-surface-container rounded-md transition-colors" 
                      title="Editar Comunicado"
                    >
                      <span className="material-symbols-outlined text-[18px]">edit</span>
                    </button>
                    <button 
                      onClick={() => handleDelete(n.id, n.titulo)}
                      className="p-1.5 text-on-surface-variant hover:text-error hover:bg-error-container rounded-md transition-colors" 
                      title="Eliminar Comunicado"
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
              <h3 className="text-headline-md font-headline-md text-on-surface">Nuevo Comunicado</h3>
              <button 
                onClick={() => setIsCreateOpen(false)} 
                className="text-on-surface-variant hover:text-on-surface p-1 rounded-full hover:bg-surface-container transition-colors"
              >
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>
            {renderNoticeFormContent()}
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {isEditOpen && selectedNotice && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center sticky top-0 z-10">
              <h3 className="text-headline-md font-headline-md text-on-surface">Editar Comunicado</h3>
              <button 
                onClick={() => setIsEditOpen(false)} 
                className="text-on-surface-variant hover:text-on-surface p-1 rounded-full hover:bg-surface-container transition-colors"
              >
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>
            {renderNoticeFormContent(true)}
          </div>
        </div>
      )}

      {/* View Modal */}
      {isViewOpen && selectedNotice && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-md shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center">
              <h3 className="text-headline-md font-headline-md text-on-surface">Detalle de Comunicado</h3>
              <button 
                onClick={() => setIsViewOpen(false)} 
                className="text-on-surface-variant hover:text-on-surface p-1 rounded-full hover:bg-surface-container transition-colors"
              >
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>
            <div className="p-6 flex flex-col gap-4">
              <div className="flex flex-wrap gap-2">
                <span className={`px-2.5 py-0.5 rounded-full text-label-sm font-semibold ${priorityStyle[selectedNotice.prioridad]}`}>
                  {selectedNotice.prioridad}
                </span>
                <span className={`px-2.5 py-0.5 rounded-full text-label-sm font-semibold ${categoryStyle[selectedNotice.categoria] || 'bg-surface-container'}`}>
                  {selectedNotice.categoria}
                </span>
              </div>
              
              <h4 className="text-headline-md font-bold text-on-surface">{selectedNotice.titulo}</h4>
              
              <div className="bg-surface-container-low rounded-xl p-4 border border-surface-container-high">
                <p className="text-body-sm text-on-surface whitespace-pre-line leading-relaxed">{selectedNotice.contenido}</p>
              </div>

              <div className="border-t border-surface-container-highest pt-4 space-y-3 text-body-sm">
                <div className="flex justify-between py-1 border-b border-surface-container-high">
                  <span className="text-on-surface-variant font-medium">Destinatarios</span>
                  <span className="text-on-surface font-semibold">{selectedNotice.destinatarios}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-surface-container-high">
                  <span className="text-on-surface-variant font-medium">Fecha</span>
                  <span className="text-on-surface font-semibold">
                    {(() => {
                      const [year, month, day] = selectedNotice.fecha.split('-').map(Number);
                      return new Date(year, month - 1, day).toLocaleDateString('es-PE', {
                        day: 'numeric', month: 'long', year: 'numeric'
                      });
                    })()}
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-on-surface-variant font-medium">Vistas</span>
                  <span className="text-on-surface font-semibold">{selectedNotice.vistas} reproducciones</span>
                </div>
              </div>

              <div className="flex justify-end gap-3 mt-4 border-t border-surface-container-highest pt-4">
                <button 
                  onClick={() => { setIsViewOpen(false); handleOpenEdit(selectedNotice); }}
                  className="px-4 py-2 border border-outline-variant rounded-lg text-label-md font-semibold text-on-surface hover:bg-surface-container-low flex items-center gap-1.5 transition-colors"
                >
                  <span className="material-symbols-outlined text-[16px]">edit</span>
                  <span>Editar</span>
                </button>
                <button 
                  onClick={() => setIsViewOpen(false)}
                  className="px-5 py-2 bg-primary text-on-primary rounded-lg hover:bg-surface-tint transition-colors text-label-md font-semibold shadow-sm"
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
