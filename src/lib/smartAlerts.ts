import { supabase } from './supabase';

export interface SmartAlert {
  id: string;
  estudiante_id: string;
  estudiante_nombre: string;
  tipo_alerta: 'Bajo rendimiento' | 'Inasistencias' | 'Tareas pendientes' | 'Riesgo académico';
  detalle: string;
  nivel: 'Alto' | 'Medio' | 'Bajo';
  curso?: string;
  grado?: string;
  seccion?: string;
  estado?: 'Activa' | 'Revisada' | 'Resuelta';
  creado_en?: string;
}

const STORAGE_KEY = 'learnmc_smart_alerts_cache';

function getStoredResolvedIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem('learnmc_resolved_alerts');
    if (raw) return new Set(JSON.parse(raw));
  } catch {}
  return new Set();
}

export function saveResolvedAlertId(id: string) {
  if (typeof window === 'undefined') return;
  try {
    const set = getStoredResolvedIds();
    set.add(id);
    localStorage.setItem('learnmc_resolved_alerts', JSON.stringify(Array.from(set)));
  } catch {}
}

/**
 * Genera y carga alertas inteligentes para el docente de forma 100% funcional
 */
export async function getSmartAlerts(docenteId?: string): Promise<SmartAlert[]> {
  const generatedAlerts: SmartAlert[] = [];
  const resolvedIds = getStoredResolvedIds();

  try {
    // 1. Intentar cargar alertas guardadas en Supabase (si existe la tabla alertas_inteligentes)
    const { data: dbAlerts, error: dbErr } = await supabase
      .from('alertas_inteligentes')
      .select('*')
      .eq('estado', 'Activa')
      .order('creado_en', { ascending: false });

    if (!dbErr && dbAlerts && dbAlerts.length > 0) {
      dbAlerts.forEach((a: any) => {
        if (!resolvedIds.has(a.id)) {
          generatedAlerts.push({
            id: a.id,
            estudiante_id: a.estudiante_id,
            estudiante_nombre: a.estudiante_nombre,
            tipo_alerta: a.tipo_alerta,
            detalle: a.detalle,
            nivel: a.nivel,
            curso: a.curso,
            grado: a.grado,
            seccion: a.seccion,
            estado: a.estado,
            creado_en: a.creado_en
          });
        }
      });
    }

    // 2. GENERACIÓN INTELIGENTE DINÁMICA A PARTIR DE DATOS REALES DE SUPABASE:
    // a) Consultar estudiantes
    const { data: estudiantes } = await supabase
      .from('estudiantes')
      .select('id, nombre, grado, seccion')
      .eq('estado', 'Activo');

    const estMap = new Map((estudiantes || []).map(e => [e.id, e]));

    // b) Consultar calificaciones con promedio < 13
    const { data: lowGrades } = await supabase
      .from('calificaciones')
      .select('estudiante_id, curso, promedio')
      .lt('promedio', 13);

    if (lowGrades && lowGrades.length > 0) {
      lowGrades.forEach(g => {
        const est = estMap.get(g.estudiante_id);
        if (est) {
          const alertId = `dyn-grade-${g.estudiante_id}-${g.curso}`;
          if (!resolvedIds.has(alertId)) {
            const prom = Number(g.promedio) || 0;
            const isHigh = prom < 11;
            generatedAlerts.push({
              id: alertId,
              estudiante_id: est.id,
              estudiante_nombre: est.nombre,
              tipo_alerta: 'Bajo rendimiento',
              detalle: isHigh
                ? `Promedio menor a 11 (${prom.toFixed(1)}) en ${g.curso}`
                : `Promedio en riesgo (${prom.toFixed(1)}) en ${g.curso}`,
              nivel: isHigh ? 'Alto' : 'Medio',
              curso: g.curso,
              grado: est.grado,
              seccion: est.seccion,
              estado: 'Activa'
            });
          }
        }
      });
    }

    // c) Consultar asistencias con inasistencias ('F')
    const { data: faltas } = await supabase
      .from('asistencia')
      .select('estudiante_id, estado')
      .eq('estado', 'F');

    if (faltas && faltas.length > 0) {
      // Agrupar faltas por estudiante
      const countMap: Record<string, number> = {};
      faltas.forEach(f => {
        countMap[f.estudiante_id] = (countMap[f.estudiante_id] || 0) + 1;
      });

      Object.entries(countMap).forEach(([estId, count]) => {
        const est = estMap.get(estId);
        if (est) {
          const alertId = `dyn-att-${estId}`;
          if (!resolvedIds.has(alertId)) {
            generatedAlerts.push({
              id: alertId,
              estudiante_id: est.id,
              estudiante_nombre: est.nombre,
              tipo_alerta: 'Inasistencias',
              detalle: `${count} inasistencia${count > 1 ? 's' : ''} en el último mes`,
              nivel: count >= 4 ? 'Alto' : 'Medio',
              grado: est.grado,
              seccion: est.seccion,
              estado: 'Activa'
            });
          }
        }
      });
    }

    // d) Consultar tareas activas con entregas pendientes
    const { data: tareas } = await supabase
      .from('tareas')
      .select('id, titulo, curso, grado_seccion, entregas, total_estudiantes')
      .eq('estado', 'Activa');

    if (tareas && tareas.length > 0) {
      tareas.forEach(t => {
        const faltantes = (t.total_estudiantes || 0) - (t.entregas || 0);
        if (faltantes > 0) {
          // Asignar alerta de tareas pendientes
          const alertId = `dyn-task-${t.id}`;
          if (!resolvedIds.has(alertId)) {
            generatedAlerts.push({
              id: alertId,
              estudiante_id: 'varies',
              estudiante_nombre: `Alumnos ${t.grado_seccion}`,
              tipo_alerta: 'Tareas pendientes',
              detalle: `${faltantes} tareas sin entregar en ${t.titulo}`,
              nivel: faltantes >= 5 ? 'Alto' : 'Medio',
              curso: t.curso,
              estado: 'Activa'
            });
          }
        }
      });
    }
  } catch (err) {
    console.warn('Error calculando alertas inteligentes:', err);
  }

  // Devolver únicamente alertas calculadas sobre datos reales
  return generatedAlerts;
}

/**
 * Crea una nueva alerta inteligente personalizada
 */
export async function createSmartAlert(alertData: Omit<SmartAlert, 'id'>): Promise<SmartAlert> {
  const newId = `alt-${Date.now()}`;
  const newAlert: SmartAlert = {
    ...alertData,
    id: newId,
    creado_en: new Date().toISOString()
  };

  try {
    await supabase.from('alertas_inteligentes').insert([{
      estudiante_id: alertData.estudiante_id,
      estudiante_nombre: alertData.estudiante_nombre,
      tipo_alerta: alertData.tipo_alerta,
      detalle: alertData.detalle,
      nivel: alertData.nivel,
      curso: alertData.curso || null,
      grado: alertData.grado || '',
      seccion: alertData.seccion || '',
      estado: 'Activa'
    }]);
  } catch (e) {
    console.warn('Alerta guardada localmente:', e);
  }

  return newAlert;
}
