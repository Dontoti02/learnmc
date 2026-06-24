"use client";

import { useEffect, useState, useRef } from 'react';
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
  portada_url?: string | null;
  archivo_url?: string | null;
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

const EMPTY_FORM: FormState = { titulo: '', tipo: 'PDF', curso: 'Matemáticas', grado: 'Todos', tamano: '' };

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

  // File Upload states
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string>('');
  const [resourceFile, setResourceFile] = useState<File | null>(null);
  const [fileSelectionName, setFileSelectionName] = useState('');
  const [fileSelectionSize, setFileSelectionSize] = useState('');

  // File input refs for clearing
  const coverInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  const resetUploadState = () => {
    setCoverFile(null);
    setCoverPreview('');
    setResourceFile(null);
    setFileSelectionName('');
    setFileSelectionSize('');
    if (coverInputRef.current) coverInputRef.current.value = '';
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleCoverFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setCoverFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setCoverPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleResourceFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setResourceFile(file);
      setFileSelectionName(file.name);
      
      const sizeInMB = file.size / (1024 * 1024);
      const formattedSize = sizeInMB >= 0.1 
        ? `${sizeInMB.toFixed(1)} MB` 
        : `${Math.round(file.size / 1024)} KB`;
      setFileSelectionSize(formattedSize);
      setForm(prev => ({ ...prev, tamano: formattedSize }));
    }
  };

  const uploadFileToStorage = async (file: File, folder: string): Promise<string> => {
    const timestamp = Date.now();
    const cleanName = file.name.replace(/[^a-zA-Z0-9.]/g, '_');
    const filePath = `${folder}/${timestamp}_${cleanName}`;
    
    const { data, error } = await supabase.storage
      .from('biblioteca')
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false
      });

    if (error) {
      throw new Error(`Storage upload error: ${error.message || JSON.stringify(error)}`);
    }

    // Get public URL
    const { data: { publicUrl } } = supabase.storage
      .from('biblioteca')
      .getPublicUrl(filePath);

    return publicUrl;
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.titulo || !form.tamano) { 
      setFormError('Completa todos los campos obligatorios.'); 
      return; 
    }
    if (!resourceFile) {
      setFormError('Por favor selecciona un archivo para el recurso.');
      return;
    }

    setFormSubmitting(true); 
    setFormError('');
    
    try {
      // 1. Upload Cover Image if selected
      let uploadedCoverUrl = '';
      if (coverFile) {
        uploadedCoverUrl = await uploadFileToStorage(coverFile, 'covers');
      }

      // 2. Upload Resource File
      const uploadedFileUrl = await uploadFileToStorage(resourceFile, 'resources');

      // 3. Insert record into database
      const meta = TIPO_META[form.tipo];
      const { error } = await supabase.from('biblioteca').insert([{
        titulo: form.titulo.trim(), 
        tipo: form.tipo, 
        curso: form.curso,
        grado: form.grado, 
        tamano: form.tamano, 
        descargas: 0,
        icono: meta.icono, 
        icono_color: meta.color,
        portada_url: uploadedCoverUrl || null,
        archivo_url: uploadedFileUrl
      }]);

      if (error) {
        throw new Error(`Database insert error: ${error.message || JSON.stringify(error)}`);
      }

      await loadResources();
      setIsCreateOpen(false);
      setForm(EMPTY_FORM);
      resetUploadState();
    } catch (err: any) {
      const errorMessage = err instanceof Error ? err.message : (err?.message || JSON.stringify(err) || 'Error al subir el recurso.');
      console.error('Error creating resource:', errorMessage, err);
      setFormError(errorMessage);
    } finally {
      setFormSubmitting(false);
    }
  };

  const openEdit = (r: Resource) => {
    setSelectedResource(r);
    setForm({ titulo: r.titulo, tipo: r.tipo, curso: r.curso, grado: r.grado, tamano: r.tamano });
    setFormError('');
    resetUploadState();
    if (r.portada_url) {
      setCoverPreview(r.portada_url);
    }
    if (r.archivo_url) {
      // Extract file name from URL for display
      const decodedUrl = decodeURIComponent(r.archivo_url);
      const nameParts = decodedUrl.split('/');
      const fileNameWithTimestamp = nameParts[nameParts.length - 1];
      const timestampIndex = fileNameWithTimestamp.indexOf('_');
      const fileName = timestampIndex !== -1 ? fileNameWithTimestamp.substring(timestampIndex + 1) : fileNameWithTimestamp;
      setFileSelectionName(fileName);
      setFileSelectionSize(r.tamano);
    }
    setIsEditOpen(true);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedResource || !form.titulo) { 
      setFormError('El título es obligatorio.'); 
      return; 
    }

    setFormSubmitting(true); 
    setFormError('');
    
    try {
      // 1. Upload Cover Image if new one is selected
      let finalCoverUrl = selectedResource.portada_url || '';
      if (coverFile) {
        finalCoverUrl = await uploadFileToStorage(coverFile, 'covers');
      }

      // 2. Upload Resource File if new one is selected
      let finalFileUrl = selectedResource.archivo_url || '';
      if (resourceFile) {
        finalFileUrl = await uploadFileToStorage(resourceFile, 'resources');
      }

      // 3. Update database
      const meta = TIPO_META[form.tipo];
      const { error } = await supabase.from('biblioteca').update({
        titulo: form.titulo.trim(), 
        tipo: form.tipo, 
        curso: form.curso, 
        grado: form.grado, 
        tamano: form.tamano,
        icono: meta.icono, 
        icono_color: meta.color,
        portada_url: finalCoverUrl || null,
        archivo_url: finalFileUrl
      }).eq('id', selectedResource.id);

      if (error) {
        throw new Error(`Database update error: ${error.message || JSON.stringify(error)}`);
      }

      await loadResources();
      setIsEditOpen(false);
      resetUploadState();
    } catch (err: any) {
      const errorMessage = err instanceof Error ? err.message : (err?.message || JSON.stringify(err) || 'Error al actualizar el recurso.');
      console.error('Error updating resource:', errorMessage, err);
      setFormError(errorMessage);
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
    if (!r.archivo_url) {
      alert('Este recurso no tiene un archivo físico asociado.');
      return;
    }
    try {
      // Increment downloads in DB
      await supabase.from('biblioteca').update({ descargas: (r.descargas || 0) + 1 }).eq('id', r.id);
      setResources(prev => prev.map(res => res.id === r.id ? { ...res, descargas: (res.descargas || 0) + 1 } : res));

      // Trigger actual browser download
      const link = document.createElement('a');
      link.href = r.archivo_url;
      link.target = '_blank';
      link.download = r.titulo;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

    } catch (err) {
      console.error('Error descargando recurso:', err);
      alert('Error al descargar el recurso.');
    }
  };

  const renderResourceForm = (isEdit?: boolean) => (
    <form onSubmit={isEdit ? handleEditSubmit : handleCreateSubmit} className="p-6 flex flex-col gap-4">
      {formError && (
        <div className="p-3 bg-error-container text-on-error-container rounded-lg text-body-sm flex items-start gap-2 border border-error/15">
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
          <label className="text-label-sm font-label-sm text-on-surface-variant">Tamaño del archivo</label>
          <input type="text" disabled className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm text-on-surface bg-surface-container cursor-not-allowed font-semibold"
            placeholder="Se calcula al subir" value={form.tamano} />
        </div>
      </div>

      {/* File Upload Inputs */}
      <div className="flex flex-col gap-3.5 border-t border-surface-container-high pt-4 mt-2">
        <div className="flex flex-col gap-1.5">
          <label className="text-label-sm font-semibold text-on-surface-variant">Cargar Archivo del Recurso *</label>
          <input 
            type="file" 
            ref={fileInputRef}
            onChange={handleResourceFileChange}
            required={!isEdit}
            className="w-full px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm text-on-surface bg-surface-bright focus:outline-none focus:border-primary"
          />
          {fileSelectionName && (
            <p className="text-[11px] text-primary font-mono font-semibold">
              Seleccionado: {fileSelectionName} ({fileSelectionSize})
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-label-sm font-semibold text-on-surface-variant">Imagen de Portada (Opcional)</label>
          <div className="flex items-center gap-4">
            <input 
              type="file" 
              ref={coverInputRef}
              accept="image/*"
              onChange={handleCoverFileChange}
              className="flex-1 px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm text-on-surface bg-surface-bright focus:outline-none focus:border-primary"
            />
            {coverPreview && (
              <img src={coverPreview} alt="Preview" className="w-14 h-14 object-cover rounded-lg border border-surface-container-highest shadow-sm" />
            )}
          </div>
        </div>
      </div>

      {/* Preview Card */}
      <div className="flex items-center gap-3 p-3 bg-surface-container rounded-lg border border-surface-container-highest mt-2">
        <div className="w-12 h-12 bg-surface-bright rounded-xl flex items-center justify-center overflow-hidden flex-shrink-0 border border-surface-container-high shadow-sm">
          {coverPreview ? (
            <img src={coverPreview} alt="Portadat Preview" className="w-full h-full object-cover" />
          ) : (
            <span className={`material-symbols-outlined text-2xl ${TIPO_META[form.tipo].color}`} style={{ fontVariationSettings: "'FILL' 1" }}>
              {TIPO_META[form.tipo].icono}
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-label-md font-bold text-on-surface truncate">{form.titulo || 'Nombre del recurso'}</p>
          <p className="text-label-sm text-on-surface-variant truncate">{form.tipo} · {form.curso} · Grado {form.grado}</p>
        </div>
      </div>

      <div className="flex justify-end gap-3 mt-4 border-t border-surface-container-high pt-4">
        <button type="button" onClick={() => isEdit ? setIsEditOpen(false) : setIsCreateOpen(false)}
          className="px-4 py-2 border border-outline-variant rounded-lg text-label-md font-semibold text-on-surface hover:bg-surface-container-low transition-colors">Cancelar</button>
        <button type="submit" disabled={formSubmitting}
          className="px-5 py-2 bg-primary text-on-primary rounded-lg hover:bg-surface-tint transition-all text-label-md font-semibold disabled:opacity-50 flex items-center gap-1.5 shadow-sm cursor-pointer">
          {formSubmitting && <div className="animate-spin rounded-full h-4 w-4 border-2 border-t-transparent border-on-primary"></div>}
          <span>{formSubmitting ? 'Subiendo...' : isEdit ? 'Guardar Cambios' : 'Subir Recurso'}</span>
        </button>
      </div>
    </form>
  );

  return (
    <div className="flex flex-col gap-section-gap max-w-max-content-width w-full mx-auto animate-in fade-in duration-200">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-headline-xl font-headline-xl text-on-surface">Biblioteca Virtual</h2>
          <p className="text-body-md font-body-md text-on-surface-variant mt-1">Gestión del catálogo de recursos educativos digitales de la institución.</p>
        </div>
        <button onClick={() => { setForm(EMPTY_FORM); setFormError(''); resetUploadState(); setIsCreateOpen(true); }}
          className="flex items-center gap-2 bg-primary text-on-primary px-4 py-2.5 rounded-lg text-label-md font-semibold hover:bg-surface-tint transition-all shadow-sm cursor-pointer">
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
      <div className="flex flex-wrap gap-3 p-4 bg-surface-container-lowest rounded-lg border border-surface-container-highest shadow-sm">
        <div className="relative flex-1 min-w-[200px]">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]">search</span>
          <input className="w-full pl-9 pr-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright"
            placeholder="Buscar recursos, libros, videos..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
        </div>
        <div className="relative">
          <select className="appearance-none pl-3 pr-8 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer"
            value={selectedType} onChange={e => setSelectedType(e.target.value)}>
            <option value="">Todos los tipos</option>
            {TIPOS.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
          <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">arrow_drop_down</span>
        </div>
        <div className="relative">
          <select className="appearance-none pl-3 pr-8 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer"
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
          <button onClick={() => { setForm(EMPTY_FORM); setFormError(''); resetUploadState(); setIsCreateOpen(true); }}
            className="mt-4 flex items-center gap-2 bg-primary text-on-primary px-4 py-2 rounded-lg text-label-md font-semibold hover:bg-surface-tint transition-all shadow-sm">
            <span className="material-symbols-outlined text-[18px]">upload</span>Subir primer recurso
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-gutter">
          {filteredResources.map((r) => (
            <div key={r.id} className="bg-surface-container-lowest rounded-2xl border border-surface-container-highest hover:shadow-lg transition-all elevation-1 group flex flex-col overflow-hidden h-full">
              {/* Cover Area */}
              <div className="w-full aspect-[4/3] sm:aspect-[3/2] bg-surface-container relative overflow-hidden border-b border-surface-container-highest flex-shrink-0 flex items-center justify-center">
                {r.portada_url ? (
                  <img src={r.portada_url} alt={r.titulo} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-surface-variant/20">
                    <span className={`material-symbols-outlined text-[64px] opacity-80 ${r.icono_color || 'text-primary'}`} style={{ fontVariationSettings: "'FILL' 1" }}>
                      {r.icono || 'description'}
                    </span>
                  </div>
                )}
                {/* Float badge */}
                <div className="absolute top-3 left-3 flex gap-1">
                  <span className="text-[10px] font-bold tracking-wide uppercase px-2.5 py-1 rounded-full bg-surface-bright/95 backdrop-blur-sm text-on-surface shadow-sm">
                    {r.tipo}
                  </span>
                </div>
              </div>

              {/* Content Area */}
              <div className="p-4 flex flex-col flex-1">
                <h3 className="text-body-lg font-bold text-on-surface leading-tight mb-3 line-clamp-2" title={r.titulo}>{r.titulo}</h3>
                
                <div className="flex flex-wrap gap-1.5 mb-4 mt-auto">
                  <span className="text-[11px] font-semibold text-tertiary bg-tertiary-fixed/30 px-2.5 py-1 rounded-md">{r.curso}</span>
                  <span className="text-[11px] font-semibold text-on-surface-variant bg-surface-container px-2.5 py-1 rounded-md">Grado {r.grado}</span>
                </div>

                <div className="flex justify-between text-label-sm text-on-surface-variant pt-3 border-t border-surface-container-highest">
                  <span className="flex items-center gap-1.5"><span className="material-symbols-outlined text-[15px]">storage</span>{r.tamano}</span>
                  <span className="flex items-center gap-1.5"><span className="material-symbols-outlined text-[15px]">download</span>{r.descargas} descargas</span>
                </div>

                {/* Admin Actions */}
                <div className="grid grid-cols-4 gap-2 mt-4 pt-4 border-t border-surface-container-highest">
                  <button onClick={() => handleDownload(r)}
                    className="flex items-center justify-center gap-1 py-2 bg-primary/10 text-primary hover:bg-primary hover:text-on-primary text-label-sm font-semibold rounded-lg transition-colors cursor-pointer" title="Descargar">
                    <span className="material-symbols-outlined text-[18px]">download</span>
                  </button>
                  <button onClick={() => { setSelectedResource(r); setIsViewOpen(true); }}
                    className="flex items-center justify-center py-2 text-on-surface-variant hover:text-tertiary bg-surface-container-highest/50 hover:bg-surface-container-highest rounded-lg transition-colors" title="Ver detalles">
                    <span className="material-symbols-outlined text-[18px]">visibility</span>
                  </button>
                  <button onClick={() => openEdit(r)}
                    className="flex items-center justify-center py-2 text-on-surface-variant hover:text-primary bg-surface-container-highest/50 hover:bg-surface-container-highest rounded-lg transition-colors" title="Editar">
                    <span className="material-symbols-outlined text-[18px]">edit</span>
                  </button>
                  <button onClick={() => handleDelete(r.id, r.titulo)}
                    className="flex items-center justify-center py-2 text-on-surface-variant hover:text-error hover:bg-error-container bg-surface-container-highest/50 rounded-lg transition-colors cursor-pointer" title="Eliminar">
                    <span className="material-symbols-outlined text-[18px]">delete</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Modal */}
      {isCreateOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center sticky top-0 z-10">
              <h3 className="text-headline-md font-headline-md text-on-surface">Registrar Recurso</h3>
              <button onClick={() => setIsCreateOpen(false)} className="text-on-surface-variant hover:text-on-surface p-1 rounded-full hover:bg-surface-container transition-colors">
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>
            {renderResourceForm()}
          </div>
        </div>
      )}

      {/* View Modal */}
      {isViewOpen && selectedResource && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-sm shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center">
              <h3 className="text-headline-md font-headline-md text-on-surface">Detalle del Recurso</h3>
              <button onClick={() => setIsViewOpen(false)} className="text-on-surface-variant hover:text-on-surface p-1 rounded-full hover:bg-surface-container transition-colors">
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>
            <div className="p-6 flex flex-col gap-4">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 bg-surface-container rounded-2xl flex items-center justify-center overflow-hidden border border-surface-container-high shadow-inner">
                  {selectedResource.portada_url ? (
                    <img src={selectedResource.portada_url} alt={selectedResource.titulo} className="w-full h-full object-cover" />
                  ) : (
                    <span className={`material-symbols-outlined text-4xl ${selectedResource.icono_color}`} style={{ fontVariationSettings: "'FILL' 1" }}>{selectedResource.icono}</span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <h4 className="text-headline-md font-semibold text-on-surface leading-tight truncate">{selectedResource.titulo}</h4>
                  <span className={`text-label-sm px-2.5 py-0.5 rounded-full mt-1.5 inline-block ${selectedResource.tipo === 'PDF' ? 'bg-error-container text-on-error-container' : selectedResource.tipo === 'Video' ? 'bg-tertiary-fixed text-on-tertiary-fixed-variant' : 'bg-primary-fixed text-on-primary-fixed-variant'}`}>{selectedResource.tipo}</span>
                </div>
              </div>
              <div className="border-t border-surface-container-highest pt-4 space-y-2 text-body-sm">
                {[
                  { label: 'Curso', value: selectedResource.curso },
                  { label: 'Grado', value: selectedResource.grado === 'Todos' ? 'Todos los Grados' : `${selectedResource.grado} Grado` },
                  { label: 'Tamaño', value: selectedResource.tamano },
                  { label: 'Descargas', value: `${selectedResource.descargas || 0}` },
                ].map(r => (
                  <div key={r.label} className="flex justify-between border-b border-surface-container-high last:border-none py-1">
                    <span className="text-on-surface-variant font-medium">{r.label}</span>
                    <span className="text-on-surface font-semibold">{r.value}</span>
                  </div>
                ))}
                
                {/* Physical file download path indicator */}
                {selectedResource.archivo_url && (
                  <div className="flex flex-col gap-1 mt-2 border-t border-surface-container-high pt-2">
                    <span className="text-on-surface-variant font-medium text-xs">Ubicación del archivo (Supabase Storage):</span>
                    <a href={selectedResource.archivo_url} target="_blank" rel="noreferrer" className="text-primary hover:underline font-mono text-[11px] break-all bg-surface-container p-2 rounded border border-surface-container-highest select-all">
                      {selectedResource.archivo_url}
                    </a>
                  </div>
                )}
              </div>
              <div className="flex justify-end gap-3 mt-4 border-t border-surface-container-high pt-4">
                <button onClick={() => { setIsViewOpen(false); openEdit(selectedResource); }}
                  className="px-4 py-2 border border-outline-variant rounded-lg text-label-md font-semibold text-on-surface hover:bg-surface-container-low flex items-center gap-1.5 transition-colors">
                  <span className="material-symbols-outlined text-[16px]">edit</span>Editar
                </button>
                <button onClick={() => handleDownload(selectedResource)}
                  className="px-4 py-2 bg-primary text-on-primary rounded-lg hover:bg-surface-tint transition-all text-label-md font-semibold flex items-center gap-1.5 shadow-sm cursor-pointer">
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
            <div className="p-6 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center sticky top-0 z-10">
              <h3 className="text-headline-md font-headline-md text-on-surface">Editar Recurso</h3>
              <button onClick={() => setIsEditOpen(false)} className="text-on-surface-variant hover:text-on-surface p-1 rounded-full hover:bg-surface-container transition-colors">
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>
            {renderResourceForm(true)}
          </div>
        </div>
      )}
    </div>
  );
}
