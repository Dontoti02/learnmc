import { NextResponse } from 'next/server';
import { sendEmail, getServerSmtpConfig } from '@/lib/emailService';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '';
const supabase = createClient(supabaseUrl, supabaseKey);

export async function POST(request: Request) {
  try {
    const { email } = await request.json();

    if (!email || !email.includes('@')) {
      return NextResponse.json({ success: false, error: 'Por favor ingresa un correo institucional válido.' }, { status: 400 });
    }

    const cleanEmail = email.trim().toLowerCase();

    // 1. Buscar en administradores
    let userFound: { role: string; nombre: string; email: string; password?: string } | null = null;

    const { data: admin } = await supabase
      .from('administradores')
      .select('*')
      .ilike('email', cleanEmail)
      .maybeSingle();

    if (admin) {
      userFound = {
        role: 'Administrador',
        nombre: admin.nombre || 'Administrador',
        email: admin.email,
        password: admin.contrasena || 'admin123',
      };
    }

    // 2. Buscar en docentes si no es admin
    if (!userFound) {
      const { data: doc } = await supabase
        .from('docentes')
        .select('*')
        .ilike('email', cleanEmail)
        .maybeSingle();

      if (doc) {
        userFound = {
          role: 'Docente',
          nombre: doc.nombre,
          email: doc.email,
          password: doc.contrasena || doc.id || '123456',
        };
      }
    }

    // 3. Buscar en estudiantes si no es docente
    if (!userFound) {
      const { data: est } = await supabase
        .from('estudiantes')
        .select('*')
        .ilike('email', cleanEmail)
        .maybeSingle();

      if (est) {
        userFound = {
          role: 'Estudiante',
          nombre: est.nombre,
          email: est.email,
          password: est.contrasena || est.id || '123456',
        };
      }
    }

    if (!userFound) {
      return NextResponse.json({
        success: false,
        error: 'No se encontró ningún usuario registrado con el correo ingresado. Verifica la dirección o comunícate con la administración.',
      }, { status: 404 });
    }

    // Verificar si el servicio SMTP está activo
    const smtpConfig = await getServerSmtpConfig();

    if (!smtpConfig.activo) {
      return NextResponse.json({
        success: false,
        isSmtpDisabled: true,
        error: 'El servicio de correo saliente está desactivado en la plataforma. El administrador debe activarlo en la sección de Configuración para el envío automático.',
      }, { status: 400 });
    }

    const htmlBody = `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
        <div style="background: #15803d; padding: 24px; text-align: center; color: #ffffff;">
          <h1 style="margin: 0; font-size: 22px; font-weight: 700;">I.E. Teniente Miguel Cortés</h1>
          <p style="margin: 4px 0 0 0; font-size: 14px; opacity: 0.9;">Recuperación de Contraseña</p>
        </div>
        <div style="padding: 32px 24px;">
          <h2 style="color: #1e293b; font-size: 18px; margin-top: 0;">Estimado(a) ${userFound.nombre},</h2>
          <p style="color: #475569; font-size: 14px; line-height: 1.6;">
            Has solicitado la recuperación de tus credenciales de acceso al <strong>Portal Académico Miguel Cortés</strong>.
          </p>
          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 20px; margin: 24px 0;">
            <p style="margin: 0 0 10px 0; font-size: 13px; color: #64748b; font-weight: 600; text-transform: uppercase;">Tus datos de acceso:</p>
            <table style="width: 100%; font-size: 14px; color: #334155;">
              <tr>
                <td style="padding: 4px 0; font-weight: 600; width: 120px;">Rol:</td>
                <td style="padding: 4px 0;">${userFound.role}</td>
              </tr>
              <tr>
                <td style="padding: 4px 0; font-weight: 600;">Usuario/Email:</td>
                <td style="padding: 4px 0; font-family: monospace; color: #0f766e;">${userFound.email}</td>
              </tr>
              <tr>
                <td style="padding: 4px 0; font-weight: 600;">Contraseña:</td>
                <td style="padding: 4px 0; font-family: monospace; font-weight: bold; font-size: 16px; color: #15803d;">${userFound.password}</td>
              </tr>
            </table>
          </div>
          <p style="color: #475569; font-size: 13px; line-height: 1.6;">
            Por seguridad, una vez ingreses al sistema te recomendamos actualizar tu contraseña desde la sección <strong>Mi Perfil</strong>.
          </p>
          <div style="text-align: center; margin: 30px 0 10px 0;">
            <a href="${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/login" style="background: #15803d; color: #ffffff; text-decoration: none; padding: 12px 28px; border-radius: 8px; font-weight: 600; font-size: 14px; display: inline-block;">
              Iniciar Sesión en el Portal
            </a>
          </div>
        </div>
        <div style="background: #f1f5f9; padding: 16px 24px; text-align: center; font-size: 12px; color: #94a3b8; border-top: 1px solid #e2e8f0;">
          Si tú no solicitaste esta recuperación, puedes ignorar este mensaje.<br/>
          © ${new Date().getFullYear()} I.E. Teniente Miguel Cortés del Castillo · Sullana, Perú
        </div>
      </div>
    `;

    const result = await sendEmail({
      to: userFound.email,
      subject: 'Recuperación de Acceso - Portal Académico Miguel Cortés',
      html: htmlBody,
    });

    if (!result.success) {
      return NextResponse.json({ success: false, error: result.error }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message: `Se ha enviado un correo con tus credenciales de acceso a ${userFound.email}.`,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
