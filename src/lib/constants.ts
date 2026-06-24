import type { NavItem } from '@/types';

export const APP_NAME = 'IE Miguel Cortés del Castillo';
export const APP_SHORT_NAME = 'Miguel Cortés';

export const ADMIN_NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', href: '/admin', icon: 'grid' },
  { label: 'Estudiantes', href: '/admin/students', icon: 'users' },
  { label: 'Docentes', href: '/admin/teachers', icon: 'user-tie' },
  { label: 'Cursos', href: '/admin/courses', icon: 'book-open' },
  { label: 'Grados y Secciones', href: '/admin/grades-sections', icon: 'layer-group' },
  { label: 'Asistencia', href: '/admin/attendance', icon: 'calendar-check' },
  { label: 'Calificaciones', href: '/admin/grades', icon: 'chart-bar' },
  { label: 'Tareas', href: '/admin/tasks', icon: 'tasks' },
  { label: 'Comunicados', href: '/admin/communications', icon: 'bullhorn' },
  { label: 'Reportes', href: '/admin/reports', icon: 'file-chart-line' },
  { label: 'Biblioteca', href: '/admin/library', icon: 'book-open' },
  { label: 'Mi Perfil', href: '/admin/profile', icon: 'user-cog' },
];

export const TEACHER_NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', href: '/teacher', icon: 'grid' },
  { label: 'Mis Estudiantes', href: '/teacher/students', icon: 'users' },
  { label: 'Asistencia', href: '/teacher/attendance', icon: 'calendar-check' },
  { label: 'Calificaciones', href: '/teacher/grades', icon: 'chart-bar' },
  { label: 'Tareas', href: '/teacher/tasks', icon: 'tasks' },
  { label: 'Comunicados', href: '/teacher/communications', icon: 'bullhorn' },
  { label: 'Mi Perfil', href: '/teacher/profile', icon: 'user-cog' },
];

export const STUDENT_NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', href: '/student', icon: 'grid' },
  { label: 'Mi Asistencia', href: '/student/attendance', icon: 'calendar-check' },
  { label: 'Mis Notas', href: '/student/grades', icon: 'chart-bar' },
  { label: 'Tareas', href: '/student/tasks', icon: 'tasks' },
  { label: 'Biblioteca', href: '/student/library', icon: 'book-open' },
  { label: 'Mi Perfil', href: '/student/profile', icon: 'user-cog' },
];
