import nodemailer from 'nodemailer';
import { SmtpConfig, DEFAULT_SMTP_CONFIG } from './smtp';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '';
const serverSupabase = createClient(supabaseUrl, supabaseKey);

/**
 * Obtiene la configuración SMTP actual desde Supabase o variables de entorno
 */
export async function getServerSmtpConfig(fallbackConfig?: Partial<SmtpConfig>): Promise<SmtpConfig> {
  if (fallbackConfig && fallbackConfig.servidor && fallbackConfig.usuario) {
    return { ...DEFAULT_SMTP_CONFIG, ...fallbackConfig } as SmtpConfig;
  }

  try {
    const { data, error } = await serverSupabase
      .from('configuracion_smtp')
      .select('*')
      .eq('id', 'smtp-config')
      .maybeSingle();

    if (!error && data) {
      return {
        activo: Boolean(data.activo),
        servidor: data.servidor || 'smtp.gmail.com',
        seguridad: data.seguridad || 'TLS',
        puerto: Number(data.puerto) || 587,
        usuario: data.usuario || '',
        contrasena: data.contrasena || '',
        correo_remitente: data.correo_remitente || '',
        nombre_remitente: data.nombre_remitente || 'I.E. Teniente Miguel Cortés',
      };
    }
  } catch (err) {
    console.warn('Error al leer configuracion_smtp en el servidor:', err);
  }

  // Fallback a variables de entorno si existen
  return {
    activo: process.env.SMTP_ACTIVE === 'true',
    servidor: process.env.SMTP_HOST || 'smtp.gmail.com',
    seguridad: (process.env.SMTP_SECURE === 'true' ? 'SSL' : 'TLS') as any,
    puerto: Number(process.env.SMTP_PORT) || 587,
    usuario: process.env.SMTP_USER || '',
    contrasena: process.env.SMTP_PASS || '',
    correo_remitente: process.env.SMTP_FROM || process.env.SMTP_USER || '',
    nombre_remitente: process.env.SMTP_FROM_NAME || 'I.E. Teniente Miguel Cortés',
  };
}

/**
 * Crea el transporter de Nodemailer
 */
export function createTransporter(config: SmtpConfig) {
  const isSecure = config.seguridad === 'SSL' || Number(config.puerto) === 465;

  return nodemailer.createTransport({
    host: config.servidor,
    port: Number(config.puerto),
    secure: isSecure,
    auth: {
      user: config.usuario,
      pass: config.contrasena,
    },
    tls: {
      rejectUnauthorized: false, // Permite conexiones en entornos de desarrollo
    },
    connectionTimeout: 10000,
  });
}

/**
 * Envía un correo electrónico
 */
export async function sendEmail({
  to,
  subject,
  html,
  text,
  customConfig,
}: {
  to: string;
  subject: string;
  html: string;
  text?: string;
  customConfig?: Partial<SmtpConfig>;
}): Promise<{ success: boolean; messageId?: string; error?: string }> {
  try {
    const config = await getServerSmtpConfig(customConfig);

    if (!config.activo && !customConfig) {
      return {
        success: false,
        error: 'El servicio de envío de correos (SMTP) está desactivado actualmente en la configuración del sistema.',
      };
    }

    if (!config.servidor || !config.usuario || !config.contrasena) {
      return {
        success: false,
        error: 'Las credenciales del servidor SMTP están incompletas. Configura el servidor, usuario y contraseña.',
      };
    }

    const transporter = createTransporter(config);
    const fromName = config.nombre_remitente || 'I.E. Teniente Miguel Cortés';
    const fromAddress = config.correo_remitente || config.usuario;

    const info = await transporter.sendMail({
      from: `"${fromName}" <${fromAddress}>`,
      to,
      subject,
      text: text || html.replace(/<[^>]+>/g, ' '),
      html,
    });

    return { success: true, messageId: info.messageId };
  } catch (error: any) {
    console.error('Error enviando correo vía SMTP:', error);
    return {
      success: false,
      error: error.message || 'Error desconocido al conectar con el servidor SMTP.',
    };
  }
}
