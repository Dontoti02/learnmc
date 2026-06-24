"use client";

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

interface Teacher {
  id: string;
  nombre: string;
  email: string;
  telefono: string;
  departamento: string;
  cursos: string[];
  estado: string;
  contrasena?: string;
}

const FALLBACK_CURSOS = [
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

const courseBadgeStyle: Record<string, string> = {
  'Matemáticas': 'bg-tertiary-fixed text-on-tertiary-fixed-variant',
  'Ciencia y tecnología': 'bg-secondary-fixed text-on-secondary-fixed-variant',
  'Ciencias Sociales': 'bg-primary-fixed text-on-primary-fixed-variant',
  'Comunicación': 'bg-surface-container-high text-on-surface-variant',
  'Ingles': 'bg-tertiary-fixed text-on-tertiary-fixed-variant',
  'Arte y cultura': 'bg-secondary-fixed text-on-secondary-fixed-variant',
  'Religion': 'bg-primary-fixed text-on-primary-fixed-variant',
};

function getTeacherVisuals(name: string) {
  const hash = name.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  const colors = [
    { bg: 'bg-primary-fixed', text: 'text-primary' },
    { bg: 'bg-secondary-fixed', text: 'text-secondary' },
    { bg: 'bg-tertiary-fixed', text: 'text-tertiary' },
    { bg: 'bg-surface-container-highest', text: 'text-on-surface-variant' }
  ];
  return colors[hash % colors.length];
}

const EMPTY_FORM = { nombre: '', email: '', telefono: '', departamento: '', cursos: [] as string[], estado: 'Activo', contrasena: '' };

export default function TeachersPage() {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDept, setSelectedDept] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [cursosDisponibles, setCursosDisponibles] = useState<string[]>(FALLBACK_CURSOS);

  // Modal states
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [selectedTeacher, setSelectedTeacher] = useState<Teacher | null>(null);
  const [showViewPassword, setShowViewPassword] = useState(false);

  // Form state
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [formSubmitting, setFormSubmitting] = useState(false);

  const generateRandomPassword = () => {
    return Math.floor(100000 + Math.random() * 900000).toString(); // 6 digits password
  };

  const handleNombreChange = (val: string) => {
    const cleanVal = val.trim().toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "") // remove accents
      .replace(/[^a-z0-9\s]/g, ""); // remove non-alphanumeric/spaces
    const parts = cleanVal.split(/\s+/).filter(Boolean);
    let autoEmail = '';
    if (parts.length >= 2) {
      autoEmail = `${parts[0]}.${parts[1]}@iemc.edu.pe`;
    } else if (parts.length === 1) {
      autoEmail = `${parts[0]}@iemc.edu.pe`;
    }
    setForm(prev => ({
      ...prev,
      nombre: val,
      email: autoEmail
    }));
  };

  const loadTeachers = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase.from('docentes').select('*').order('nombre', { ascending: true });
      if (error) throw error;
      if (data) setTeachers(data);
    } catch (err) {
      console.error('Error cargando docentes:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadCursosDisponibles = async () => {
    try {
      const { data, error } = await supabase
        .from('cursos')
        .select('nombre')
        .eq('estado', 'Activo')
        .order('nombre', { ascending: true });
      
      if (error) {
        console.warn('Usando cursos por defecto debido a error al cargar de Supabase:', error);
        setCursosDisponibles(FALLBACK_CURSOS);
      } else if (data && data.length > 0) {
        setCursosDisponibles(data.map(c => c.nombre));
      } else {
        setCursosDisponibles(FALLBACK_CURSOS);
      }
    } catch (err) {
      console.error('Error al obtener cursos de la base de datos:', err);
      setCursosDisponibles(FALLBACK_CURSOS);
    }
  };

  useEffect(() => { 
    loadTeachers(); 
    loadCursosDisponibles();
  }, []);

  const filteredTeachers = teachers.filter((t) => {
    const matchesSearch = t.nombre.toLowerCase().includes(searchQuery.toLowerCase()) || t.id.includes(searchQuery) || t.departamento.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesDept = selectedDept === '' || t.departamento === selectedDept;
    const matchesStatus = selectedStatus === '' || t.estado === selectedStatus;
    return matchesSearch && matchesDept && matchesStatus;
  });

  const uniqueDepts = Array.from(new Set(teachers.map((t) => t.departamento))).filter(Boolean);

  const toggleCurso = (c: string) => {
    setForm(prev => ({
      ...prev,
      cursos: prev.cursos.includes(c) ? prev.cursos.filter(x => x !== c) : [...prev.cursos, c]
    }));
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nombre || !form.email || !form.departamento) {
      setFormError('Completa todos los campos obligatorios.');
      return;
    }
    setFormSubmitting(true);
    setFormError('');
    const generatedId = crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2) + Date.now().toString(36);
    try {
      const { error } = await supabase.from('docentes').insert([{
        id: generatedId, nombre: form.nombre, email: form.email,
        telefono: form.telefono, departamento: form.departamento,
        cursos: form.cursos, estado: form.estado, contrasena: form.contrasena
      }]);
      if (error) throw error;
      await loadTeachers();
      setIsRegisterOpen(false);
      setForm(EMPTY_FORM);
    } catch (err: any) {
      setFormError(err.message || 'Error al registrar el docente.');
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleOpenRegister = () => {
    setForm({
      ...EMPTY_FORM,
      contrasena: generateRandomPassword()
    });
    setFormError('');
    setIsRegisterOpen(true);
  };

  const openEdit = (t: Teacher) => {
    setSelectedTeacher(t);
    setForm({
      nombre: t.nombre,
      email: t.email,
      telefono: t.telefono || '',
      departamento: t.departamento,
      cursos: t.cursos || [],
      estado: t.estado,
      contrasena: t.contrasena || '123456'
    });
    setFormError('');
    setIsEditOpen(true);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTeacher) return;
    if (!form.nombre || !form.email || !form.departamento) {
      setFormError('Completa todos los campos obligatorios.');
      return;
    }
    setFormSubmitting(true);
    setFormError('');
    try {
      const { error } = await supabase.from('docentes').update({
        nombre: form.nombre, email: form.email, telefono: form.telefono,
        departamento: form.departamento, cursos: form.cursos, estado: form.estado,
        contrasena: form.contrasena
      }).eq('id', selectedTeacher.id);
      if (error) throw error;
      await loadTeachers();
      setIsEditOpen(false);
    } catch (err: any) {
      setFormError(err.message || 'Error al actualizar el docente.');
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleDelete = async (id: string, nombre: string) => {
    if (!confirm(`¿Estás seguro de que deseas eliminar a ${nombre}?`)) return;
    try {
      const { error } = await supabase.from('docentes').delete().eq('id', id);
      if (error) throw error;
      setTeachers(prev => prev.filter(t => t.id !== id));
    } catch (err) {
      alert('Error al eliminar el docente.');
    }
  };

  const renderTeacherForm = (isEdit?: boolean) => (
    <form onSubmit={isEdit ? handleEditSubmit : handleRegisterSubmit} className="p-6 flex flex-col gap-4">
      {formError && (
        <div className="p-3 bg-error-container text-on-error-container rounded-lg text-body-sm flex items-start gap-2">
          <span className="material-symbols-outlined text-[18px]">error</span><span>{formError}</span>
        </div>
      )}
      {isEdit && (
        <div className="flex flex-col gap-1.5">
          <label className="text-label-sm font-label-sm text-on-surface-variant">ID (No editable)</label>
          <input type="text" disabled
            className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm bg-surface-container cursor-not-allowed text-on-surface-variant font-mono text-[12px]"
            value={selectedTeacher?.id} />
        </div>
      )}
      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5 col-span-2">
          <label className="text-label-sm font-label-sm text-on-surface-variant">Nombre Completo *</label>
          <input type="text" className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright"
            placeholder="Ej: Carlos Ríos Pérez" value={form.nombre} onChange={(e) => handleNombreChange(e.target.value)} required />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-label-sm font-label-sm text-on-surface-variant">Correo (Auto-generado) *</label>
          <input type="email" className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright"
            placeholder="docente@iemc.edu.pe" value={form.email} onChange={(e) => setForm(p => ({ ...p, email: e.target.value }))} required />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-label-sm font-label-sm text-on-surface-variant">Contraseña (Numérica) *</label>
          <div className="flex gap-2">
            <input type="text" className="flex-1 px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright font-mono font-bold"
              placeholder="Solo números" value={form.contrasena} onChange={(e) => setForm(p => ({ ...p, contrasena: e.target.value.replace(/[^0-9]/g, '') }))} required />
            <button
              type="button"
              onClick={() => setForm(p => ({ ...p, contrasena: generateRandomPassword() }))}
              className="px-3 py-2 bg-surface-container hover:bg-surface-container-high border border-surface-container-highest rounded-lg text-body-sm text-primary transition-all flex items-center justify-center"
              title="Generar contraseña aleatoria"
            >
              <span className="material-symbols-outlined text-[18px]">refresh</span>
            </button>
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-label-sm font-label-sm text-on-surface-variant">Teléfono</label>
          <input type="text" className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright"
            placeholder="Ej: 987654321" value={form.telefono} onChange={(e) => setForm(p => ({ ...p, telefono: e.target.value }))} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-label-sm font-label-sm text-on-surface-variant">Departamento *</label>
          <input type="text" className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright"
            placeholder="Ej: Ciencias" value={form.departamento} onChange={(e) => setForm(p => ({ ...p, departamento: e.target.value }))} required />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-label-sm font-label-sm text-on-surface-variant">Estado</label>
          <div className="relative">
            <select className="appearance-none w-full px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer"
              value={form.estado} onChange={(e) => setForm(p => ({ ...p, estado: e.target.value }))}>
              <option value="Activo">Activo</option>
              <option value="Inactivo">Inactivo</option>
            </select>
            <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">arrow_drop_down</span>
          </div>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <label className="text-label-sm font-label-sm text-on-surface-variant">Cursos Asignados</label>
        <div className="flex flex-wrap gap-2">
          {cursosDisponibles.map(c => (
            <button key={c} type="button" onClick={() => toggleCurso(c)}
              className={`px-2.5 py-1 rounded-full text-label-sm font-label-sm border transition-all ${form.cursos.includes(c) ? 'bg-primary text-on-primary border-primary' : 'bg-surface-container text-on-surface-variant border-surface-container-highest hover:border-primary'}`}>
              {c}
            </button>
          ))}
        </div>
      </div>
      <div className="flex justify-end gap-3 mt-2">
        <button type="button" onClick={() => isEdit ? setIsEditOpen(false) : setIsRegisterOpen(false)}
          className="px-4 py-2 border border-outline-variant rounded-lg text-label-md font-label-md text-on-surface hover:bg-surface-container-low transition-colors">Cancelar</button>
        <button type="submit" disabled={formSubmitting}
          className="px-4 py-2 bg-primary text-on-primary rounded-lg hover:bg-surface-tint transition-colors text-label-md font-label-md disabled:opacity-50 flex items-center gap-1.5">
          {formSubmitting && <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-on-primary"></div>}
          {formSubmitting ? 'Guardando...' : isEdit ? 'Guardar Cambios' : 'Registrar Docente'}
        </button>
      </div>
    </form>
  );

  return (
    <div className="flex flex-col gap-section-gap max-w-max-content-width w-full mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-headline-xl font-headline-xl text-on-surface">Gestión de Docentes</h2>
          <p className="text-body-md font-body-md text-on-surface-variant mt-1">Directorio del personal docente activo y asignaciones de departamento.</p>
        </div>
        <button onClick={handleOpenRegister}
          className="flex items-center gap-2 bg-primary text-on-primary px-4 py-2 rounded-DEFAULT text-label-md font-label-md hover:bg-surface-tint transition-colors shadow-sm">
          <span className="material-symbols-outlined text-[18px]">add</span>Registrar Docente
        </button>
      </div>

      {/* Table */}
      <div className="bg-surface-container-lowest rounded-lg border border-surface-container-highest shadow-sm flex flex-col overflow-hidden">
        <div className="p-4 border-b border-surface-container-highest bg-surface-bright flex flex-col sm:flex-row gap-4 justify-between items-center">
          <div className="relative w-full sm:w-96 border border-surface-container-highest rounded-DEFAULT bg-surface-container-lowest flex items-center px-3 py-2 focus-within:border-primary transition-all">
            <span className="material-symbols-outlined text-on-surface-variant mr-2">search</span>
            <input className="w-full bg-transparent border-none p-0 text-body-md font-body-md text-on-surface placeholder:text-on-surface-variant focus:ring-0 focus:outline-none"
              placeholder="Buscar por nombre o departamento..." type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
          </div>
          <div className="flex gap-2 w-full sm:w-auto">
            <div className="relative">
              <select className="appearance-none border border-surface-container-highest pl-3 pr-8 py-2 rounded-DEFAULT text-label-md font-label-md text-on-surface-variant bg-surface-container-lowest focus:outline-none cursor-pointer"
                value={selectedDept} onChange={(e) => setSelectedDept(e.target.value)}>
                <option value="">Todos los Departamentos</option>
                {uniqueDepts.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
              <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">arrow_drop_down</span>
            </div>
            <div className="relative">
              <select className="appearance-none border border-surface-container-highest pl-3 pr-8 py-2 rounded-DEFAULT text-label-md font-label-md text-on-surface-variant bg-surface-container-lowest focus:outline-none cursor-pointer"
                value={selectedStatus} onChange={(e) => setSelectedStatus(e.target.value)}>
                <option value="">Todos los Estados</option>
                <option value="Activo">Activo</option>
                <option value="Inactivo">Inactivo</option>
              </select>
              <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">arrow_drop_down</span>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto w-full">
          {loading ? (
            <div className="flex items-center justify-center p-12">
              <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary"></div>
              <span className="ml-3 text-body-md text-on-surface-variant">Cargando docentes...</span>
            </div>
          ) : filteredTeachers.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-center">
              <span className="material-symbols-outlined text-surface-dim text-6xl mb-3">person_search</span>
              <h3 className="text-headline-md font-headline-md text-on-surface">No se encontraron docentes</h3>
              <p className="text-body-md text-on-surface-variant mt-1">Intenta ajustar los filtros de búsqueda.</p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low text-label-md font-label-md text-on-surface sticky top-0">
                <tr>
                  <th className="py-3 px-4 font-semibold border-b border-surface-container-highest">Perfil</th>
                  <th className="py-3 px-4 font-semibold border-b border-surface-container-highest">ID de Acceso</th>
                  <th className="py-3 px-4 font-semibold border-b border-surface-container-highest">Cursos Asignados</th>
                  <th className="py-3 px-4 font-semibold border-b border-surface-container-highest">Contacto</th>
                  <th className="py-3 px-4 font-semibold border-b border-surface-container-highest text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="text-body-sm font-body-sm text-on-surface divide-y divide-surface-container-highest">
                {filteredTeachers.map((t) => {
                  const initials = t.nombre.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
                  const style = getTeacherVisuals(t.nombre);
                  return (
                    <tr key={t.id} className="hover:bg-surface-container-low transition-colors group">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className={`w-10 h-10 rounded-full ${style.bg} ${style.text} flex-shrink-0 flex items-center justify-center font-bold border border-surface-container-highest`}>{initials}</div>
                          <div>
                            <p className="font-semibold text-body-md text-on-surface">{t.nombre}</p>
                            <p className="text-label-sm text-on-surface-variant">{t.departamento}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-on-surface-variant font-mono text-[12px]">{t.id.length > 8 ? `${t.id.slice(0, 8)}...` : t.id}</td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1">
                          {t.cursos && t.cursos.length > 0 ? (
                            t.cursos.map(c => (
                              <span key={c} className={`inline-flex items-center px-2 py-0.5 rounded-DEFAULT text-label-sm font-label-sm ${courseBadgeStyle[c] || 'bg-surface-container text-on-surface-variant'}`}>{c}</span>
                            ))
                          ) : (
                            <span className="text-label-sm text-on-surface-variant italic">Ninguno asignado</span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-on-surface">{t.email}</p>
                        <p className="text-on-surface-variant text-label-sm">{t.telefono || 'Sin teléfono'}</p>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button onClick={() => { setSelectedTeacher(t); setShowViewPassword(false); setIsViewOpen(true); }}
                            className="p-1.5 text-on-surface-variant hover:text-tertiary hover:bg-surface-container rounded-md transition-colors" title="Ver">
                            <span className="material-symbols-outlined text-[18px]">visibility</span>
                          </button>
                          <button onClick={() => openEdit(t)}
                            className="p-1.5 text-on-surface-variant hover:text-primary hover:bg-surface-container rounded-md transition-colors" title="Editar">
                            <span className="material-symbols-outlined text-[18px]">edit</span>
                          </button>
                          <button onClick={() => handleDelete(t.id, t.nombre)}
                            className="p-1.5 text-on-surface-variant hover:text-error hover:bg-error-container rounded-md transition-colors" title="Eliminar">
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
          <span>Mostrando {filteredTeachers.length} docentes</span>
          <div className="flex items-center gap-2">
            <button className="p-1 rounded hover:bg-surface-container-low transition-colors disabled:opacity-50" disabled><span className="material-symbols-outlined text-[20px]">chevron_left</span></button>
            <span className="px-2">Página 1 de 1</span>
            <button className="p-1 rounded hover:bg-surface-container-low transition-colors disabled:opacity-50" disabled><span className="material-symbols-outlined text-[20px]">chevron_right</span></button>
          </div>
        </div>
      </div>

      {/* Register Modal */}
      {isRegisterOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center sticky top-0">
              <h3 className="text-headline-md font-headline-md text-on-surface">Registrar Nuevo Docente</h3>
              <button onClick={() => setIsRegisterOpen(false)} className="text-on-surface-variant hover:text-on-surface p-1 rounded-full hover:bg-surface-container transition-colors">
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>
            {renderTeacherForm()}
          </div>
        </div>
      )}

      {/* View Modal */}
      {isViewOpen && selectedTeacher && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-md overflow-hidden shadow-2xl">
            <div className="p-6 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center">
              <h3 className="text-headline-md font-headline-md text-on-surface">Perfil del Docente</h3>
              <button onClick={() => setIsViewOpen(false)} className="text-on-surface-variant hover:text-on-surface p-1 rounded-full hover:bg-surface-container transition-colors">
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>
            <div className="p-6 flex flex-col items-center gap-4">
              {(() => {
                const style = getTeacherVisuals(selectedTeacher.nombre);
                const initials = selectedTeacher.nombre.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
                return (
                  <>
                    <div className={`w-20 h-20 rounded-full ${style.bg} ${style.text} flex items-center justify-center font-bold text-headline-lg border-2 border-surface-container-highest shadow-inner`}>{initials}</div>
                    <h4 className="text-headline-md font-semibold text-on-surface text-center">{selectedTeacher.nombre}</h4>
                    <p className="text-label-md font-label-md text-primary bg-primary/10 px-3 py-1 rounded-full">{selectedTeacher.departamento}</p>
                    <div className="w-full border-t border-surface-container-highest pt-4 space-y-3 text-body-sm">
                      {[
                        { label: 'ID de Acceso', value: selectedTeacher.id },
                        { label: 'Correo', value: selectedTeacher.email },
                        { label: 'Teléfono', value: selectedTeacher.telefono || 'Sin registro' },
                        { label: 'Estado', value: selectedTeacher.estado },
                      ].map(row => (
                        <div key={row.label} className="flex justify-between py-1 border-b border-surface-container-high">
                          <span className="text-on-surface-variant font-medium">{row.label}</span>
                          <span className="text-on-surface font-mono text-[12px]">{row.value}</span>
                        </div>
                      ))}
                      {/* Contraseña con toggle */}
                      <div className="flex justify-between items-center py-1">
                        <span className="text-on-surface-variant font-medium flex items-center gap-1.5">
                          <span className="material-symbols-outlined text-[16px] text-on-surface-variant">lock</span>
                          Contraseña de Acceso
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-on-surface font-mono font-bold tracking-widest">
                            {showViewPassword
                              ? (selectedTeacher.contrasena || 'Sin contraseña')
                              : '•'.repeat((selectedTeacher.contrasena || '------').length)}
                          </span>
                          <button
                            type="button"
                            onClick={() => setShowViewPassword(v => !v)}
                            className="p-1 text-on-surface-variant hover:text-primary hover:bg-surface-container rounded-md transition-colors"
                            title={showViewPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                          >
                            <span className="material-symbols-outlined text-[18px]">
                              {showViewPassword ? 'visibility_off' : 'visibility'}
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>
                    <div className="w-full">
                      <p className="text-label-sm font-label-sm text-on-surface-variant mb-2">Cursos Asignados</p>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedTeacher.cursos && selectedTeacher.cursos.length > 0
                          ? selectedTeacher.cursos.map(c => <span key={c} className={`px-2 py-0.5 rounded-full text-label-sm font-label-sm ${courseBadgeStyle[c] || 'bg-surface-container text-on-surface-variant'}`}>{c}</span>)
                          : <span className="text-on-surface-variant italic text-body-sm">Ninguno asignado</span>}
                      </div>
                    </div>
                    <div className="flex justify-end w-full gap-3 mt-2">
                      <button onClick={() => { setIsViewOpen(false); openEdit(selectedTeacher); }}
                        className="px-4 py-2 border border-outline-variant rounded-lg text-label-md font-label-md text-on-surface hover:bg-surface-container-low transition-colors flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[16px]">edit</span>Editar
                      </button>
                      <button onClick={() => setIsViewOpen(false)}
                        className="px-4 py-2 bg-primary text-on-primary rounded-lg hover:bg-surface-tint transition-colors text-label-md font-label-md">Cerrar</button>
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {isEditOpen && selectedTeacher && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center sticky top-0">
              <h3 className="text-headline-md font-headline-md text-on-surface">Editar Docente</h3>
              <button onClick={() => setIsEditOpen(false)} className="text-on-surface-variant hover:text-on-surface p-1 rounded-full hover:bg-surface-container transition-colors">
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>
            {renderTeacherForm(true)}
          </div>
        </div>
      )}
    </div>
  );
}
