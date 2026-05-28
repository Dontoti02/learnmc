"use client";

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

interface Resource {
  id: string;
  titulo: string;
  tipo: 'PDF' | 'Video' | 'Documento';
  curso: string;
  grado: string;
  tamano: string;
  descargas: number;
  icono: string;
  icono_color: string;
}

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
const TIPOS = ['PDF', 'Video', 'Documento'] as const;
const TIPO_META: Record<string, { icono: string; color: string }> = {
  'PDF': { icono: 'picture_as_pdf', color: 'text-error' },
  'Video': { icono: 'video_file', color: 'text-tertiary' },
  'Documento': { icono: 'description', color: 'text-primary' },
};

interface FormState {
  titulo: string;
  tipo: 'PDF' | 'Video' | 'Documento';
  curso: string;
  grado: string;
  tamano: string;
}

const EMPTY_FORM: FormState = { titulo: '', tipo: 'PDF', curso: 'Matemática', grado: '1°', tamano: '' };

export default function LibraryPage() {
  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState('');
  const [selectedGrade, setSelectedGrade] = useState('');

  // Modal states
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [selectedResource, setSelectedResource] = useState<Resource | null>(null);

  // Form
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [formSubmitting, setFormSubmitting] = useState(false);

  const loadResources = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase.from('biblioteca').select('*').order('titulo', { ascending: true });
      if (error) throw error;
      if (data) setResources(data as unknown as Resource[]);
    } catch (err) {
      console.error('Error cargando biblioteca:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadResources(); }, []);

  const filteredResources = resources.filter((r) => {
    const matchesSearch = r.titulo.toLowerCase().includes(searchQuery.toLowerCase()) || r.curso.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesType = selectedType === '' || r.tipo === selectedType;
    const matchesGrade = selectedGrade === '' || r.grado.includes(selectedGrade) || r.grado === 'Todos';
    return matchesSearch && matchesType && matchesGrade;
  });

  const totalResources = resources.length;
  const pdfCount = resources.filter(r => r.tipo === 'PDF').length;
  const videoCount = resources.filter(r => r.tipo === 'Video').length;
  const totalDownloads = resources.reduce((sum, r) => sum + (r.descargas || 0), 0);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.titulo || !form.tamano) { setFormError('Completa todos los campos obligatorios.'); return; }
    setFormSubmitting(true); setFormError('');
    const meta = TIPO_META[form.tipo];
    try {
      const { error } = await supabase.from('biblioteca').insert([{
        titulo: form.titulo, tipo: form.tipo, curso: form.curso,
        grado: form.grado, tamano: form.tamano, descargas: 0,
        icono: meta.icono, icono_color: meta.color
      }]);
      if (error) throw error;
      await loadResources();
      setIsCreateOpen(false);
      setForm(EMPTY_FORM);
    } catch (err: any) {
      setFormError(err.message || 'Error al subir el recurso.');
    } finally {
      setFormSubmitting(false);
    }
  };

  const openEdit = (r: Resource) => {
    setSelectedResource(r);
    setForm({ titulo: r.titulo, tipo: r.tipo, curso: r.curso, grado: r.grado, tamano: r.tamano });
    setFormError('');
    setIsEditOpen(true);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedResource || !form.titulo) { setFormError('El título es obligatorio.'); return; }
    setFormSubmitting(true); setFormError('');
    const meta = TIPO_META[form.tipo];
    try {
      const { error } = await supabase.from('biblioteca').update({
        titulo: form.titulo, tipo: form.tipo, curso: form.curso,
        grado: form.grado, tamano: form.tamano,
        icono: meta.icono, icono_color: meta.color
      }).eq('id', selectedResource.id);
      if (error) throw error;
      await loadResources();
      setIsEditOpen(false);
    } catch (err: any) {
      setFormError(err.message || 'Error al actualizar el recurso.');
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleDelete = async (id: string, titulo: string) => {
    if (!confirm(`¿Eliminar el recurso "${titulo}"?`)) return;
    try {
      const { error } = await supabase.from('biblioteca').delete().eq('id', id);
      if (error) throw error;
      setResources(prev => prev.filter(r => r.id !== id));
    } catch {
      alert('Error al eliminar el recurso.');
    }
  };

  const handleDownload = async (r: Resource) => {
    // Increment download count in DB
    await supabase.from('biblioteca').update({ descargas: r.descargas + 1 }).eq('id', r.id);
    setResources(prev => prev.map(res => res.id === r.id ? { ...res, descargas: res.descargas + 1 } : res));
    alert(`Descargando: ${r.titulo}\n(Archivo: ${r.tamano})`);
  };

  const ResourceForm = ({ isEdit }: { isEdit?: boolean }) => (
    <form onSubmit={isEdit ? handleEditSubmit : handleCreateSubmit} className="p-6 flex flex-col gap-4">
      {formError && (
        <div className="p-3 bg-error-container text-on-error-container rounded-lg text-body-sm flex items-start gap-2">
          <span className="material-symbols-outlined text-[18px]">error</span><span>{formError}</span>
        </div>
      )}
      <div className="flex flex-col gap-1.5">
        <label className="text-label-sm font-label-sm text-on-surface-variant">Título del Recurso *</label>
        <input type="text" className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright"
          placeholder="Ej: Guía de Álgebra – Capítulo 3" value={form.titulo} onChange={e => setForm(p => ({ ...p, titulo: e.target.value }))} required />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5">
          <label className="text-label-sm font-label-sm text-on-surface-variant">Tipo *</label>
          <div className="relative">
            <select className="appearance-none w-full px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer"
              value={form.tipo} onChange={e => setForm(p => ({ ...p, tipo: e.target.value as typeof form.tipo }))}>
              {TIPOS.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
            <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">arrow_drop_down</span>
          </div>
        </div>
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
          <label className="text-label-sm font-label-sm text-on-surface-variant">Grado *</label>
          <div className="relative">
            <select className="appearance-none w-full px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer"
              value={form.grado} onChange={e => setForm(p => ({ ...p, grado: e.target.value }))}>
              <option value="Todos">Todos los Grados</option>
              {['1°', '2°', '3°', '4°', '5°'].map(g => <option key={g} value={g}>{g} Grado</option>)}
            </select>
            <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">arrow_drop_down</span>
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-label-sm font-label-sm text-on-surface-variant">Tamaño del archivo *</label>
          <input type="text" className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright"
            placeholder="Ej: 2.4 MB" value={form.tamano} onChange={e => setForm(p => ({ ...p, tamano: e.target.value }))} required />
        </div>
      </div>
      {/* File type preview */}
      <div className="flex items-center gap-3 p-3 bg-surface-container rounded-lg border border-surface-container-highest">
        <div className="w-10 h-10 bg-surface-bright rounded-xl flex items-center justify-center">
          <span className={`material-symbols-outlined text-2xl ${TIPO_META[form.tipo].color}`} style={{ fontVariationSettings: "'FILL' 1" }}>{TIPO_META[form.tipo].icono}</span>
        </div>
        <div>
          <p className="text-label-md font-label-md text-on-surface">{form.titulo || 'Nombre del recurso'}</p>
          <p className="text-label-sm text-on-surface-variant">{form.tipo} · {form.curso} · Grado {form.grado}</p>
        </div>
      </div>
      <div className="flex justify-end gap-3 mt-2">
        <button type="button" onClick={() => isEdit ? setIsEditOpen(false) : setIsCreateOpen(false)}
          className="px-4 py-2 border border-outline-variant rounded-lg text-label-md font-label-md text-on-surface hover:bg-surface-container-low transition-colors">Cancelar</button>
        <button type="submit" disabled={formSubmitting}
          className="px-4 py-2 bg-primary text-on-primary rounded-lg hover:bg-surface-tint transition-colors text-label-md font-label-md disabled:opacity-50 flex items-center gap-1.5">
          {formSubmitting && <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-on-primary"></div>}
          {formSubmitting ? 'Guardando...' : isEdit ? 'Guardar Cambios' : 'Registrar Recurso'}
        </button>
      </div>
    </form>
  );

  return (
    <div className="flex flex-col gap-section-gap max-w-max-content-width w-full mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-headline-xl font-headline-xl text-on-surface">Biblioteca Virtual</h2>
          <p className="text-body-md font-body-md text-on-surface-variant mt-1">Gestión del catálogo de recursos educativos digitales de la institución.</p>
        </div>
        <button onClick={() => { setForm(EMPTY_FORM); setFormError(''); setIsCreateOpen(true); }}
          className="flex items-center gap-2 bg-primary text-on-primary px-4 py-2 rounded-DEFAULT text-label-md font-label-md hover:bg-surface-tint transition-colors shadow-sm">
          <span className="material-symbols-outlined text-[18px]">upload</span>Subir Recurso
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-gutter">
        {[
          { label: 'Total Recursos', value: loading ? '...' : totalResources.toString(), icon: 'menu_book', color: 'text-tertiary' },
          { label: 'PDFs', value: loading ? '...' : pdfCount.toString(), icon: 'picture_as_pdf', color: 'text-error' },
          { label: 'Videos', value: loading ? '...' : videoCount.toString(), icon: 'video_file', color: 'text-tertiary' },
          { label: 'Descargas Totales', value: loading ? '...' : totalDownloads.toLocaleString('es-PE'), icon: 'download', color: 'text-secondary' },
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

      {/* Search & Filters */}
      <div className="flex flex-wrap gap-3 p-4 bg-surface-container-lowest rounded-lg border border-surface-container-highest">
        <div className="relative flex-1 min-w-[200px]">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]">search</span>
          <input className="w-full pl-9 pr-3 py-2 border border-surface-container-highest rounded-DEFAULT text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright"
            placeholder="Buscar recursos, libros, videos..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
        </div>
        <div className="relative">
          <select className="appearance-none pl-3 pr-8 py-2 border border-surface-container-highest rounded-DEFAULT text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer"
            value={selectedType} onChange={e => setSelectedType(e.target.value)}>
            <option value="">Todos los tipos</option>
            {TIPOS.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
          <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">arrow_drop_down</span>
        </div>
        <div className="relative">
          <select className="appearance-none pl-3 pr-8 py-2 border border-surface-container-highest rounded-DEFAULT text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer"
            value={selectedGrade} onChange={e => setSelectedGrade(e.target.value)}>
            <option value="">Todos los Grados</option>
            {['1°', '2°', '3°', '4°', '5°'].map(g => <option key={g} value={g}>{g} Grado</option>)}
          </select>
          <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">arrow_drop_down</span>
        </div>
      </div>

      {/* Resource grid */}
      {loading ? (
        <div className="flex items-center justify-center p-12">
          <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary"></div>
          <span className="ml-3 text-body-md text-on-surface-variant">Cargando catálogo...</span>
        </div>
      ) : filteredResources.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-12 text-center bg-surface-container-lowest border border-surface-container-highest rounded-lg shadow-sm">
          <span className="material-symbols-outlined text-surface-dim text-6xl mb-3">menu_book</span>
          <h3 className="text-headline-md font-headline-md text-on-surface">No se encontraron recursos</h3>
          <p className="text-body-md text-on-surface-variant mt-1">Ajusta los filtros de búsqueda o sube un nuevo material educativo.</p>
          <button onClick={() => { setForm(EMPTY_FORM); setFormError(''); setIsCreateOpen(true); }}
            className="mt-4 flex items-center gap-2 bg-primary text-on-primary px-4 py-2 rounded-DEFAULT text-label-md font-label-md hover:bg-surface-tint transition-colors">
            <span className="material-symbols-outlined text-[18px]">upload</span>Subir primer recurso
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-gutter">
          {filteredResources.map((r) => (
            <div key={r.id} className="bg-surface-container-lowest rounded-lg border border-surface-container-highest p-5 hover:shadow-md transition-shadow elevation-1 group flex flex-col">
              <div className="flex items-start gap-3 mb-4">
                <div className="w-12 h-12 bg-surface-container rounded-xl flex items-center justify-center flex-shrink-0">
                  <span className={`material-symbols-outlined text-2xl ${r.icono_color || 'text-primary'}`} style={{ fontVariationSettings: "'FILL' 1" }}>
                    {r.icono || 'description'}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-body-md font-label-md text-on-surface leading-tight mb-1 truncate">{r.titulo}</h3>
                  <div className="flex flex-wrap gap-1">
                    <span className="text-label-sm text-on-surface-variant bg-surface-container px-1.5 py-0.5 rounded">{r.tipo}</span>
                    <span className="text-label-sm text-tertiary bg-tertiary-fixed/30 px-1.5 py-0.5 rounded">{r.curso}</span>
                    <span className="text-label-sm text-on-surface-variant bg-surface-container px-1.5 py-0.5 rounded">Grado {r.grado}</span>
                  </div>
                </div>
              </div>
              <div className="flex justify-between text-label-sm text-on-surface-variant mt-auto pt-4 border-t border-surface-container-highest">
                <span className="flex items-center gap-1"><span className="material-symbols-outlined text-[14px]">storage</span>{r.tamano}</span>
                <span className="flex items-center gap-1"><span className="material-symbols-outlined text-[14px]">download</span>{r.descargas} descargas</span>
              </div>
              <div className="flex gap-2 mt-3 opacity-0 group-hover:opacity-100 transition-opacity">
                <button onClick={() => handleDownload(r)}
                  className="flex-1 flex items-center justify-center gap-1 py-1.5 bg-primary text-on-primary text-label-sm font-label-sm rounded hover:bg-surface-tint transition-colors">
                  <span className="material-symbols-outlined text-[16px]">download</span>Descargar
                </button>
                <button onClick={() => { setSelectedResource(r); setIsViewOpen(true); }}
                  className="p-1.5 text-on-surface-variant hover:text-tertiary hover:bg-surface-container rounded transition-colors" title="Ver detalles">
                  <span className="material-symbols-outlined text-[18px]">visibility</span>
                </button>
                <button onClick={() => openEdit(r)}
                  className="p-1.5 text-on-surface-variant hover:text-primary hover:bg-surface-container rounded transition-colors" title="Editar">
                  <span className="material-symbols-outlined text-[18px]">edit</span>
                </button>
                <button onClick={() => handleDelete(r.id, r.titulo)}
                  className="p-1.5 text-on-surface-variant hover:text-error hover:bg-error-container rounded transition-colors" title="Eliminar">
                  <span className="material-symbols-outlined text-[18px]">delete</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Modal */}
      {isCreateOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center sticky top-0">
              <h3 className="text-headline-md font-headline-md text-on-surface">Registrar Recurso</h3>
              <button onClick={() => setIsCreateOpen(false)} className="text-on-surface-variant hover:text-on-surface p-1 rounded-full hover:bg-surface-container transition-colors">
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>
            <ResourceForm />
          </div>
        </div>
      )}

      {/* View Modal */}
      {isViewOpen && selectedResource && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-sm shadow-2xl">
            <div className="p-6 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center">
              <h3 className="text-headline-md font-headline-md text-on-surface">Detalle del Recurso</h3>
              <button onClick={() => setIsViewOpen(false)} className="text-on-surface-variant hover:text-on-surface p-1 rounded-full hover:bg-surface-container transition-colors">
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>
            <div className="p-6 flex flex-col gap-4">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 bg-surface-container rounded-2xl flex items-center justify-center shadow-inner">
                  <span className={`material-symbols-outlined text-4xl ${selectedResource.icono_color}`} style={{ fontVariationSettings: "'FILL' 1" }}>{selectedResource.icono}</span>
                </div>
                <div>
                  <h4 className="text-headline-md font-semibold text-on-surface leading-tight">{selectedResource.titulo}</h4>
                  <span className={`text-label-sm px-2 py-0.5 rounded-full mt-1 inline-block ${selectedResource.tipo === 'PDF' ? 'bg-error-container text-on-error-container' : selectedResource.tipo === 'Video' ? 'bg-tertiary-fixed text-on-tertiary-fixed-variant' : 'bg-primary-fixed text-on-primary-fixed-variant'}`}>{selectedResource.tipo}</span>
                </div>
              </div>
              <div className="border-t border-surface-container-highest pt-4 space-y-2 text-body-sm">
                {[
                  { label: 'Curso', value: selectedResource.curso },
                  { label: 'Grado', value: `${selectedResource.grado} Grado` },
                  { label: 'Tamaño', value: selectedResource.tamano },
                  { label: 'Descargas', value: `${selectedResource.descargas}` },
                ].map(r => (
                  <div key={r.label} className="flex justify-between border-b border-surface-container-high last:border-none py-1">
                    <span className="text-on-surface-variant">{r.label}</span>
                    <span className="text-on-surface font-medium">{r.value}</span>
                  </div>
                ))}
              </div>
              <div className="flex justify-end gap-3 mt-2">
                <button onClick={() => { setIsViewOpen(false); openEdit(selectedResource); }}
                  className="px-4 py-2 border border-outline-variant rounded-lg text-label-md font-label-md text-on-surface hover:bg-surface-container-low flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px]">edit</span>Editar
                </button>
                <button onClick={() => handleDownload(selectedResource)}
                  className="px-4 py-2 bg-primary text-on-primary rounded-lg hover:bg-surface-tint transition-colors text-label-md font-label-md flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px]">download</span>Descargar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {isEditOpen && selectedResource && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center sticky top-0">
              <h3 className="text-headline-md font-headline-md text-on-surface">Editar Recurso</h3>
              <button onClick={() => setIsEditOpen(false)} className="text-on-surface-variant hover:text-on-surface p-1 rounded-full hover:bg-surface-container transition-colors">
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>
            <ResourceForm isEdit />
          </div>
        </div>
      )}
    </div>
  );
}
