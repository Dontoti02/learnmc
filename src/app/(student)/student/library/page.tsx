"use client";

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

interface StudentSession {
  id: string; // DNI
  nombre: string;
  email: string;
  grado: string;
  seccion: string;
  role: string;
}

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

const TIPO_META: Record<string, { icono: string; color: string; bg: string }> = {
  'PDF': { icono: 'picture_as_pdf', color: 'text-error', bg: 'bg-error-container/20' },
  'Video': { icono: 'video_file', color: 'text-tertiary', bg: 'bg-tertiary-fixed/15' },
  'Documento': { icono: 'description', color: 'text-primary', bg: 'bg-primary-fixed/15' },
};

export default function StudentLibraryPage() {
  const [student, setStudent] = useState<StudentSession | null>(null);
  const [loading, setLoading] = useState(true);

  const [resources, setResources] = useState<Resource[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCourse, setSelectedCourse] = useState('');
  const [selectedType, setSelectedType] = useState('Todo');

  const loadLibraryData = async (grado: string) => {
    try {
      setLoading(true);

      // Query resources that match the student's grade or are generic ("Todos")
      const { data, error } = await supabase
        .from('biblioteca')
        .select('*')
        .or(`grado.eq.${grado},grado.eq.Todos`)
        .order('titulo', { ascending: true });

      if (error) throw error;

      setResources((data as unknown as Resource[]) || []);

    } catch (err) {
      console.error('Error cargando biblioteca del estudiante:', err);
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
          loadLibraryData(parsed.grado);
        } else {
          window.location.href = '/login';
        }
      } else {
        window.location.href = '/login';
      }
    } catch (err) {
      console.error('Error cargando sesión de estudiante en biblioteca:', err);
      window.location.href = '/login';
    }
  }, []);

  const handleDownload = async (r: Resource) => {
    try {
      // Increment downloads count in DB
      const { error } = await supabase
        .from('biblioteca')
        .update({ descargas: (r.descargas || 0) + 1 })
        .eq('id', r.id);

      if (error) throw error;

      // Update state
      setResources(prev => prev.map(res => res.id === r.id ? { ...res, descargas: (res.descargas || 0) + 1 } : res));
      
      if (r.archivo_url) {
        // Trigger browser download
        const link = document.createElement('a');
        link.href = r.archivo_url;
        link.target = '_blank';
        link.download = r.titulo;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } else {
        alert(`Descargando: ${r.titulo}\n(Formato: ${r.tipo} · Tamaño: ${r.tamano})`);
      }

    } catch (err) {
      console.error('Error al descargar archivo:', err);
      alert('Error de conexión al descargar el archivo.');
    }
  };

  // Get unique courses from resources for filtering
  const uniqueCourses = Array.from(new Set(resources.map(r => r.curso))).filter(Boolean);

  // Filter resources
  const filteredResources = resources.filter(r => {
    const matchesSearch = r.titulo.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          r.curso.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCourse = selectedCourse === '' || selectedCourse === 'Todos los cursos' || r.curso === selectedCourse;
    const matchesType = selectedType === 'Todo' || r.tipo === selectedType;

    return matchesSearch && matchesCourse && matchesType;
  });

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
        <p className="text-body-md text-on-surface-variant font-medium animate-pulse">Cargando biblioteca...</p>
      </div>
    );
  }

  if (!student) return null;

  return (
    <div className="flex flex-col gap-section-gap max-w-max-content-width w-full mx-auto animate-in fade-in duration-200">
      <div>
        <h2 className="text-headline-xl font-headline-xl text-on-surface">Biblioteca Virtual</h2>
        <p className="text-body-md font-body-md text-on-surface-variant mt-1">
          Catálogo de recursos educativos disponibles para tu grado ({student.grado} Grado).
        </p>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-wrap gap-3 p-4 bg-surface-container-lowest rounded-lg border border-surface-container-highest shadow-sm">
        <div className="relative flex-1 min-w-[200px]">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]">search</span>
          <input 
            className="w-full pl-9 pr-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright" 
            placeholder="Buscar libros, recursos, temas..." 
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
        </div>
        
        {/* Course Filter */}
        <div className="relative">
          <select 
            className="appearance-none pl-3 pr-8 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary bg-surface-bright text-on-surface cursor-pointer min-w-[150px]"
            value={selectedCourse}
            onChange={e => setSelectedCourse(e.target.value)}
          >
            <option value="">Todos los cursos</option>
            {uniqueCourses.map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">arrow_drop_down</span>
        </div>

        {/* Type Filter Buttons */}
        <div className="flex gap-1.5 flex-wrap">
          {['Todo', 'PDF', 'Video', 'Documento'].map(type => (
            <button 
              key={type} 
              onClick={() => setSelectedType(type)}
              className={`px-3 py-1.5 rounded-lg text-label-sm font-semibold transition-all cursor-pointer ${selectedType === type ? 'bg-primary text-on-primary' : 'border border-surface-container-highest text-on-surface-variant hover:bg-surface-container'}`}
            >
              {type}
            </button>
          ))}
        </div>
      </div>

      {/* Resources Grid */}
      {filteredResources.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-4 text-center bg-surface-container-lowest border border-surface-container-highest rounded-xl shadow-sm">
          <span className="material-symbols-outlined text-surface-dim text-6xl mb-3">library_books</span>
          <h3 className="text-headline-md font-headline-md text-on-surface">Biblioteca vacía</h3>
          <p className="text-body-md text-on-surface-variant mt-1">No se encontraron materiales para los criterios seleccionados.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-gutter">
          {filteredResources.map((r) => {
            const meta = TIPO_META[r.tipo] || { icono: 'description', color: 'text-primary', bg: 'bg-primary-fixed/15' };
            return (
              <div key={r.id} className="bg-surface-container-lowest rounded-2xl border border-surface-container-highest hover:shadow-lg transition-all elevation-1 group flex flex-col overflow-hidden h-full">
                {/* Cover Area */}
                <div className="w-full aspect-[4/3] sm:aspect-[3/2] bg-surface-container relative overflow-hidden border-b border-surface-container-highest flex-shrink-0 flex items-center justify-center">
                  {r.portada_url ? (
                    <img src={r.portada_url} alt={r.titulo} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                  ) : (
                    <div className={`w-full h-full ${meta.bg} flex items-center justify-center opacity-70`}>
                      <span className={`material-symbols-outlined text-[64px] ${meta.color}`} style={{ fontVariationSettings: "'FILL' 1" }}>
                        {meta.icono}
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
                  <h3 className="text-body-lg font-bold text-on-surface leading-tight mb-3 group-hover:text-primary transition-colors line-clamp-2" title={r.titulo}>
                    {r.titulo}
                  </h3>
                  
                  <div className="flex flex-wrap gap-1.5 mb-4 mt-auto">
                    <span className="text-[11px] font-semibold text-tertiary bg-tertiary-fixed/30 px-2.5 py-1 rounded-md">{r.curso}</span>
                    {r.grado === 'Todos' && (
                      <span className="text-[11px] font-semibold text-secondary bg-secondary-fixed/20 px-2.5 py-1 rounded-md">General</span>
                    )}
                  </div>
                  
                  <div className="flex justify-between text-label-sm text-on-surface-variant pt-3 border-t border-surface-container-highest mb-4">
                    <span className="flex items-center gap-1.5"><span className="material-symbols-outlined text-[15px]">storage</span>{r.tamano}</span>
                    <span className="flex items-center gap-1.5"><span className="material-symbols-outlined text-[15px]">download</span>{r.descargas || 0} descargas</span>
                  </div>
                  
                  <button 
                    onClick={() => handleDownload(r)}
                    className="w-full flex items-center justify-center gap-2 py-2.5 bg-primary/10 text-primary hover:bg-primary hover:text-on-primary text-label-md font-bold rounded-xl transition-all cursor-pointer mt-auto"
                  >
                    <span className="material-symbols-outlined text-[20px]">download</span>
                    <span>Descargar Archivo</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
