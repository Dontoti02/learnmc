import { supabase } from './supabase';

export interface SmtpConfig {
  activo: boolean;
  servidor: string;
  seguridad: 'TLS' | 'SSL' | 'Ninguna';
  puerto: number;
  usuario: string;
  contrasena: string;
  correo_remitente: string;
  nombre_remitente: string;
}

export const DEFAULT_SMTP_CONFIG: SmtpConfig = {
  activo: false,
  servidor: 'smtp.gmail.com',
  seguridad: 'TLS',
  puerto: 587,
  usuario: '',
  contrasena: '',
  correo_remitente: '',
  nombre_remitente: '',
};

const LOCAL_STORAGE_KEY = 'learnmc_smtp_config';

/**
 * Obtiene la configuración SMTP desde Supabase (o caché local de respaldo)
 */
export async function getSmtpConfig(): Promise<{ config: SmtpConfig; isFromSupabase: boolean }> {
  try {
    const { data, error } = await supabase
      .from('configuracion_smtp')
      .select('*')
      .eq('id', 'smtp-config')
      .maybeSingle();

    if (!error && data) {
      const config: SmtpConfig = {
        activo: Boolean(data.activo),
        servidor: data.servidor || 'smtp.gmail.com',
        seguridad: data.seguridad || 'TLS',
        puerto: Number(data.puerto) || 587,
        usuario: data.usuario || '',
        contrasena: data.contrasena || '',
        correo_remitente: data.correo_remitente || '',
        nombre_remitente: data.nombre_remitente || '',
      };

      if (typeof window !== 'undefined') {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(config));
      }
      return { config, isFromSupabase: true };
    }
  } catch (err) {
    console.warn('Error conectando a configuracion_smtp en Supabase:', err);
  }

  // Fallback a localStorage
  if (typeof window !== 'undefined') {
    try {
      const local = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (local) {
        return { config: { ...DEFAULT_SMTP_CONFIG, ...JSON.parse(local) }, isFromSupabase: false };
      }
    } catch {}
  }

  return { config: DEFAULT_SMTP_CONFIG, isFromSupabase: false };
}

/**
 * Guarda la configuración SMTP en Supabase y localmente
 */
export async function saveSmtpConfig(config: SmtpConfig): Promise<{ success: boolean; error?: string }> {
  // Siempre guardar respaldo en localStorage
  if (typeof window !== 'undefined') {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(config));
  }

  try {
    const { error } = await supabase
      .from('configuracion_smtp')
      .upsert({
        id: 'smtp-config',
        activo: config.activo,
        servidor: config.servidor,
        seguridad: config.seguridad,
        puerto: Number(config.puerto),
        usuario: config.usuario,
        contrasena: config.contrasena,
        correo_remitente: config.correo_remitente,
        nombre_remitente: config.nombre_remitente,
        actualizado_en: new Date().toISOString(),
      }, { onConflict: 'id' });

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || 'Error de conexión con Supabase' };
  }
}
