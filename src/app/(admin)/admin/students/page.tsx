"use client";

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import * as XLSX from 'xlsx';

interface Student {
  id: string;
  nombre: string;
  email: string;
  grado: string;
  seccion: string;
  estado: string;
  iniciales: string;
  color: string;
  contrasena?: string;
}

export default function StudentsPage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGrade, setSelectedGrade] = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      const visibleIds = filteredStudents.map(s => s.id);
      setSelectedIds(visibleIds);
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectRow = (studentId: string) => {
    setSelectedIds(prev =>
      prev.includes(studentId)
        ? prev.filter(id => id !== studentId)
        : [...prev, studentId]
    );
  };

  const generateRandomPassword = () => {
    return Math.floor(100000 + Math.random() * 900000).toString(); // 6-digit numeric password
  };

  // Helper to extract a readable message from Supabase error objects
  const getSupabaseErrorMessage = (err: any): string => {
    if (!err) return 'Error desconocido.';
    // Supabase errors have these fields
    const code    = err.code    || '';
    const message = err.message || '';
    const details = err.details || '';
    const hint    = err.hint    || '';
    if (message) {
      let full = message;
      if (details) full += ` — ${details}`;
      if (hint)    full += ` (${hint})`;
      if (code)    full += ` [${code}]`;
      return full;
    }
    // Fallback: stringify the whole object
    try { return JSON.stringify(err); } catch { return String(err); }
  };

  const handleNombreChange = (val: string) => {
    setNombre(val);
    const cleanVal = val.trim().toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "") // remove accents
      .replace(/[^a-z0-9\s]/g, ""); // remove non-alphanumeric/spaces
    const parts = cleanVal.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      setEmail(`${parts[0]}.${parts[1]}@iemc.edu.pe`);
    } else if (parts.length === 1) {
      setEmail(`${parts[0]}@iemc.edu.pe`);
    } else {
      setEmail('');
    }
  };

  // Register Modal state
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [grado, setGrado] = useState('1°');
  const [seccion, setSeccion] = useState('A');
  const [estado, setEstado] = useState('Activo');
  const [contrasena, setContrasena] = useState('');
  const [registerError, setRegisterError] = useState('');
  const [registerSubmitting, setRegisterSubmitting] = useState(false);

  // View Modal state
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [showViewPassword, setShowViewPassword] = useState(false);

  // Edit Modal state
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editNombre, setEditNombre] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editGrado, setEditGrado] = useState('1°');
  const [editSeccion, setEditSeccion] = useState('A');
  const [editEstado, setEditEstado] = useState('Activo');
  const [editContrasena, setEditContrasena] = useState('');
  const [editError, setEditError] = useState('');
  const [editSubmitting, setEditSubmitting] = useState(false);

  // Fetch students from Supabase
  const loadStudents = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('estudiantes')
        .select('*')
        .order('nombre', { ascending: true });

      if (error) {
        throw error;
      }

      if (data) {
        setStudents(data);
      }
    } catch (err) {
      console.error('Error cargando estudiantes:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStudents();
  }, []);

  // Filter students based on state
  const filteredStudents = students.filter((s) => {
    const matchesSearch =
      s.nombre.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.id.includes(searchQuery) ||
      s.email.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesGrade = selectedGrade === '' || s.grado === selectedGrade;
    const matchesSection = selectedSection === '' || s.seccion === selectedSection;

    return matchesSearch && matchesGrade && matchesSection;
  });

  const isAllSelected = filteredStudents.length > 0 && filteredStudents.every(s => selectedIds.includes(s.id));
  const isSomeSelected = filteredStudents.length > 0 && filteredStudents.some(s => selectedIds.includes(s.id)) && !isAllSelected;

  // Handle registration submit
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre || !email || !grado || !seccion) {
      setRegisterError('Por favor completa todos los campos obligatorios.');
      return;
    }

    setRegisterSubmitting(true);
    setRegisterError('');

    const initials = nombre.split(' ').filter(Boolean).map(n => n[0]).join('').slice(0, 2).toUpperCase();
    const colors = [
      'bg-primary-fixed text-primary',
      'bg-secondary-fixed text-secondary',
      'bg-tertiary-fixed text-tertiary',
      'bg-surface-container-high text-on-surface-variant'
    ];
    const hash = nombre.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const color = colors[hash % colors.length];
    const generatedId = crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2) + Date.now().toString(36);

    try {
      const payload: Record<string, any> = {
        id: generatedId,
        nombre,
        email,
        grado,
        seccion,
        estado,
        iniciales: initials,
        color,
        contrasena
      };

      const { error: insertErr } = await supabase
        .from('estudiantes')
        .insert([payload]);

      if (insertErr) {
        const errMsg = getSupabaseErrorMessage(insertErr);
        console.error('Supabase insert error (estudiantes):', insertErr);

        if (
          insertErr.code === '42703' ||
          (errMsg.toLowerCase().includes('contrasena') && errMsg.toLowerCase().includes('column'))
        ) {
          const { contrasena: _removed, ...payloadWithoutPwd } = payload;
          const { error: retryErr } = await supabase
            .from('estudiantes')
            .insert([payloadWithoutPwd]);
          if (retryErr) {
            throw retryErr;
          }
          await loadStudents();
          setIsRegisterModalOpen(false);
          setNombre(''); setEmail('');
          setGrado('1°'); setSeccion('A'); setEstado('Activo'); setContrasena('');
          setRegisterError('');
          alert('Estudiante registrado (sin contraseña). Ejecuta el SQL de migración en Supabase para agregar la columna "contrasena" a la tabla estudiantes.');
          return;
        }

        throw insertErr;
      }

      await loadStudents();

      setIsRegisterModalOpen(false);
      setNombre('');
      setEmail('');
      setGrado('1°');
      setSeccion('A');
      setEstado('Activo');
      setContrasena('');
    } catch (err: any) {
      const errMsg = getSupabaseErrorMessage(err);
      console.error('Error insertando estudiante:', err);
      setRegisterError(errMsg || 'Error al guardar el estudiante.');
    } finally {
      setRegisterSubmitting(false);
    }
  };

  const handleExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    e.target.value = '';
    setLoading(true);

    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      const rows = XLSX.utils.sheet_to_json<any>(worksheet);

      if (rows.length === 0) {
        alert('El archivo de Excel está vacío.');
        setLoading(false);
        return;
      }

      let successCount = 0;
      let errorCount = 0;
      const errorsList: string[] = [];

      // Check headers from first row
      const sampleRow = rows[0];
      const foundHeaders = Object.keys(sampleRow);

      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        let rawNombre = '';
        let rawGrado = '';
        let rawSeccion = '';

        for (const key of Object.keys(row)) {
          const normKey = key.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
          if (normKey.includes('nombre') || normKey.includes('alumno') || normKey.includes('estudiante')) {
            rawNombre = String(row[key]);
          } else if (normKey.includes('grado') && normKey.includes('seccion')) {
            // Merged column e.g., "grado y seccion"
            rawGrado = String(row[key]);
            rawSeccion = ''; // will split below
          } else if (normKey.includes('grado')) {
            rawGrado = String(row[key]);
          } else if (normKey.includes('seccion')) {
            rawSeccion = String(row[key]);
          }
        }

        // If seccion is missing, check if rawGrado contains both grade and section (e.g. "1A", "1°A")
        if (rawGrado && (!rawSeccion || rawGrado === rawSeccion)) {
          const cleanGradoSeccion = rawGrado.trim().toUpperCase().replace(/\s+/g, '');
          const digitMatch = cleanGradoSeccion.match(/[1-5]/);
          const letterMatch = cleanGradoSeccion.match(/[A-Z]/);
          if (digitMatch) {
            rawGrado = `${digitMatch[0]}°`;
          }
          if (letterMatch) {
            rawSeccion = letterMatch[0];
          }
        }

        if (!rawNombre || !rawGrado || !rawSeccion) {
          const missingCols = [];
          if (!rawNombre) missingCols.push('Nombre');
          if (!rawGrado) missingCols.push('Grado');
          if (!rawSeccion) missingCols.push('Sección');
          const errorMsg = `Fila ${i + 1} omitida: Faltan columnas [${missingCols.join(', ')}]. Columnas en Excel: [${Object.keys(row).join(', ')}]`;
          console.warn(errorMsg);
          if (errorsList.length < 5) errorsList.push(errorMsg);
          errorCount++;
          continue;
        }

        const nombreVal = rawNombre.trim();
        let gradoVal = rawGrado.trim();
        if (!gradoVal.includes('°')) {
          const firstChar = gradoVal.charAt(0);
          if (['1','2','3','4','5'].includes(firstChar)) {
            gradoVal = `${firstChar}°`;
          } else if (gradoVal.toLowerCase().includes('prim')) {
            gradoVal = '1°';
          } else if (gradoVal.toLowerCase().includes('seg')) {
            gradoVal = '2°';
          } else if (gradoVal.toLowerCase().includes('ter')) {
            gradoVal = '3°';
          } else if (gradoVal.toLowerCase().includes('cua')) {
            gradoVal = '4°';
          } else if (gradoVal.toLowerCase().includes('qui')) {
            gradoVal = '5°';
          } else {
            gradoVal = '1°';
          }
        }

        const seccionVal = rawSeccion.trim().toUpperCase().charAt(0);
        const studentId = crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2) + Date.now().toString(36);
        
        // Autogenerate email in format "nombre.apellido@iemc.edu.pe" from "APELLIDOS, NOMBRES"
        const nameParts = nombreVal.split(',');
        let firstNames = '';
        let lastNames = '';
        if (nameParts.length >= 2) {
          lastNames = nameParts[0].trim();
          firstNames = nameParts[1].trim();
        } else {
          lastNames = nombreVal.trim();
        }

        const cleanFirst = firstNames.toLowerCase()
          .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
          .replace(/[^a-z0-9]/g, "").split(/\s+/).filter(Boolean)[0] || 'estudiante';
        const cleanLast = lastNames.toLowerCase()
          .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
          .replace(/[^a-z0-9]/g, "").split(/\s+/).filter(Boolean)[0] || 'estudiante';

        let emailVal = `${cleanFirst}.${cleanLast}@iemc.edu.pe`;

        const initials = nombreVal.split(' ').filter(Boolean).map(n => n[0]).join('').slice(0, 2).toUpperCase() || 'ES';
        const colors = [
          'bg-primary-fixed text-primary',
          'bg-secondary-fixed text-secondary',
          'bg-tertiary-fixed text-tertiary',
          'bg-surface-container-high text-on-surface-variant'
        ];
        const hash = nombreVal.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
        const colorVal = colors[hash % colors.length];
        const contrasenaVal = Math.floor(100000 + Math.random() * 900000).toString();

        const payload: Record<string, any> = {
          id: studentId,
          nombre: nombreVal,
          email: emailVal,
          grado: gradoVal,
          seccion: seccionVal,
          estado: 'Activo',
          iniciales: initials,
          color: colorVal,
          contrasena: contrasenaVal
        };

        let { error: insertErr } = await supabase
          .from('estudiantes')
          .insert([payload]);

        if (insertErr) {
          let errMsg = getSupabaseErrorMessage(insertErr);
          console.error(`Error al insertar fila ${i + 1}:`, insertErr);

          // Retry for unique email violation (code 23505) by appending random digits
          if (insertErr.code === '23505' && errMsg.toLowerCase().includes('email')) {
            const randomSuffix = Math.floor(10 + Math.random() * 90);
            const alternateEmail = `${cleanFirst}.${cleanLast}${randomSuffix}@iemc.edu.pe`;
            payload.email = alternateEmail;
            
            const { error: retryEmailErr } = await supabase
              .from('estudiantes')
              .insert([payload]);

            if (retryEmailErr) {
              const retryMsg = getSupabaseErrorMessage(retryEmailErr);
              if (errorsList.length < 5) errorsList.push(`Fila ${i + 1} (${nombreVal}): ${retryMsg}`);
              errorCount++;
            } else {
              successCount++;
            }
            continue;
          }

          // Check for contrasena missing column retry
          if (
            insertErr.code === '42703' ||
            (errMsg.toLowerCase().includes('contrasena') && errMsg.toLowerCase().includes('column'))
          ) {
            const { contrasena: _removed, ...payloadWithoutPwd } = payload;
            const { error: retryErr } = await supabase
              .from('estudiantes')
              .insert([payloadWithoutPwd]);
            if (retryErr) {
              const retryMsg = getSupabaseErrorMessage(retryErr);
              if (errorsList.length < 5) errorsList.push(`Fila ${i + 1} (${nombreVal}): ${retryMsg}`);
              errorCount++;
            } else {
              successCount++;
            }
            continue;
          }

          if (errorsList.length < 5) errorsList.push(`Fila ${i + 1} (${nombreVal}): ${errMsg}`);
          errorCount++;
        } else {
          successCount++;
        }
      }

      await loadStudents();
      
      let summaryAlert = `Importación completada:\n- ${successCount} estudiantes importados con éxito.\n- ${errorCount} filas omitidas o con errores.`;
      if (errorsList.length > 0) {
        summaryAlert += `\n\nErrores encontrados (primeros 5):\n${errorsList.join('\n')}`;
      }
      summaryAlert += `\n\nColumnas identificadas en Excel: [${foundHeaders.join(', ')}]`;
      
      alert(summaryAlert);
    } catch (err: any) {
      console.error('Error al procesar el archivo Excel:', err);
      alert(`Error al procesar el archivo de Excel: ${err.message || err}`);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenRegister = () => {
    setNombre('');
    setEmail('');
    setGrado('1°');
    setSeccion('A');
    setEstado('Activo');
    setContrasena(generateRandomPassword());
    setRegisterError('');
    setIsRegisterModalOpen(true);
  };

  // Open View Modal
  const handleOpenView = (s: Student) => {
    setSelectedStudent(s);
    setShowViewPassword(false);
    setIsViewModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (s: Student) => {
    setSelectedStudent(s);
    setEditNombre(s.nombre);
    setEditEmail(s.email);
    setEditGrado(s.grado);
    setEditSeccion(s.seccion);
    setEditEstado(s.estado);
    setEditContrasena(s.contrasena || '123456');
    setEditError('');
    setIsEditModalOpen(true);
  };

  // Handle Edit submit
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent) return;
    if (!editNombre || !editEmail || !editGrado || !editSeccion) {
      setEditError('Por favor completa todos los campos obligatorios.');
      return;
    }

    setEditSubmitting(true);
    setEditError('');

    try {
      const updatePayload: Record<string, any> = {
        nombre: editNombre,
        email: editEmail,
        grado: editGrado,
        seccion: editSeccion,
        estado: editEstado,
        contrasena: editContrasena
      };

      const { error: updateErr } = await supabase
        .from('estudiantes')
        .update(updatePayload)
        .eq('id', selectedStudent.id);

      if (updateErr) {
        const errMsg = getSupabaseErrorMessage(updateErr);
        console.error('Supabase update error (estudiantes):', updateErr);

        // Retry without contrasena if column doesn't exist
        if (
          updateErr.code === '42703' ||
          (errMsg.toLowerCase().includes('contrasena') && errMsg.toLowerCase().includes('column'))
        ) {
          const { contrasena: _removed, ...payloadWithoutPwd } = updatePayload;
          const { error: retryErr } = await supabase
            .from('estudiantes')
            .update(payloadWithoutPwd)
            .eq('id', selectedStudent.id);
          if (retryErr) throw retryErr;
          await loadStudents();
          setIsEditModalOpen(false);
          return;
        }

        throw updateErr;
      }

      // Refresh list
      await loadStudents();
      setIsEditModalOpen(false);
    } catch (err: any) {
      const errMsg = getSupabaseErrorMessage(err);
      console.error('Error actualizando estudiante:', err);
      setEditError(errMsg || 'Error al guardar los cambios.');
    } finally {
      setEditSubmitting(false);
    }
  };

  // Handle delete student
  const handleDelete = async (studentId: string, studentName: string) => {
    if (!confirm(`¿Estás seguro de que deseas eliminar a ${studentName}?`)) return;
    try {
      const { error } = await supabase
        .from('estudiantes')
        .delete()
        .eq('id', studentId);

      if (error) throw error;

      setStudents(prev => prev.filter(s => s.id !== studentId));
      setSelectedIds(prev => prev.filter(id => id !== studentId));
    } catch (err) {
      console.error('Error eliminando estudiante:', err);
      alert('Error al eliminar estudiante de la base de datos.');
    }
  };

  // Handle bulk delete student
  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    const confirmMsg = selectedIds.length === 1
      ? '¿Estás seguro de que deseas eliminar al estudiante seleccionado?'
      : `¿Estás seguro de que deseas eliminar a los ${selectedIds.length} estudiantes seleccionados?`;
    if (!confirm(confirmMsg)) return;

    setLoading(true);
    try {
      const { error } = await supabase
        .from('estudiantes')
        .delete()
        .in('id', selectedIds);

      if (error) throw error;

      // Filter them out of the current local state
      setStudents(prev => prev.filter(s => !selectedIds.includes(s.id)));
      setSelectedIds([]);
      alert('Estudiantes eliminados con éxito de la base de datos.');
    } catch (err: any) {
      console.error('Error al realizar borrado masivo:', err);
      alert(`Ocurrió un error al eliminar los estudiantes de la base de datos: ${err.message || err}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-section-gap max-w-max-content-width w-full mx-auto relative">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-headline-xl font-headline-xl text-on-surface">Directorio de Estudiantes</h2>
          <p className="text-body-md font-body-md text-on-surface-variant mt-1">Gestiona matrículas, perfiles académicos y registros administrativos.</p>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 px-4 py-2 border border-outline-variant rounded-lg text-on-surface hover:bg-surface-container-low transition-colors text-label-md font-label-md cursor-pointer">
            <span className="material-symbols-outlined text-[18px]">upload_file</span>
            <span>Importar Excel</span>
            <input
              type="file"
              accept=".xlsx, .xls"
              onChange={handleExcelImport}
              className="hidden"
            />
          </label>
          <button className="flex items-center gap-2 px-4 py-2 border border-outline-variant rounded-lg text-on-surface hover:bg-surface-container-low transition-colors text-label-md font-label-md">
            <span className="material-symbols-outlined text-[18px]">download</span>Exportar CSV
          </button>
          <button 
            onClick={handleOpenRegister}
            className="flex items-center gap-2 px-4 py-2 bg-secondary text-on-secondary rounded-lg hover:opacity-90 transition-opacity text-label-md font-label-md shadow-sm"
          >
            <span className="material-symbols-outlined text-[18px]">person_add</span>Registrar Estudiante
          </button>
        </div>
      </div>

      {/* Table Card */}
      <div className="bg-surface rounded-xl shadow-sm border border-surface-container-highest flex flex-col overflow-hidden">
        {/* Filters or Bulk Actions Banner */}
        {selectedIds.length > 0 ? (
          <div className="p-4 border-b border-surface-container-highest flex flex-col sm:flex-row items-center justify-between bg-error-container text-on-error-container gap-4 transition-all duration-200 animate-in fade-in slide-in-from-top-1">
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-error text-2xl">check_box</span>
              <span className="text-body-sm font-semibold">
                {selectedIds.length} {selectedIds.length === 1 ? 'estudiante seleccionado' : 'estudiantes seleccionados'}
              </span>
            </div>
            <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
              <button
                onClick={() => setSelectedIds([])}
                className="px-4 py-2 border border-outline rounded-lg text-label-sm font-label-sm transition-colors text-on-surface hover:bg-surface-container"
              >
                Cancelar Selección
              </button>
              <button
                onClick={handleBulkDelete}
                className="flex items-center gap-1.5 px-4 py-2 bg-error text-on-primary hover:bg-surface-tint rounded-lg text-label-sm font-label-sm transition-all shadow-sm active:scale-95 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">delete_sweep</span>
                <span>Eliminar Seleccionados</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="p-4 border-b border-surface-container-highest flex flex-col md:flex-row gap-4 bg-surface-bright">
            <div className="relative flex-1 min-w-[280px]">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">search</span>
              <input
                className="w-full pl-10 pr-4 py-2 bg-surface border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all placeholder:text-surface-dim text-on-surface"
                placeholder="Buscar por nombre o correo..."
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="flex gap-4">
              <div className="relative">
                <select
                  className="appearance-none w-full md:w-[160px] px-4 py-2 pr-8 bg-surface border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface cursor-pointer"
                  value={selectedGrade}
                  onChange={(e) => setSelectedGrade(e.target.value)}
                >
                  <option value="">Todos los Grados</option>
                  {['1°','2°','3°','4°','5°'].map(g => <option key={g} value={g}>{g} Grado</option>)}
                </select>
                <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[20px]">arrow_drop_down</span>
              </div>
              <div className="relative">
                <select
                  className="appearance-none w-full md:w-[140px] px-4 py-2 pr-8 bg-surface border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface cursor-pointer"
                  value={selectedSection}
                  onChange={(e) => setSelectedSection(e.target.value)}
                >
                  <option value="">Todas las Secciones</option>
                  {['A','B','C','D','E','F','G'].map(s => <option key={s} value={s}>{s}</option>)}
                </select>
                <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[20px]">arrow_drop_down</span>
              </div>
            </div>
          </div>
        )}

        {/* Table */}
        <div className="overflow-x-auto">
          {loading ? (
            <div className="flex items-center justify-center p-12">
              <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary"></div>
              <span className="ml-3 text-body-md text-on-surface-variant">Cargando estudiantes...</span>
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-center">
              <span className="material-symbols-outlined text-surface-dim text-6xl mb-3">person_search</span>
              <h3 className="text-headline-md font-headline-md text-on-surface">No se encontraron estudiantes</h3>
              <p className="text-body-md text-on-surface-variant mt-1">Intenta ajustar los filtros o el término de búsqueda.</p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse min-w-[800px]">
              <thead>
                <tr className="bg-surface-container-lowest border-b border-surface-container-highest">
                  <th className="px-4 py-4 w-12 text-center">
                    <input
                      type="checkbox"
                      className="rounded-[4px] border-surface-container-highest text-primary focus:ring-primary/20 focus:ring-offset-0 bg-surface-bright w-4 h-4 cursor-pointer"
                      checked={isAllSelected}
                      ref={(input) => {
                        if (input) {
                          input.indeterminate = isSomeSelected;
                        }
                      }}
                      onChange={handleSelectAll}
                    />
                  </th>
                  <th className="px-6 py-4 text-label-md font-label-md text-on-surface-variant">Estudiante</th>
                  <th className="px-6 py-4 text-label-md font-label-md text-on-surface-variant">ID de Acceso</th>
                  <th className="px-6 py-4 text-label-md font-label-md text-on-surface-variant">Grado / Sección</th>
                  <th className="px-6 py-4 text-label-md font-label-md text-on-surface-variant">Correo</th>
                  <th className="px-6 py-4 text-label-md font-label-md text-on-surface-variant">Estado</th>
                  <th className="px-6 py-4 text-label-md font-label-md text-on-surface-variant text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="text-body-sm font-body-sm text-on-surface divide-y divide-surface-container-highest">
                {filteredStudents.map((s) => (
                  <tr key={s.id} className={`hover:bg-surface-container-low transition-colors group ${selectedIds.includes(s.id) ? 'bg-primary/5' : ''}`}>
                    <td className="px-4 py-3 text-center">
                      <input
                        type="checkbox"
                        className="rounded-[4px] border-surface-container-highest text-primary focus:ring-primary/20 focus:ring-offset-0 bg-surface-bright w-4 h-4 cursor-pointer"
                        checked={selectedIds.includes(s.id)}
                        onChange={() => handleSelectRow(s.id)}
                      />
                    </td>
                    <td className="px-6 py-3">
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-full ${s.color || 'bg-surface-container-high text-on-surface-variant'} flex items-center justify-center font-medium text-label-md border border-surface-container-highest flex-shrink-0`}>
                          {s.iniciales || s.nombre.slice(0, 2).toUpperCase()}
                        </div>
                        <span className="font-medium text-on-surface">{s.nombre}</span>
                      </div>
                    </td>
                    <td className="px-6 py-3 text-on-surface-variant font-mono text-[12px]">{s.id.length > 8 ? `${s.id.slice(0, 8)}...` : s.id}</td>
                    <td className="px-6 py-3">
                      <div className="flex flex-col">
                        <span>{s.grado} Grado</span>
                        <span className="text-on-surface-variant text-[12px]">Sección {s.seccion}</span>
                      </div>
                    </td>
                    <td className="px-6 py-3 text-on-surface-variant">{s.email}</td>
                    <td className="px-6 py-3">
                      {s.estado === 'Activo' ? (
                        <span className="inline-flex items-center px-2 py-1 rounded-full bg-secondary-container/20 text-on-secondary-container text-label-sm font-label-sm">
                          <span className="w-1.5 h-1.5 rounded-full bg-secondary mr-1.5" />Activo
                        </span>
                      ) : s.estado === 'Graduado' ? (
                        <span className="inline-flex items-center px-2 py-1 rounded-full bg-tertiary-fixed text-on-tertiary-fixed-variant text-label-sm font-label-sm">
                          <span className="w-1.5 h-1.5 rounded-full bg-tertiary mr-1.5" />Graduado
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-1 rounded-full bg-surface-variant text-on-surface-variant text-label-sm font-label-sm">
                          <span className="w-1.5 h-1.5 rounded-full bg-outline mr-1.5" />Inactivo
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-3 text-right">
                      <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button 
                          onClick={() => handleOpenView(s)}
                          className="p-1.5 text-on-surface-variant hover:text-tertiary hover:bg-surface-container rounded-md transition-colors" 
                          title="Ver"
                        >
                          <span className="material-symbols-outlined text-[18px]">visibility</span>
                        </button>
                        <button 
                          onClick={() => handleOpenEdit(s)}
                          className="p-1.5 text-on-surface-variant hover:text-primary hover:bg-surface-container rounded-md transition-colors" 
                          title="Editar"
                        >
                          <span className="material-symbols-outlined text-[18px]">edit</span>
                        </button>
                        <button 
                          onClick={() => handleDelete(s.id, s.nombre)}
                          className="p-1.5 text-on-surface-variant hover:text-error hover:bg-error-container rounded-md transition-colors" 
                          title="Eliminar"
                        >
                          <span className="material-symbols-outlined text-[18px]">delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination */}
        <div className="p-4 border-t border-surface-container-highest bg-surface-bright flex items-center justify-between">
          <span className="text-body-sm text-on-surface-variant">
            Mostrando {filteredStudents.length} registros
          </span>
          <div className="flex items-center gap-1">
            <button className="p-1 rounded text-on-surface-variant hover:bg-surface-container disabled:opacity-50" disabled><span className="material-symbols-outlined text-[20px]">chevron_left</span></button>
            <button className="w-8 h-8 rounded bg-primary-container text-on-primary-container font-medium text-body-sm flex items-center justify-center">1</button>
            <button className="p-1 rounded text-on-surface-variant hover:bg-surface-container disabled:opacity-50" disabled><span className="material-symbols-outlined text-[20px]">chevron_right</span></button>
          </div>
        </div>
      </div>

      {/* Register Modal */}
      {isRegisterModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-md overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center">
              <h3 className="text-headline-md font-headline-md text-on-surface">Registrar Nuevo Estudiante</h3>
              <button 
                onClick={() => setIsRegisterModalOpen(false)}
                className="text-on-surface-variant hover:text-on-surface p-1 rounded-full hover:bg-surface-container transition-colors"
              >
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>
            <form onSubmit={handleRegisterSubmit} className="p-6 flex flex-col gap-4">
              {registerError && (
                <div className="p-3 bg-error-container text-on-error-container rounded-lg text-body-sm flex items-start gap-2">
                  <span className="material-symbols-outlined text-[18px]">error</span>
                  <span>{registerError}</span>
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <label className="text-label-sm font-label-sm text-on-surface-variant">Nombre Completo *</label>
                <input
                  type="text"
                  className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright"
                  placeholder="Ej: Valeria Torres Mendez"
                  value={nombre}
                  onChange={(e) => handleNombreChange(e.target.value)}
                  required
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-label-sm font-label-sm text-on-surface-variant">Correo Electrónico (Auto-generado) *</label>
                <input
                  type="email"
                  className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright"
                  placeholder="Ej: v.torres@iemc.edu.pe"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-label-sm font-label-sm text-on-surface-variant">Contraseña de Ingreso (Numérica, Auto-generada) *</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    readOnly
                    className="flex-1 px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm bg-surface-container text-on-surface font-mono font-bold select-all"
                    value={contrasena}
                    placeholder="Contraseña numérica"
                  />
                  <button
                    type="button"
                    onClick={() => setContrasena(generateRandomPassword())}
                    className="px-3 py-2 bg-surface-container hover:bg-surface-container-high border border-surface-container-highest rounded-lg text-body-sm text-primary transition-all flex items-center justify-center"
                    title="Generar otra contraseña"
                  >
                    <span className="material-symbols-outlined text-[18px]">refresh</span>
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-label-sm font-label-sm text-on-surface-variant">Grado *</label>
                  <div className="relative">
                    <select
                      className="appearance-none w-full px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer"
                      value={grado}
                      onChange={(e) => setGrado(e.target.value)}
                    >
                      {['1°','2°','3°','4°','5°'].map(g => <option key={g} value={g}>{g} Grado</option>)}
                    </select>
                    <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">arrow_drop_down</span>
                  </div>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-label-sm font-label-sm text-on-surface-variant">Sección *</label>
                  <div className="relative">
                    <select
                      className="appearance-none w-full px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer"
                      value={seccion}
                      onChange={(e) => setSeccion(e.target.value)}
                    >
                      {['A','B','C','D','E','F','G'].map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">arrow_drop_down</span>
                  </div>
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-label-sm font-label-sm text-on-surface-variant">Estado *</label>
                <div className="relative">
                  <select
                    className="appearance-none w-full px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer"
                    value={estado}
                    onChange={(e) => setEstado(e.target.value)}
                  >
                    <option value="Activo">Activo</option>
                    <option value="Inactivo">Inactivo</option>
                    <option value="Graduado">Graduado</option>
                  </select>
                  <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">arrow_drop_down</span>
                </div>
              </div>
              <div className="flex justify-end gap-3 mt-4">
                <button
                  type="button"
                  onClick={() => setIsRegisterModalOpen(false)}
                  className="px-4 py-2 border border-outline-variant rounded-lg text-label-md font-label-md text-on-surface hover:bg-surface-container-low transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={registerSubmitting}
                  className="px-4 py-2 bg-primary text-on-primary rounded-lg hover:bg-surface-tint transition-colors text-label-md font-label-md disabled:opacity-50 flex items-center gap-1.5"
                >
                  {registerSubmitting && <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-on-primary"></div>}
                  {registerSubmitting ? 'Registrando...' : 'Registrar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Student Details Modal */}
      {isViewModalOpen && selectedStudent && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-md overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center">
              <h3 className="text-headline-md font-headline-md text-on-surface">Ficha del Estudiante</h3>
              <button 
                onClick={() => setIsViewModalOpen(false)}
                className="text-on-surface-variant hover:text-on-surface p-1 rounded-full hover:bg-surface-container transition-colors"
              >
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>
            <div className="p-6 flex flex-col items-center gap-4">
              <div className={`w-20 h-20 rounded-full ${selectedStudent.color || 'bg-surface-container-high text-on-surface-variant'} flex items-center justify-center font-bold text-headline-lg border-2 border-surface-container-highest shadow-inner`}>
                {selectedStudent.iniciales}
              </div>
              <h4 className="text-headline-md font-semibold text-on-surface text-center leading-tight">{selectedStudent.nombre}</h4>
              <p className="text-label-md font-label-md text-primary bg-primary/10 px-3 py-1 rounded-full">Estudiante Registrado</p>
              
              <div className="w-full border-t border-surface-container-highest pt-4 space-y-3 text-body-sm">
                <div className="flex justify-between py-1 border-b border-surface-container-high">
                  <span className="text-on-surface-variant font-medium">ID de Acceso</span>
                  <span className="text-on-surface font-mono text-[12px]">{selectedStudent.id}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-surface-container-high">
                  <span className="text-on-surface-variant font-medium">Grado y Sección</span>
                  <span className="text-on-surface">{selectedStudent.grado} Grado - Sección {selectedStudent.seccion}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-surface-container-high">
                  <span className="text-on-surface-variant font-medium">Correo Electrónico</span>
                  <span className="text-on-surface">{selectedStudent.email}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-surface-container-high">
                  <span className="text-on-surface-variant font-medium">Estado del Alumno</span>
                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-label-sm font-label-sm ${selectedStudent.estado === 'Activo' ? 'bg-secondary-container/20 text-on-secondary-container' : selectedStudent.estado === 'Graduado' ? 'bg-tertiary-fixed text-on-tertiary-fixed-variant' : 'bg-surface-variant text-on-surface-variant'}`}>
                    {selectedStudent.estado}
                  </span>
                </div>
                <div className="flex justify-between items-center py-1">
                  <span className="text-on-surface-variant font-medium flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[16px] text-on-surface-variant">lock</span>
                    Contraseña de Acceso
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-on-surface font-mono font-bold tracking-widest">
                      {showViewPassword
                        ? (selectedStudent.contrasena || 'Sin contraseña')
                        : '•'.repeat((selectedStudent.contrasena || '------').length)}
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
              
              <div className="flex justify-end w-full mt-4">
                <button
                  onClick={() => setIsViewModalOpen(false)}
                  className="px-4 py-2 bg-primary text-on-primary rounded-lg hover:bg-surface-tint transition-colors text-label-md font-label-md"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Student Modal */}
      {isEditModalOpen && selectedStudent && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-surface-container-highest rounded-2xl w-full max-w-md overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-surface-container-highest bg-surface-bright flex justify-between items-center">
              <h3 className="text-headline-md font-headline-md text-on-surface">Editar Estudiante</h3>
              <button 
                onClick={() => setIsEditModalOpen(false)}
                className="text-on-surface-variant hover:text-on-surface p-1 rounded-full hover:bg-surface-container transition-colors"
              >
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>
            <form onSubmit={handleEditSubmit} className="p-6 flex flex-col gap-4">
              {editError && (
                <div className="p-3 bg-error-container text-on-error-container rounded-lg text-body-sm flex items-start gap-2">
                  <span className="material-symbols-outlined text-[18px]">error</span>
                  <span>{editError}</span>
                </div>
              )}
              <div className="flex flex-col gap-1.5">
                <label className="text-label-sm font-label-sm text-on-surface-variant">ID (No editable)</label>
                <input
                  type="text"
                  disabled
                  className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm text-on-surface-variant bg-surface-container cursor-not-allowed font-mono text-[12px]"
                  value={selectedStudent.id}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-label-sm font-label-sm text-on-surface-variant">Nombre Completo *</label>
                <input
                  type="text"
                  className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright"
                  value={editNombre}
                  onChange={(e) => setEditNombre(e.target.value)}
                  required
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-label-sm font-label-sm text-on-surface-variant">Correo Electrónico *</label>
                <input
                  type="email"
                  className="px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  required
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-label-sm font-label-sm text-on-surface-variant">Contraseña de Ingreso (Numérica) *</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    className="flex-1 px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright font-mono font-bold"
                    value={editContrasena}
                    onChange={(e) => setEditContrasena(e.target.value.replace(/[^0-9]/g, ''))}
                    placeholder="Solo números"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setEditContrasena(generateRandomPassword())}
                    className="px-3 py-2 bg-surface-container hover:bg-surface-container-high border border-surface-container-highest rounded-lg text-body-sm text-primary transition-all flex items-center justify-center"
                    title="Generar contraseña aleatoria"
                  >
                    <span className="material-symbols-outlined text-[18px]">refresh</span>
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-label-sm font-label-sm text-on-surface-variant">Grado *</label>
                  <div className="relative">
                    <select
                      className="appearance-none w-full px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer"
                      value={editGrado}
                      onChange={(e) => setEditGrado(e.target.value)}
                    >
                      {['1°','2°','3°','4°','5°'].map(g => <option key={g} value={g}>{g} Grado</option>)}
                    </select>
                    <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">arrow_drop_down</span>
                  </div>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-label-sm font-label-sm text-on-surface-variant">Sección *</label>
                  <div className="relative">
                    <select
                      className="appearance-none w-full px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer"
                      value={editSeccion}
                      onChange={(e) => setEditSeccion(e.target.value)}
                    >
                      {['A','B','C','D','E','F','G'].map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">arrow_drop_down</span>
                  </div>
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-label-sm font-label-sm text-on-surface-variant">Estado *</label>
                <div className="relative">
                  <select
                    className="appearance-none w-full px-3 py-2 border border-surface-container-highest rounded-lg text-body-sm focus:outline-none focus:border-primary text-on-surface bg-surface-bright cursor-pointer"
                    value={editEstado}
                    onChange={(e) => setEditEstado(e.target.value)}
                  >
                    <option value="Activo">Activo</option>
                    <option value="Inactivo">Inactivo</option>
                    <option value="Graduado">Graduado</option>
                  </select>
                  <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">arrow_drop_down</span>
                </div>
              </div>
              <div className="flex justify-end gap-3 mt-4">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-4 py-2 border border-outline-variant rounded-lg text-label-md font-label-md text-on-surface hover:bg-surface-container-low transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={editSubmitting}
                  className="px-4 py-2 bg-primary text-on-primary rounded-lg hover:bg-surface-tint transition-colors text-label-md font-label-md disabled:opacity-50 flex items-center gap-1.5"
                >
                  {editSubmitting && <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-on-primary"></div>}
                  {editSubmitting ? 'Guardando...' : 'Guardar Cambios'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
