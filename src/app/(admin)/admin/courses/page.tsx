"use client";

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

interface Curso {
  id: string;
  nombre: string;
  descripcion: string;
  estado: string;
  creado_en: string;
}

const EMPTY_FORM = { nombre: '', descripcion: '', estado: 'Activo' };

export default function CoursesPage() {
  const [courses, setCourses] = useState<Curso[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');

  // Modal states
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [selectedCurso, setSelectedCurso] = useState<Curso | null>(null);

  // Form state
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [formSubmitting, setFormSubmitting] = useState(false);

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

  useEffect(() => {
    loadCourses();
  }, []);

  const filteredCourses = courses.filter((c) => {
    const matchesSearch = c.nombre.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          (c.descripcion && c.descripcion.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesStatus = selectedStatus === '' || c.estado === selectedStatus;
    return matchesSearch && matchesStatus;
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

  const renderCursoForm = (isEdit?: boolean) => (
    <form onSubmit={isEdit ? handleEditSubmit : handleRegisterSubmit} className="p-6 flex flex-col gap-4">
      {formError && (
        <div className="p-3 bg-error-container text-on-error-container rounded-lg text-body-sm flex items-start gap-2">
          <span className="material-symbols-outlined text-[18px]">error</span>
          <span>{formError}</span>
        </div>
      )}
      <div className="flex flex-col gap-1.5">
        <label className="text-label-sm font-label-sm text-on-surface-variant">Nombre del Curso *</label>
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
        <label className="text-label-sm font-label-sm text-on-surface-variant">Descripción</label>
        <textarea 
          rows={3}
          className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright resize-none"
          placeholder="Breve descripción del curso..." 
          value={form.descripcion} 
          onChange={(e) => setForm(p => ({ ...p, descripcion: e.target.value }))} 
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label className="text-label-sm font-label-sm text-on-surface-variant">Estado</label>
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
          <h2 className="text-headline-xl font-headline-xl text-on-surface font-semibold tracking-tight">Gestión de Cursos</h2>
          <p className="text-body-md font-body-md text-on-surface-variant mt-1">Crea y administra los cursos disponibles en la institución académica.</p>
        </div>
        <button 
          onClick={() => { setForm(EMPTY_FORM); setFormError(''); setIsRegisterOpen(true); }}
          className="flex items-center gap-2 bg-primary text-on-primary px-4 py-2 rounded-lg text-label-md font-medium hover:bg-surface-tint transition-all shadow-sm active:scale-95"
        >
          <span className="material-symbols-outlined text-[18px]">add</span>Registrar Curso
        </button>
      </div>

      {/* Table & Filtering */}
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
          ) : courses.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-center max-w-lg mx-auto">
              <span className="material-symbols-outlined text-primary text-6xl mb-3">book</span>
              <h3 className="text-headline-md font-headline-md text-on-surface font-semibold">No se encontraron cursos</h3>
              <p className="text-body-md text-on-surface-variant mt-2 mb-4">
                Asegúrate de haber ejecutado el script SQL en Supabase para crear y poblar la tabla `cursos`, o haz clic abajo para agregar el primero de forma manual.
              </p>
              <button 
                onClick={() => { setForm(EMPTY_FORM); setFormError(''); setIsRegisterOpen(true); }}
                className="inline-flex items-center gap-2 bg-primary text-on-primary px-4 py-2 rounded-lg text-label-md font-medium hover:bg-surface-tint transition-all shadow-sm"
              >
                <span className="material-symbols-outlined text-[18px]">add</span>Crear mi primer curso
              </button>
            </div>
          ) : filteredCourses.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-center">
              <span className="material-symbols-outlined text-surface-dim text-6xl mb-3">search_off</span>
              <h3 className="text-headline-md font-headline-md text-on-surface">No hay coincidencias</h3>
              <p className="text-body-md text-on-surface-variant mt-1">Intenta ajustar los filtros de búsqueda.</p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low text-label-md font-semibold text-on-surface sticky top-0 border-b border-surface-container-highest">
                <tr>
                  <th className="py-3.5 px-4 font-semibold">Nombre del Curso</th>
                  <th className="py-3.5 px-4 font-semibold">Descripción</th>
                  <th className="py-3.5 px-4 font-semibold">Estado</th>
                  <th className="py-3.5 px-4 font-semibold">Fecha de Creación</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="text-body-sm font-body-sm text-on-surface divide-y divide-surface-container-highest">
                {filteredCourses.map((c) => {
                  let createdDate = 'Sin fecha';
                  try {
                    if (c.creado_en) {
                      createdDate = new Date(c.creado_en).toLocaleDateString('es-PE', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric'
                      });
                    }
                  } catch (e) {}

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
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-label-sm font-medium ${
                          c.estado === 'Activo' 
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300' 
                            : 'bg-rose-100 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
                        }`}>
                          {c.estado}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-on-surface-variant">
                        {createdDate}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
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

      {/* Register Modal */}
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

      {/* Edit Modal */}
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
