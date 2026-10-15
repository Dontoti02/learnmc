import { supabase } from './supabase';

export interface CourseAssignment {
  id: string;
  curso_id?: string | null;
  curso_nombre: string;
  docente_id: string;
  docente_nombre?: string;
  docente_depto?: string;
  grado: string;
  seccion: string;
  turno: string;
  alumnos_count?: number;
  creado_en?: string;
}

const STORAGE_KEY = 'learnmc_curso_asignaciones_cache';

function getLocalCache(): CourseAssignment[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        // Filtrar datos semillas previos y datos huérfanos
        return parsed.filter(a => a && !String(a.id).startsWith('seed-'));
      }
    }
  } catch (e) {
    console.error('Error leyendo asignaciones de localStorage:', e);
  }
  return [];
}

function saveLocalCache(list: CourseAssignment[]) {
  if (typeof window === 'undefined') return;
  try {
    // Filtrar siempre datos de prueba
    const cleanList = list.filter(a => a && !String(a.id).startsWith('seed-'));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanList));
  } catch (e) {
    console.error('Error guardando asignaciones en localStorage:', e);
  }
}

/**
 * Carga las asignaciones de cursos a docentes desde datos reales
 * @param docenteId opcional para filtrar por un docente específico
 */
export async function getCourseAssignments(docenteId?: string): Promise<{ data: CourseAssignment[]; isFromSupabase: boolean }> {
  try {
    // 1. Cargar desde Supabase
    let query = supabase.from('curso_asignaciones').select('*');
    if (docenteId) {
      query = query.eq('docente_id', docenteId);
    }
    const { data: dbData, error: dbError } = await query;

    if (!dbError && dbData !== null) {
      if (dbData.length === 0) {
        saveLocalCache([]);
        return { data: [], isFromSupabase: true };
      }

      // Obtener nombres de docentes si faltan
      const { data: docentes } = await supabase.from('docentes').select('id, nombre, departamento');
      const docMap = new Map((docentes || []).map(d => [d.id, d]));

      // Obtener cantidad de alumnos de grados_secciones
      const { data: secData } = await supabase.from('grados_secciones').select('grado, seccion, alumnos_count');
      const secMap = new Map((secData || []).map(s => [`${s.grado}-${s.seccion}`, s.alumnos_count]));

      const enriched: CourseAssignment[] = dbData.map((row: any) => {
        const doc = docMap.get(row.docente_id);
        const count = secMap.get(`${row.grado}-${row.seccion}`) || 0;
        return {
          id: row.id,
          curso_id: row.curso_id,
          curso_nombre: row.curso_nombre,
          docente_id: row.docente_id,
          docente_nombre: doc?.nombre || 'Docente asignado',
          docente_depto: doc?.departamento || '',
          grado: row.grado,
          seccion: row.seccion,
          turno: row.turno || 'Mañana',
          alumnos_count: count,
          creado_en: row.creado_en
        };
      });

      // Guardar respaldo local limpio
      saveLocalCache(enriched);
      return { data: enriched, isFromSupabase: true };
    }

    if (dbError) {
      console.warn('Nota: curso_asignaciones en Supabase:', dbError.message);
    }
  } catch (err) {
    console.warn('Error conectando a curso_asignaciones en Supabase:', err);
  }

  // Si hubo error de conexión, usar caché local (sin datos de prueba)
  const cached = getLocalCache();
  const filtered = docenteId ? cached.filter(a => a.docente_id === docenteId) : cached;
  return { data: filtered, isFromSupabase: false };
}

/**
 * Guarda o crea una nueva asignación de curso a docente
 */
export async function createCourseAssignment(assignment: {
  curso_id?: string;
  curso_nombre: string;
  docente_id: string;
  docente_nombre?: string;
  docente_depto?: string;
  grado: string;
  seccion: string;
  turno: string;
}): Promise<{ success: boolean; data?: CourseAssignment; error?: string }> {
  try {
    // 1. Intentar insertar en Supabase
    const { data: dbData, error: dbError } = await supabase
      .from('curso_asignaciones')
      .insert([{
        curso_id: assignment.curso_id || null,
        curso_nombre: assignment.curso_nombre,
        docente_id: assignment.docente_id,
        grado: assignment.grado,
        seccion: assignment.seccion,
        turno: assignment.turno
      }])
      .select()
      .single();

    // 2. Sincronizar columna cursos en la tabla docentes si es necesario
    try {
      const { data: docData } = await supabase
        .from('docentes')
        .select('cursos')
        .eq('id', assignment.docente_id)
        .single();
      
      if (docData) {
        const currentCursos = docData.cursos || [];
        if (!currentCursos.includes(assignment.curso_nombre)) {
          await supabase
            .from('docentes')
            .update({ cursos: [...currentCursos, assignment.curso_nombre] })
            .eq('id', assignment.docente_id);
        }
      }
    } catch (e) {
      console.warn('Error sincronizando docentes.cursos:', e);
    }

    // Consultar cantidad real de alumnos en la sección
    let realCount = 0;
    try {
      const { data: sec } = await supabase
        .from('grados_secciones')
        .select('alumnos_count')
        .eq('grado', assignment.grado)
        .eq('seccion', assignment.seccion)
        .maybeSingle();
      if (sec?.alumnos_count) {
        realCount = sec.alumnos_count;
      } else {
        const { count } = await supabase
          .from('estudiantes')
          .select('id', { count: 'exact', head: true })
          .eq('grado', assignment.grado)
          .eq('seccion', assignment.seccion);
        realCount = count || 0;
      }
    } catch (e) {}

    const newId = dbData?.id || `assign-${Date.now()}`;
    const newAssignment: CourseAssignment = {
      id: newId,
      curso_id: assignment.curso_id,
      curso_nombre: assignment.curso_nombre,
      docente_id: assignment.docente_id,
      docente_nombre: assignment.docente_nombre || 'Docente',
      docente_depto: assignment.docente_depto || '',
      grado: assignment.grado,
      seccion: assignment.seccion,
      turno: assignment.turno,
      alumnos_count: realCount,
      creado_en: new Date().toISOString()
    };

    // Actualizar cache local
    const currentCache = getLocalCache();
    const updated = [newAssignment, ...currentCache.filter(a => a.id !== newId)];
    saveLocalCache(updated);

    return { success: true, data: newAssignment };
  } catch (err: any) {
    console.error('Error al crear asignación:', err);
    return { success: false, error: err.message || 'Error desconocido al asignar curso' };
  }
}

/**
 * Elimina una asignación de curso
 */
export async function deleteCourseAssignment(id: string): Promise<boolean> {
  try {
    // Intentar borrar en Supabase
    await supabase.from('curso_asignaciones').delete().eq('id', id);

    // Actualizar cache local
    const current = getLocalCache();
    saveLocalCache(current.filter(a => a.id !== id));
    return true;
  } catch (e) {
    console.error('Error eliminando asignación:', e);
    const current = getLocalCache();
    saveLocalCache(current.filter(a => a.id !== id));
    return true;
  }
}
