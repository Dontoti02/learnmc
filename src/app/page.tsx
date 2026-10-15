"use client";

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useInstitutionConfig } from '@/lib/useInstitution';

export default function WelcomePage() {
  const { config: institution } = useInstitutionConfig();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [session, setSession] = useState<{ role: string; nombre: string } | null>(null);

  useEffect(() => {
    try {
      const role = localStorage.getItem('session_role');
      const user = localStorage.getItem('session_user');
      if (role && user) {
        const parsed = JSON.parse(user);
        setSession({ role, nombre: parsed.nombre || 'Usuario' });
      }
    } catch {}
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 20) {
        setIsScrolled(true);
      } else {
        setIsScrolled(false);
      }
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <div className="min-h-screen bg-surface text-on-surface font-sans selection:bg-primary/20">
      {/* Custom self-contained styles for premium animations */}
      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes float {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          50% { transform: translateY(-15px) rotate(1deg); }
        }
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(30px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes pulseGlow {
          0%, 100% { opacity: 0.6; }
          50% { opacity: 0.95; }
        }
        .animate-float {
          animation: float 6s ease-in-out infinite;
        }
        .animate-fade-in-up {
          animation: fadeInUp 0.8s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .animate-delay-100 {
          animation-delay: 100ms;
        }
        .animate-delay-200 {
          animation-delay: 200ms;
        }
        .animate-delay-300 {
          animation-delay: 300ms;
        }
        .pulse-glow {
          animation: pulseGlow 4s ease-in-out infinite;
        }
        html {
          scroll-behavior: smooth;
        }
      `}} />

      {/* Header / Navbar */}
      <header className={`fixed top-0 left-0 w-full z-50 transition-all duration-300 ${
        isScrolled 
          ? 'bg-surface-container-lowest/90 backdrop-blur-md border-b border-surface-container-highest shadow-sm py-3' 
          : 'bg-transparent py-5'
      }`}>
        <div className="max-w-7xl mx-auto px-6 flex justify-between items-center">
          {/* Logo brand */}
          <Link href="#inicio" className="flex items-center gap-3 group">
            <div className="w-10 h-10 bg-primary/10 border border-primary/20 rounded-xl flex items-center justify-center p-1 shadow-sm group-hover:scale-105 transition-transform duration-300 overflow-hidden">
              {institution.logo_url ? (
                <img src={institution.logo_url} alt="Logo" className="w-full h-full object-contain filter drop-shadow-sm" />
              ) : (
                <span className="material-symbols-outlined text-primary text-xl font-bold" style={{ fontVariationSettings: "'FILL' 1" }}>
                  school
                </span>
              )}
            </div>
            <div>
              <span className="text-body-md font-bold text-on-surface leading-none block tracking-tight">
                {institution.siglas || 'I.E.'}
              </span>
              <span className="text-label-sm font-semibold text-primary block tracking-wider uppercase">
                {institution.nombre_corto || 'Miguel Cortés'}
              </span>
            </div>
          </Link>

          {/* Desktop Nav Links */}
          <nav className="hidden md:flex items-center gap-8 text-body-sm font-semibold text-on-surface-variant">
            <Link href="#inicio" className="hover:text-primary transition-colors py-1 relative after:absolute after:bottom-0 after:left-0 after:h-[2px] after:w-0 hover:after:w-full after:bg-primary after:transition-all">Inicio</Link>
            <Link href="#historia" className="hover:text-primary transition-colors py-1 relative after:absolute after:bottom-0 after:left-0 after:h-[2px] after:w-0 hover:after:w-full after:bg-primary after:transition-all">Historia</Link>
            <Link href="#mision-vision" className="hover:text-primary transition-colors py-1 relative after:absolute after:bottom-0 after:left-0 after:h-[2px] after:w-0 hover:after:w-full after:bg-primary after:transition-all">Misión y Visión</Link>
            <Link href="#galeria" className="hover:text-primary transition-colors py-1 relative after:absolute after:bottom-0 after:left-0 after:h-[2px] after:w-0 hover:after:w-full after:bg-primary after:transition-all">Galería</Link>
            {session ? (
              <Link 
                href={`/${session.role}`} 
                className="bg-primary text-on-primary px-5 py-2 rounded-xl font-medium hover:bg-surface-tint shadow-sm hover:shadow active:scale-95 transition-all flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-[18px]">dashboard</span>
                <span>Ir a mi Panel ({session.role === 'admin' ? 'Admin' : session.role === 'teacher' ? 'Docente' : 'Estudiante'})</span>
              </Link>
            ) : (
              <Link 
                href="/login" 
                className="bg-primary text-on-primary px-5 py-2 rounded-xl font-medium hover:bg-surface-tint shadow-sm hover:shadow active:scale-95 transition-all flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-[18px]">login</span>
                <span>Ingresar al Portal</span>
              </Link>
            )}
          </nav>

          {/* Mobile menu toggle button */}
          <button 
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 text-on-surface-variant hover:text-on-surface hover:bg-surface-container rounded-lg transition-colors"
          >
            <span className="material-symbols-outlined text-[24px]">
              {mobileMenuOpen ? 'close' : 'menu'}
            </span>
          </button>
        </div>

        {/* Mobile Menu Panel */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-surface-container-lowest border-b border-surface-container-highest px-6 py-4 flex flex-col gap-4 shadow-lg animate-fade-in-up">
            <Link 
              href="#inicio" 
              onClick={() => setMobileMenuOpen(false)}
              className="text-body-md font-semibold text-on-surface hover:text-primary py-1.5 border-b border-surface-container transition-colors"
            >
              Inicio
            </Link>
            <Link 
              href="#historia" 
              onClick={() => setMobileMenuOpen(false)}
              className="text-body-md font-semibold text-on-surface hover:text-primary py-1.5 border-b border-surface-container transition-colors"
            >
              Historia
            </Link>
            <Link 
              href="#mision-vision" 
              onClick={() => setMobileMenuOpen(false)}
              className="text-body-md font-semibold text-on-surface hover:text-primary py-1.5 border-b border-surface-container transition-colors"
            >
              Misión y Visión
            </Link>
            <Link 
              href="#galeria" 
              onClick={() => setMobileMenuOpen(false)}
              className="text-body-md font-semibold text-on-surface hover:text-primary py-1.5 border-b border-surface-container transition-colors"
            >
              Galería
            </Link>
            <Link 
              href={session ? `/${session.role}` : "/login"} 
              onClick={() => setMobileMenuOpen(false)}
              className="bg-primary text-on-primary px-5 py-3 rounded-xl font-medium hover:bg-surface-tint text-center shadow-sm flex items-center justify-center gap-2"
            >
              <span className="material-symbols-outlined text-[18px]">{session ? 'dashboard' : 'login'}</span>
              <span>{session ? 'Ir a mi Panel' : 'Ingresar al Portal Académico'}</span>
            </Link>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section id="inicio" className="relative pt-32 pb-20 md:pt-40 md:pb-28 overflow-hidden bg-gradient-to-br from-surface via-surface to-primary/5">
        {/* Glow decorative bubbles */}
        <div className="absolute top-1/4 right-0 w-96 h-96 bg-primary/10 rounded-full blur-3xl pulse-glow pointer-events-none" />
        <div className="absolute bottom-10 left-10 w-80 h-80 bg-tertiary/10 rounded-full blur-3xl pointer-events-none" style={{ animationDelay: '2s' }} />

        <div className="max-w-7xl mx-auto px-6 grid md:grid-cols-12 gap-12 items-center">
          <div className="md:col-span-7 flex flex-col items-start gap-6 animate-fade-in-up">
            <span className="inline-flex items-center gap-1.5 bg-primary/10 text-primary px-3 py-1 rounded-full text-label-sm font-semibold tracking-wider uppercase border border-primary/20">
              <span className="material-symbols-outlined text-[14px]">stars</span>
              Fundada en 1961 en Castilla, Piura
            </span>
            <h1 className="text-headline-xl font-bold text-on-surface tracking-tight leading-tight md:text-5xl lg:text-6xl">
              Educación que inspira, <br />
              <span className="text-primary relative inline-block">
                Liderazgo
                <span className="absolute bottom-1.5 left-0 w-full h-2 bg-primary/20 -z-10 rounded" />
              </span> que transforma
            </h1>
            <p className="text-body-lg text-on-surface-variant max-w-2xl font-light leading-relaxed">
              Formamos estudiantes competentes, autónomos y emprendedores con cimientos sólidos en valores éticos, ciencia, tecnología e inclusión.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto pt-2">
              <Link 
                href={session ? `/${session.role}` : "/login"} 
                className="bg-primary text-on-primary px-6 py-3.5 rounded-xl font-bold hover:bg-surface-tint shadow-lg shadow-primary/15 transition-all text-center flex items-center justify-center gap-2 active:scale-95 hover:-translate-y-0.5"
              >
                <span className="material-symbols-outlined font-bold">arrow_forward</span>
                <span>{session ? 'Ir a mi Panel Académico' : 'Acceder al Portal Académico'}</span>
              </Link>
              <Link 
                href="#historia" 
                className="bg-surface-container text-on-surface-variant hover:text-on-surface px-6 py-3.5 rounded-xl font-semibold hover:bg-surface-container-high transition-all text-center flex items-center justify-center gap-2 border border-surface-container-highest"
              >
                Conocer Historia
              </Link>
            </div>
            
            {/* Quick Metrics */}
            <div className="grid grid-cols-3 gap-6 border-t border-surface-container-highest pt-8 mt-4 w-full">
              <div>
                <p className="text-headline-md font-extrabold text-primary">65+</p>
                <p className="text-label-sm text-on-surface-variant font-medium">Años de Tradición</p>
              </div>
              <div>
                <p className="text-headline-md font-extrabold text-tertiary">100%</p>
                <p className="text-label-sm text-on-surface-variant font-medium">Educación Inclusiva</p>
              </div>
              <div>
                <p className="text-headline-md font-extrabold text-secondary">A1</p>
                <p className="text-label-sm text-on-surface-variant font-medium">Calidad Regional</p>
              </div>
            </div>
          </div>

          <div className="md:col-span-5 flex justify-center items-center animate-fade-in-up animate-delay-200">
            <div className="relative w-full max-w-sm md:max-w-md aspect-square flex items-center justify-center">
              {/* Animated decorative ring */}
              <div className="absolute inset-2 border-2 border-dashed border-primary/20 rounded-full animate-[spin_40s_linear_infinite]" />
              <div className="absolute inset-8 border border-tertiary/10 rounded-full animate-[spin_20s_linear_infinite_reverse]" />
              
              {/* Floating Image */}
              <div className="w-[85%] h-[85%] relative rounded-3xl overflow-hidden shadow-2xl bg-surface-container-lowest border border-surface-container-highest p-4 animate-float">
                <img 
                  src="/img/cortes1.png" 
                  alt="I.E. Miguel Cortés" 
                  className="w-full h-full object-cover rounded-2xl"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Historia Section */}
      <section id="historia" className="py-20 bg-surface-container-lowest border-y border-surface-container-highest">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid md:grid-cols-12 gap-12 items-center">
            {/* Left Column: Image with animated card */}
            <div className="md:col-span-5 order-2 md:order-1 flex justify-center">
              <div className="relative group">
                {/* Background shadow glow */}
                <div className="absolute -inset-1 bg-gradient-to-r from-primary to-tertiary rounded-2xl blur opacity-25 group-hover:opacity-40 transition duration-300" />
                <div className="relative bg-surface-container-lowest p-3 rounded-2xl border border-surface-container-highest shadow-xl overflow-hidden max-w-sm lg:max-w-md">
                  <div className="overflow-hidden rounded-xl aspect-[4/3] relative">
                    <img 
                      src="/img/cortes2.jpg" 
                      alt="Historia Colegio Miguel Cortés" 
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div className="p-3 bg-surface-container-low rounded-lg mt-3 flex items-center justify-between">
                    <span className="text-label-sm font-bold text-on-surface-variant flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-primary text-[18px]">photo_library</span>
                      Archivo Histórico I.E. Miguel Cortés
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Narrative */}
            <div className="md:col-span-7 order-1 md:order-2 flex flex-col gap-5">
              <span className="text-label-sm font-semibold text-primary tracking-widest uppercase">Memoria Institucional</span>
              <h2 className="text-headline-xl font-bold text-on-surface tracking-tight">Nuestra Historia</h2>
              <div className="h-1 w-20 bg-primary rounded" />
              <div className="space-y-4 text-body-md text-on-surface-variant font-light leading-relaxed text-justify">
                <p>
                  Fundada en <strong>1961 en Castilla</strong>, la institución inició sus clases de manera humilde en las graderías del Estadio &quot;Miguel Grau&quot; de Piura, albergando a una promoción inicial de <strong>129 alumnos</strong>.
                </p>
                <p>
                  Su creación oficial se concretó el <strong>21 de abril</strong> de ese año, rindiendo un merecido homenaje al héroe piurano <strong>Miguel Cortés del Castillo</strong>. Gracias a la generosa donación de un terreno por parte de la comuna y el valioso apoyo de toda la comunidad educativa, se construyeron los primeros cimientos de su infraestructura propia.
                </p>
                <p>
                  A lo largo de las décadas, respondiendo a la gran demanda social, amplió su oferta educativa incorporando la secundaria nocturna en <strong>1968</strong> y el nivel primario en <strong>1976</strong>, consolidándose como un pilar fundamental e histórico de la educación en la región Piura.
                </p>
              </div>
              
              {/* Highlight facts */}
              <div className="mt-2">
                <div className="flex gap-3 items-start p-3 bg-surface-container-low rounded-lg border border-surface-container-highest max-w-md">
                  <span className="material-symbols-outlined text-primary text-[24px]" style={{ fontVariationSettings: "'FILL' 1" }}>military_tech</span>
                  <div>
                    <h4 className="text-label-md font-bold text-on-surface">Miguel Cortés del Castillo</h4>
                    <p className="text-label-sm text-on-surface-variant font-light mt-0.5">Héroe de la batalla de San Pablo</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Mision y Vision Section */}
      <section id="mision-vision" className="py-20 bg-surface">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center max-w-2xl mx-auto mb-16 flex flex-col gap-3">
            <span className="text-label-sm font-semibold text-primary tracking-widest uppercase">Principios Rectores</span>
            <h2 className="text-headline-xl font-bold text-on-surface tracking-tight">Misión y Visión al 2028</h2>
            <div className="h-1 w-20 bg-primary rounded mx-auto" />
            <p className="text-body-md text-on-surface-variant font-light leading-relaxed">
              Guiamos nuestra labor pedagógica y de gestión diaria bajo metas claras y un compromiso férreo con el desarrollo integral del educando.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-8 items-stretch">
            {/* Mision Card */}
            <div className="bg-surface-container-lowest rounded-2xl p-8 border border-surface-container-highest shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between group">
              <div>
                <div className="w-12 h-12 bg-primary/10 text-primary rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 group-hover:bg-primary group-hover:text-on-primary transition-all duration-300">
                  <span className="material-symbols-outlined text-[26px]">lightbulb</span>
                </div>
                <h3 className="text-headline-md font-bold text-on-surface mb-4">Nuestra Misión</h3>
                <p className="text-body-md text-on-surface-variant font-light leading-relaxed text-justify">
                  Formar estudiantes competentes, autónomos y emprendedores, con sólidos valores de respeto, responsabilidad y honestidad. La institución promueve una educación integral, científica, tecnológica e inclusiva, fuertemente respaldada por docentes actualizados, infraestructura adecuada y la participación activa de las familias e instituciones del entorno.
                </p>
              </div>
              <div className="border-t border-surface-container pt-4 mt-8 flex items-center justify-between text-label-sm font-semibold text-primary">
                <span>Pilares: Respeto, Responsabilidad, Honestidad</span>
                <span className="material-symbols-outlined text-[18px]">verified</span>
              </div>
            </div>

            {/* Vision Card */}
            <div className="bg-surface-container-lowest rounded-2xl p-8 border border-surface-container-highest shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between group">
              <div>
                <div className="w-12 h-12 bg-tertiary/10 text-tertiary rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 group-hover:bg-tertiary group-hover:text-on-tertiary transition-all duration-300">
                  <span className="material-symbols-outlined text-[26px]">trending_up</span>
                </div>
                <h3 className="text-headline-md font-bold text-on-surface mb-4">Visión al 2028</h3>
                <p className="text-body-md text-on-surface-variant font-light leading-relaxed text-justify">
                  Ser un referente educativo destacado con estudiantes críticos, innovadores y con alto respeto del medio ambiente, bajo la aplicación de un currículo pertinente y un clima institucional que fomente activamente el liderazgo y la proyección social.
                </p>
              </div>
              <div className="border-t border-surface-container pt-4 mt-8 flex items-center justify-between text-label-sm font-semibold text-tertiary">
                <span>Pilares: Innovación, Liderazgo, Proyección Social</span>
                <span className="material-symbols-outlined text-[18px]">workspace_premium</span>
              </div>
            </div>
          </div>

          {/* Banner Image bottom */}
          <div className="mt-16 rounded-2xl overflow-hidden relative shadow-xl aspect-[16/6] md:aspect-[21/7] max-h-80 border border-surface-container-highest group">
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent z-10" />
            <img 
              src="/img/cortes4.jpeg" 
              alt="Instalaciones Colegio" 
              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
            <div className="absolute bottom-6 left-6 z-20 text-white flex flex-col gap-1">
              <span className="text-label-sm uppercase tracking-wider text-primary-fixed font-bold">Instalaciones</span>
              <h4 className="text-headline-md font-bold leading-tight">Infraestructura adecuada para una educación integral</h4>
            </div>
          </div>
        </div>
      </section>

      {/* Galería Section */}
      <section id="galeria" className="py-20 bg-surface-container-lowest border-t border-surface-container-highest">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center max-w-2xl mx-auto mb-16 flex flex-col gap-3">
            <span className="text-label-sm font-semibold text-primary tracking-widest uppercase">Nuestras Vivencias</span>
            <h2 className="text-headline-xl font-bold text-on-surface tracking-tight">Galería Institucional</h2>
            <div className="h-1 w-20 bg-primary rounded mx-auto" />
            <p className="text-body-md text-on-surface-variant font-light leading-relaxed">
              Explora algunos momentos importantes, aulas y la vida diaria en nuestro emblemático colegio.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
            {/* Image 1 */}
            <div className="relative group overflow-hidden rounded-2xl border border-surface-container-highest shadow-sm aspect-[4/3] bg-surface-container">
              <img 
                src="/img/cortes5.png" 
                alt="Estudiantes en Actividades" 
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-5 text-white">
                <h4 className="text-body-md font-bold">Actividades y Eventos</h4>
                <p className="text-label-sm text-slate-200">Participación activa de toda la comunidad.</p>
              </div>
            </div>

            {/* Image 2 */}
            <div className="relative group overflow-hidden rounded-2xl border border-surface-container-highest shadow-sm aspect-[4/3] bg-surface-container">
              <img 
                src="/img/cortes6.png" 
                alt="Infraestructura Educativa" 
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-5 text-white">
                <h4 className="text-body-md font-bold">Instalaciones Modernas</h4>
                <p className="text-label-sm text-slate-200">Aulas equipadas para el aprendizaje científico y tecnológico.</p>
              </div>
            </div>

            {/* Image 3 */}
            <div className="relative group overflow-hidden rounded-2xl border border-surface-container-highest shadow-sm aspect-[4/3] bg-surface-container">
              <img 
                src="/img/cortes1.png" 
                alt="Fachada Colegio" 
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-5 text-white">
                <h4 className="text-body-md font-bold">Portal Institucional</h4>
                <p className="text-label-sm text-slate-200">Nuestra identidad educativa y valores.</p>
              </div>
            </div>

            {/* Image 4 */}
            <div className="relative group overflow-hidden rounded-2xl border border-surface-container-highest shadow-sm aspect-[4/3] bg-surface-container sm:col-span-2 md:col-span-1">
              <img 
                src="/img/cortes2.jpg" 
                alt="Orígenes e Historia" 
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-5 text-white">
                <h4 className="text-body-md font-bold">Reseña Histórica</h4>
                <p className="text-label-sm text-slate-200">Orígenes fundacionales en Castilla, 1961.</p>
              </div>
            </div>

            {/* Image 5 */}
            <div className="relative group overflow-hidden rounded-2xl border border-surface-container-highest shadow-sm aspect-[4/3] bg-surface-container sm:col-span-2 md:col-span-2">
              <img 
                src="/img/cortes4.jpeg" 
                alt="Ambiente Escolar" 
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-5 text-white">
                <h4 className="text-body-md font-bold">Educación del Futuro</h4>
                <p className="text-label-sm text-slate-200">Comprometidos con el desarrollo integral y la proyección social.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-surface-container-lowest border-t border-surface-container-highest py-12">
        <div className="max-w-7xl mx-auto px-6 grid md:grid-cols-4 gap-8">
          <div className="md:col-span-2 flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-primary rounded-lg flex items-center justify-center">
                <span className="material-symbols-outlined text-on-primary text-[18px]">school</span>
              </div>
              <span className="text-body-md font-bold text-on-surface">I.E. Teniente Miguel Cortés del Castillo</span>
            </div>
            <p className="text-label-sm text-on-surface-variant font-light max-w-sm">
              Brindando una educación científica, inclusiva e inspiradora a la juventud del distrito de Castilla en Piura desde 1961.
            </p>
          </div>
          <div>
            <h5 className="text-label-md font-bold text-on-surface mb-3 uppercase tracking-wider text-xs">Secciones</h5>
            <ul className="space-y-2 text-label-sm text-on-surface-variant">
              <li><Link href="#inicio" className="hover:text-primary transition-colors">Inicio</Link></li>
              <li><Link href="#historia" className="hover:text-primary transition-colors">Historia</Link></li>
              <li><Link href="#mision-vision" className="hover:text-primary transition-colors">Misión y Visión</Link></li>
              <li><Link href="#galeria" className="hover:text-primary transition-colors">Galería</Link></li>
            </ul>
          </div>
          <div className="flex flex-col gap-3">
            <h5 className="text-label-md font-bold text-on-surface mb-3 uppercase tracking-wider text-xs">Acceso Rápido</h5>
            <Link 
              href="/login" 
              className="bg-primary text-on-primary px-4 py-2.5 rounded-lg text-center text-label-sm font-semibold hover:bg-surface-tint shadow-sm inline-flex items-center justify-center gap-2"
            >
              <span className="material-symbols-outlined text-[16px]">key</span>
              Acceder al Sistema
            </Link>
          </div>
        </div>
        <div className="max-w-7xl mx-auto px-6 border-t border-surface-container pt-6 mt-8 flex flex-col sm:flex-row justify-between items-center gap-4 text-label-sm text-on-surface-variant font-light">
          <span>&copy; {new Date().getFullYear()} I.E. Teniente Miguel Cortés del Castillo. Todos los derechos reservados.</span>
          <span className="flex items-center gap-1">
            <span className="material-symbols-outlined text-[14px]">location_on</span>
            Castilla - Piura, Perú
          </span>
        </div>
      </footer>
    </div>
  );
}
