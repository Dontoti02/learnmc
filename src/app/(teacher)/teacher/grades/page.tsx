"use client";

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { getCourseAssignments } from '@/lib/courseAssignments';

interface TeacherSession {
  id: string;
  nombre: string;
  email: string;
  departamento: string;
  cursos: string[];
  role: string;
}

interface MySection {
  id: string;
  grado: string;
  seccion: string;
  turno: string;
  alumnos_count: number;
}

interface Student {
  id: string; // DNI
  nombre: string;
  grado: string;
  seccion: string;
}

interface GradeState {
  id?: string; // DB row ID if exists
  nota_1: number | '';
  nota_2: number | '';
  nota_3: number | '';
  promedio: number | '';
  isDirty: boolean;
}

const statusStyle: Record<string, string> = {
  'Aprobado': 'bg-secondary-container/20 text-on-secondary-container border border-secondary/20',
  'En Riesgo': 'bg-error-container text-on-error-container border border-error/20',
  'Sobresaliente': 'bg-tertiary-fixed text-on-tertiary-fixed-variant border border-tertiary/20',
  'Sin Evaluar': 'bg-surface-container text-on-surface-variant'
};

const getStudentStatus = (avg: number | '') => {
  if (avg === '') return 'Sin Evaluar';
  if (avg >= 18) return 'Sobresaliente';
  if (avg >= 11) return 'Aprobado';
  return 'En Riesgo';
};

const gradeColor = (n: number | '') => {
  if (n === '') return 'text-on-surface-variant italic';
  return n >= 13 ? 'text-primary font-semibold' : n >= 11 ? 'text-on-surface font-semibold' : 'text-error font-semibold';
};

