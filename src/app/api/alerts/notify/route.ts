import { NextResponse } from 'next/server';
import { sendEmail, getServerSmtpConfig } from '@/lib/emailService';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '';
const supabase = createClient(supabaseUrl, supabaseKey);

export async function POST(request: Request) {
  try {
    const { studentId, studentName, tipo_alerta, detalle, nivel, curso, grado, seccion, docenteNombre } = await request.json();

    let recipientEmail = '';

    // 1. Buscar correo del estudiante
    if (studentId) {
      const { data: student } = await supabase
        .from('estudiantes')
        .select('email, nombre')
        .eq('id', studentId)
        .maybeSingle();

      if (student?.email) {
        recipientEmail = student.email;
      }
    }

    // Si no se encontró por ID, intentar buscar por nombre
    if (!recipientEmail && studentName) {
      const { data: student } = await supabase
        .from('estudiantes')
        .select('email')
        .ilike('nombre', `%${studentName}%`)
        .maybeSingle();

      if (student?.email) {
        recipientEmail = student.email;
      }
    }

    if (!recipientEmail) {
      return NextResponse.json({
        success: false,
        error: `No se encontró el correo institucional registrado para el estudiante "${studentName}".`,
      }, { status: 404 });
    }

    // 2. Verificar configuración SMTP
    const smtpConfig = await getServerSmtpConfig();
    if (!smtpConfig.activo) {
      return NextResponse.json({
        success: false,
        isSmtpDisabled: true,
        error: 'El servicio de correo saliente está desactivado. El Administrador debe activarlo en la sección de Configuración para enviar alertas por correo.',
      }, { status: 400 });
    }

    const badgeColor = nivel === 'Alto' ? '#e11d48' : nivel === 'Medio' ? '#d97706' : '#2563eb';

    const alertHtml = `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
        <div style="background: #15803d; padding: 22px; text-align: center; color: #ffffff;">
          <h1 style="margin: 0; font-size: 20px; font-weight: 700;">I.E. Teniente Miguel Cortés</h1>
          <p style="margin: 4px 0 0 0; font-size: 13px; opacity: 0.9;">Notificación de Alerta Académica</p>
        </div>
        <div style="padding: 30px 24px;">
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px;">
            <h2 style="color: #0f172a; font-size: 18px; margin: 0;">Estimado(a) estudiante ${studentName},</h2>
            <span style="background: ${badgeColor}; color: #ffffff; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 9999px; text-transform: uppercase;">
              Riesgo ${nivel}
            </span>
          </div>

          <p style="color: #475569; font-size: 14px; line-height: 1.6;">
            Te informamos que tu docente ha registrado una alerta de seguimiento académico en el sistema de gestión escolar:
          </p>

          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 20px; margin: 20px 0;">
            <table style="width: 100%; font-size: 14px; color: #334155; line-height: 1.8;">
              <tr>
                <td style="font-weight: 600; width: 140px; color: #64748b;">Tipo de alerta:</td>
                <td><strong style="color: #0f172a;">${tipo_alerta}</strong></td>
              </tr>
              ${curso ? `<tr><td style="font-weight: 600; color: #64748b;">Curso:</td><td>${curso}</td></tr>` : ''}
              ${grado && seccion ? `<tr><td style="font-weight: 600; color: #64748b;">Grado y Sección:</td><td>${grado} Grado - Sección "${seccion}"</td></tr>` : ''}
              ${docenteNombre ? `<tr><td style="font-weight: 600; color: #64748b;">Docente:</td><td>Prof. ${docenteNombre}</td></tr>` : ''}
              <tr>
                <td style="font-weight: 600; color: #64748b; vertical-align: top;">Observación:</td>
                <td style="color: #b91c1c; font-weight: 500;">${detalle}</td>
              </tr>
            </table>
          </div>

          <p style="color: #475569; font-size: 13px; line-height: 1.6;">
            💡 <strong>Recomendación:</strong> Te sugerimos ingresar a tu portal de estudiante para revisar tus tareas pendientes o comunicarte con tu docente para nivelar tus calificaciones y asistencia.
          </p>

          <div style="text-align: center; margin: 26px 0 10px 0;">
            <a href="${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/student" style="background: #15803d; color: #ffffff; text-decoration: none; padding: 12px 28px; border-radius: 8px; font-weight: 600; font-size: 14px; display: inline-block;">
              Acceder a Mi Portal Estudiante
            </a>
          </div>
        </div>
        <div style="background: #f1f5f9; padding: 16px 24px; text-align: center; font-size: 12px; color: #94a3b8; border-top: 1px solid #e2e8f0;">
          Comunicación oficial automática emitida por la I.E. Teniente Miguel Cortés del Castillo.
        </div>
      </div>
    `;

    const result = await sendEmail({
      to: recipientEmail,
      subject: `Alerta Académica (${tipo_alerta}) - I.E. Teniente Miguel Cortés`,
      html: alertHtml,
    });

    if (!result.success) {
      return NextResponse.json({ success: false, error: result.error }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message: `Notificación enviada con éxito a ${recipientEmail}`,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
