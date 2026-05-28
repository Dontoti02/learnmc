export type UserRole = 'admin' | 'teacher' | 'student';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
}

export interface NavItem {
  label: string;
  href: string;
  icon: string;
}

export interface Student {
  id: string;
  name: string;
  grade: string;
  section: string;
  email: string;
  status: 'active' | 'inactive' | 'graduated';
}

export interface Teacher {
  id: string;
  name: string;
  subject: string;
  email: string;
  status: 'active' | 'inactive';
}

export interface GradeSection {
  id: string;
  grade: string;
  section: string;
  teacher: string;
  studentCount: number;
}