export default function TeacherGradesPage() {
  const [teacher, setTeacher] = useState<TeacherSession | null>(null);
  const [sections, setSections] = useState<MySection[]>([]);
  const [selectedSection, setSelectedSection] = useState('');
  const [selectedCourse, setSelectedCourse] = useState('');
  const [selectedPeriod, setSelectedPeriod] = useState('1er Bimestre');
  const [searchQuery, setSearchQuery] = useState('');
  
  const [students, setStudents] = useState<Student[]>([]);
  const [grades, setGrades] = useState<Record<string, GradeState>>({});
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState({ text: '', type: '' });

  const [availableCourses, setAvailableCourses] = useState<string[]>([]);

  // Fetch sections assigned to teacher (both homeroom and assigned courses)
  const loadSections = async (docenteId: string, parsedTeacher?: TeacherSession) => {
    try {
      setLoading(true);
      const { data } = await supabase
        .from('grados_secciones')
        .select('id, grado, seccion, turno, alumnos_count')
        .eq('docente_id', docenteId)
        .order('grado')
        .order('seccion');

      const { data: assignedCourses } = await getCourseAssignments(docenteId);

      const sectionMap = new Map<string, MySection>();
      (data || []).forEach(s => sectionMap.set(`${s.grado}-${s.seccion}`, s));
      (assignedCourses || []).forEach(ac => {
        const key = `${ac.grado}-${ac.seccion}`;
        if (!sectionMap.has(key)) {
          sectionMap.set(key, {
            id: ac.id,
            grado: ac.grado,
            seccion: ac.seccion,
            turno: ac.turno || 'Mañana',
            alumnos_count: ac.alumnos_count || 30
          });
        }
      });

      const mySections: MySection[] = Array.from(sectionMap.values());
      setSections(mySections);

      const combinedCourses = Array.from(new Set([
        ...(parsedTeacher?.cursos || teacher?.cursos || []),
        ...assignedCourses.map(ac => ac.curso_nombre)
      ])).filter(Boolean);

      setAvailableCourses(combinedCourses);
      if (combinedCourses.length > 0) {
        setSelectedCourse(prev => prev || combinedCourses[0]);
      }

      if (mySections.length > 0) {
        setSelectedSection(`${mySections[0].grado}-${mySections[0].seccion}`);
      } else {
        setLoading(false);
      }
    } catch (err) {
      console.error('Error cargando secciones:', err);
      setLoading(false);
    }
  };

  // Load session from localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem('session_user');
      if (raw) {
        const parsed: TeacherSession = JSON.parse(raw);
        setTeacher(parsed);
        if (parsed.cursos && parsed.cursos.length > 0) {
          setSelectedCourse(parsed.cursos[0]);
        }
        loadSections(parsed.id, parsed);
      } else {
        setLoading(false);
      }
    } catch (err) {
      console.error('Error al cargar la sesión del docente:', err);
      setLoading(false);
    }
  }, []);

  // Load students and grades when section, course, or period changes
  useEffect(() => {
    if (!selectedSection || !selectedCourse || !selectedPeriod) return;

    const loadGradesData = async () => {
      try {
        setLoading(true);
        setSaveMessage({ text: '', type: '' });
        const [grado, seccion] = selectedSection.split('-');

        // 1. Load students in this section
        const { data: studentsData, error: studentsErr } = await supabase
          .from('estudiantes')
          .select('id, nombre, grado, seccion')
          .eq('grado', grado)
          .eq('seccion', seccion)
          .order('nombre', { ascending: true });

        if (studentsErr) throw studentsErr;
        const currentStudents = studentsData || [];
        setStudents(currentStudents);

        if (currentStudents.length === 0) {
          setGrades({});
          setLoading(false);
          return;
        }

        const studentIds = currentStudents.map(s => s.id);

        // 2. Load grades in selected course and period for these students
        const { data: gradesData, error: gradesErr } = await supabase
          .from('calificaciones')
          .select('id, estudiante_id, nota_1, nota_2, nota_3, promedio')
          .eq('curso', selectedCourse)
          .eq('periodo', selectedPeriod)
          .in('estudiante_id', studentIds);

        if (gradesErr) throw gradesErr;

        // Map database records to state
        const initialGradesState: Record<string, GradeState> = {};
        currentStudents.forEach(student => {
          const rec = gradesData?.find(g => g.estudiante_id === student.id);
          initialGradesState[student.id] = {
            id: rec?.id,
            nota_1: rec?.nota_1 !== null && rec?.nota_1 !== undefined ? Number(rec.nota_1) : '',
            nota_2: rec?.nota_2 !== null && rec?.nota_2 !== undefined ? Number(rec.nota_2) : '',
            nota_3: rec?.nota_3 !== null && rec?.nota_3 !== undefined ? Number(rec.nota_3) : '',
            promedio: rec?.promedio !== null && rec?.promedio !== undefined ? Number(rec.promedio) : '',
            isDirty: false
          };
        });

        setGrades(initialGradesState);

      } catch (err) {
        console.error('Error cargando calificaciones:', err);
      } finally {
        setLoading(false);
      }
    };

    loadGradesData();
  }, [selectedSection, selectedCourse, selectedPeriod]);

  // Recalculate average in real-time
  const calculateAverage = (nota1: number | '', nota2: number | '', nota3: number | ''): number | '' => {
    const gradesList = [nota1, nota2, nota3].filter((n): n is number => n !== '');
    if (gradesList.length === 0) return '';
    const sum = gradesList.reduce((acc, curr) => acc + curr, 0);
    return Math.round((sum / gradesList.length) * 10) / 10;
  };

  // Handle cell edit
  const handleGradeChange = (studentId: string, field: 'nota_1' | 'nota_2' | 'nota_3', valString: string) => {
    let val: number | '' = '';
    if (valString !== '') {
      const parsed = parseFloat(valString);
      if (isNaN(parsed) || parsed < 0 || parsed > 20) return; // Constraint: must be 0-20
      val = parsed;
    }

    setGrades(prev => {
      const current = prev[studentId] || { nota_1: '', nota_2: '', nota_3: '', promedio: '', isDirty: false };
      const updatedItem = {
        ...current,
        [field]: val,
        isDirty: true
      };
      updatedItem.promedio = calculateAverage(updatedItem.nota_1, updatedItem.nota_2, updatedItem.nota_3);
      return {
        ...prev,
        [studentId]: updatedItem
      };
    });
  };

  // Save changes to Supabase
  const handleSaveGrades = async () => {
    const dirtyStudentIds = Object.keys(grades).filter(id => grades[id].isDirty);
    
    if (dirtyStudentIds.length === 0) {
      setSaveMessage({ text: 'No hay calificaciones modificadas por guardar.', type: 'error' });
      return;
    }

    setSaving(true);
    setSaveMessage({ text: '', type: '' });

    try {
      const updates = [];
      const inserts = [];

      for (const studentId of dirtyStudentIds) {
        const row = grades[studentId];
        const nota_1 = row.nota_1 === '' ? null : row.nota_1;
        const nota_2 = row.nota_2 === '' ? null : row.nota_2;
        const nota_3 = row.nota_3 === '' ? null : row.nota_3;
        const promedio = row.promedio === '' ? null : row.promedio;

        if (row.id) {
          // Update existing row
          updates.push(
            supabase
              .from('calificaciones')
              .update({ nota_1, nota_2, nota_3, promedio })
              .eq('id', row.id)
          );
        } else {
          // Insert new row
          inserts.push(
            supabase
              .from('calificaciones')
              .insert([{
                estudiante_id: studentId,
                curso: selectedCourse,
                periodo: selectedPeriod,
                nota_1,
                nota_2,
                nota_3,
                promedio
              }])
              .select('id')
          );
        }
      }

      // Execute all updates and inserts
      const updateResults = await Promise.all(updates);
      const insertResults = await Promise.all(inserts);

      // Check for errors in updates
      for (const res of updateResults) {
        if (res.error) throw res.error;
      }

      // Check for errors in inserts & capture their new row IDs
      const newGradesState = { ...grades };
      for (let i = 0; i < insertResults.length; i++) {
        const res = insertResults[i];
        if (res.error) throw res.error;
        
        // Match back the inserted ID to state
        if (res.data && res.data.length > 0) {
          const insertedRow = res.data[0];
          const correspondingStudentId = dirtyStudentIds.filter(id => !grades[id].id)[i];
          if (correspondingStudentId) {
            newGradesState[correspondingStudentId].id = insertedRow.id;
          }
        }
      }

      // Mark all saved records as clean
      dirtyStudentIds.forEach(id => {
        newGradesState[id].isDirty = false;
      });

      setGrades(newGradesState);
      setSaveMessage({ text: 'Calificaciones guardadas exitosamente.', type: 'success' });
    } catch (err: any) {
      console.error('Error al guardar calificaciones:', err);
      setSaveMessage({ text: `Error al guardar: ${err.message || err}`, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  // Filter students based on search query
  const filteredStudents = students.filter(s => 
    s.nombre.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.id.includes(searchQuery)
  );

  // Calculate dynamic KPIs
  const activeGradesArray = Object.values(grades);
  const evaluatedCount = activeGradesArray.filter(g => g.promedio !== '').length;
  const totalStudentsCount = students.length;
  const pctEvaluated = totalStudentsCount > 0 ? Math.round((evaluatedCount / totalStudentsCount) * 100) : 0;
  
  const validAverages = activeGradesArray.map(g => g.promedio).filter((p): p is number => p !== '');
  const sectionAverage = validAverages.length > 0 
    ? Math.round((validAverages.reduce((sum, v) => sum + v, 0) / validAverages.length) * 10) / 10
    : 0;

  const approvedCount = activeGradesArray.filter(g => g.promedio !== '' && g.promedio >= 11).length;
  const atRiskCount = activeGradesArray.filter(g => g.promedio !== '' && g.promedio < 11).length;

  const isAnyDirty = Object.values(grades).some(g => g.isDirty);

  return (
    <div className="flex flex-col gap-section-gap max-w-max-content-width w-full mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-headline-xl font-headline-xl text-on-surface">Registro de Calificaciones</h2>
          <p className="text-body-md font-body-md text-on-surface-variant mt-1">
            Ingresa y gestiona las calificaciones bimestrales de tus estudiantes.
          </p>
        </div>
        <div>
          <button
            onClick={handleSaveGrades}
            disabled={!isAnyDirty || saving}
            className="flex items-center gap-2 bg-primary text-on-primary hover:bg-surface-tint disabled:opacity-50 disabled:cursor-not-allowed px-5 py-2.5 rounded-lg text-label-md font-semibold transition-all shadow-sm"
          >
            {saving ? (
              <div className="animate-spin rounded-full h-4 w-4 border-2 border-t-transparent border-on-primary" />
            ) : (
              <span className="material-symbols-outlined text-[18px]">save</span>
            )}
            <span>{saving ? 'Guardando...' : 'Guardar Cambios'}</span>
          </button>
        </div>
      </div>

      {/* Selector & Filter Bar */}
      <div className="flex flex-wrap items-center gap-4 p-4 bg-surface-container-lowest rounded-xl border border-surface-container-highest shadow-sm">
        {/* Section Selector */}
        <div className="flex flex-col gap-1">
          <label className="text-label-sm font-semibold text-on-surface-variant">Sección</label>
          <div className="relative">
            <select
              className="appearance-none pl-3 pr-9 py-2 border border-surface-container-highest rounded-lg text-body-sm font-medium focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer min-w-[150px]"
              value={selectedSection}
              onChange={(e) => setSelectedSection(e.target.value)}
            >
              {sections.map(s => (
                <option key={`${s.grado}-${s.seccion}`} value={`${s.grado}-${s.seccion}`}>
                  {s.grado} Grado - "{s.seccion}"
                </option>
              ))}
            </select>
            <span className="material-symbols-outlined absolute right-2.5 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[20px]">arrow_drop_down</span>
          </div>
        </div>

        {/* Course Selector */}
        <div className="flex flex-col gap-1">
          <label className="text-label-sm font-semibold text-on-surface-variant">Curso</label>
          <div className="relative">
            <select
              className="appearance-none pl-3 pr-9 py-2 border border-surface-container-highest rounded-lg text-body-sm font-medium focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer min-w-[180px]"
              value={selectedCourse}
              onChange={(e) => setSelectedCourse(e.target.value)}
            >
              {(availableCourses.length > 0 ? availableCourses : (teacher?.cursos || [])).map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <span className="material-symbols-outlined absolute right-2.5 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[20px]">arrow_drop_down</span>
          </div>
        </div>

        {/* Period Selector */}
        <div className="flex flex-col gap-1">
          <label className="text-label-sm font-semibold text-on-surface-variant">Periodo Académico</label>
          <div className="relative">
            <select
              className="appearance-none pl-3 pr-9 py-2 border border-surface-container-highest rounded-lg text-body-sm font-medium focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer min-w-[160px]"
              value={selectedPeriod}
              onChange={(e) => setSelectedPeriod(e.target.value)}
            >
              {['1er Bimestre', '2do Bimestre', '3er Bimestre', '4to Bimestre'].map(p => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
            <span className="material-symbols-outlined absolute right-2.5 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[20px]">arrow_drop_down</span>
          </div>
        </div>

        {/* Search Input */}
        <div className="flex flex-col gap-1 flex-1 min-w-[200px] max-w-xs md:ml-auto">
          <label className="text-label-sm font-semibold text-on-surface-variant">Filtrar Alumno</label>
          <div className="relative">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]">search</span>
            <input
              className="w-full pl-9 pr-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright"
              placeholder="Buscar por nombre..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter">
        {[
          { label: 'Promedio de Sección', value: loading ? '...' : (sectionAverage > 0 ? sectionAverage.toFixed(1) : 'N/D'), icon: 'trending_up', color: 'text-tertiary bg-tertiary/10 border-tertiary/15' },
          { label: 'Aprobados', value: loading ? '...' : approvedCount.toString(), icon: 'check_circle', color: 'text-success bg-success/10 border-success/15' },
          { label: 'En Riesgo', value: loading ? '...' : atRiskCount.toString(), icon: 'warning', color: 'text-error bg-error/10 border-error/15' },
          { label: 'Evaluados', value: loading ? '...' : `${pctEvaluated}%`, desc: `${evaluatedCount} de ${totalStudentsCount} alumnos`, icon: 'analytics', color: 'text-primary bg-primary/10 border-primary/15' },
        ].map(k => (
          <div key={k.label} className={`rounded-xl p-4 border flex items-center justify-between ${k.color}`}>
            <div>
              <span className="text-label-sm font-semibold opacity-85 uppercase tracking-wider block">{k.label}</span>
              <span className="text-headline-xl font-headline-xl mt-1 block">{k.value}</span>
              {k.desc && <p className="text-[11px] opacity-75 mt-0.5">{k.desc}</p>}
            </div>
            <span className="material-symbols-outlined text-[32px]" style={{ fontVariationSettings: "'FILL' 1" }}>{k.icon}</span>
          </div>
        ))}
      </div>

      {/* Alert message for saving */}
      {saveMessage.text && (
        <div className={`p-4 rounded-xl text-body-sm flex items-start gap-2.5 border animate-in fade-in duration-200 ${saveMessage.type === 'success' ? 'bg-secondary-container/20 text-on-secondary-container border-secondary/20' : 'bg-error-container text-on-error-container border-error/20'}`}>
          <span className="material-symbols-outlined text-[20px]">{saveMessage.type === 'success' ? 'check_circle' : 'error'}</span>
          <span>{saveMessage.text}</span>
        </div>
      )}

      {/* Table Card */}
      <div className="bg-surface rounded-xl shadow-sm border border-surface-container-highest flex flex-col overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center p-16">
            <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-primary"></div>
            <span className="ml-3 text-body-md text-on-surface-variant">Cargando alumnos y notas...</span>
          </div>
        ) : students.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-16 text-center">
            <span className="material-symbols-outlined text-surface-dim text-6xl mb-3">group_off</span>
            <h3 className="text-headline-md font-headline-md text-on-surface">No hay alumnos</h3>
            <p className="text-body-md text-on-surface-variant mt-1">Esta sección no tiene alumnos matriculados.</p>
          </div>
        ) : (
          <div className="flex flex-col">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[750px]">
                <thead>
                  <tr className="bg-surface-container-lowest border-b border-surface-container-highest">
                    <th className="px-6 py-4 text-label-md font-label-md text-on-surface-variant">Estudiante</th>
                    <th className="px-6 py-4 text-label-md font-label-md text-on-surface-variant">DNI</th>
                    <th className="px-4 py-4 text-label-md font-label-md text-on-surface-variant text-center w-28">Nota 1</th>
                    <th className="px-4 py-4 text-label-md font-label-md text-on-surface-variant text-center w-28">Nota 2</th>
                    <th className="px-4 py-4 text-label-md font-label-md text-on-surface-variant text-center w-28">Nota 3</th>
                    <th className="px-6 py-4 text-label-md font-label-md text-on-surface-variant text-center w-32">Promedio</th>
                    <th className="px-6 py-4 text-label-md font-label-md text-on-surface-variant text-center w-36">Estado</th>
                    <th className="px-6 py-4 text-label-md font-label-md text-on-surface-variant w-16 text-center">Estado</th>
                  </tr>
                </thead>
                <tbody className="text-body-sm font-body-sm text-on-surface divide-y divide-surface-container-highest">
                  {filteredStudents.map(s => {
                    const record = grades[s.id] || { nota_1: '', nota_2: '', nota_3: '', promedio: '', isDirty: false };
                    const status = getStudentStatus(record.promedio);
                    return (
                      <tr key={s.id} className="hover:bg-surface-container-low transition-colors">
                        <td className="px-6 py-3.5 font-semibold text-on-surface">{s.nombre}</td>
                        <td className="px-6 py-3.5 text-on-surface-variant font-mono">{s.id}</td>
                        <td className="px-4 py-2 text-center">
                          <input
                            type="number"
                            min={0}
                            max={20}
                            step={1}
                            className="w-16 mx-auto text-center bg-surface-bright border border-surface-container-highest rounded-lg px-2 py-1.5 text-body-sm focus:outline-none focus:border-primary text-on-surface font-semibold"
                            placeholder="-"
                            value={record.nota_1}
                            onChange={(e) => handleGradeChange(s.id, 'nota_1', e.target.value)}
                          />
                        </td>
                        <td className="px-4 py-2 text-center">
                          <input
                            type="number"
                            min={0}
                            max={20}
                            step={1}
                            className="w-16 mx-auto text-center bg-surface-bright border border-surface-container-highest rounded-lg px-2 py-1.5 text-body-sm focus:outline-none focus:border-primary text-on-surface font-semibold"
                            placeholder="-"
                            value={record.nota_2}
                            onChange={(e) => handleGradeChange(s.id, 'nota_2', e.target.value)}
                          />
                        </td>
                        <td className="px-4 py-2 text-center">
                          <input
                            type="number"
                            min={0}
                            max={20}
                            step={1}
                            className="w-16 mx-auto text-center bg-surface-bright border border-surface-container-highest rounded-lg px-2 py-1.5 text-body-sm focus:outline-none focus:border-primary text-on-surface font-semibold"
                            placeholder="-"
                            value={record.nota_3}
                            onChange={(e) => handleGradeChange(s.id, 'nota_3', e.target.value)}
                          />
                        </td>
                        <td className="px-6 py-3.5 text-center">
                          <span className={`text-body-md font-bold ${gradeColor(record.promedio)}`}>
                            {record.promedio !== '' ? record.promedio.toFixed(1) : '-'}
                          </span>
                        </td>
                        <td className="px-6 py-3.5 text-center">
                          <span className={`inline-flex items-center px-2 py-1 rounded-full text-label-sm font-label-sm ${statusStyle[status]}`}>
                            {status}
                          </span>
                        </td>
                        <td className="px-6 py-3.5 text-center">
                          {record.isDirty ? (
                            <span className="material-symbols-outlined text-tertiary text-[18px] animate-pulse" title="Cambio no guardado">pending_actions</span>
                          ) : record.promedio !== '' ? (
                            <span className="material-symbols-outlined text-success text-[18px]" title="Guardado">check_circle</span>
                          ) : (
                            <span className="text-on-surface-variant text-[11px]">-</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="p-4 border-t border-surface-container-highest bg-surface-bright flex items-center justify-end">
              <button
                onClick={handleSaveGrades}
                disabled={!isAnyDirty || saving}
                className="flex items-center gap-2 px-6 py-2.5 bg-primary text-on-primary hover:bg-surface-tint disabled:opacity-50 disabled:cursor-not-allowed rounded-lg text-label-md font-semibold transition-all shadow-sm"
              >
                {saving ? (
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-t-transparent border-on-primary" />
                ) : (
                  <span className="material-symbols-outlined text-[18px]">save</span>
                )}
                <span>{saving ? 'Guardando Calificaciones...' : 'Guardar Cambios'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
