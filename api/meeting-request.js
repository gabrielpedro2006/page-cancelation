import {
  COMPANY_FIELDS,
  buildStatusHistory,
  getNotificationRecipientEmail,
  getSupabaseAdmin,
  sendCancellationNotificationEmail,
} from "./_shared.js";

export const config = {
  runtime: "nodejs",
};

function sanitizeText(value, maxLength = 120) {
  return String(value || "")
    .replace(/[\r\n\t]+/g, " ")
    .trim()
    .slice(0, maxLength);
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ ok: false, error: "Method Not Allowed" });
    return;
  }

  const companyId = sanitizeText(req.body?.companyId, 80);

  if (!companyId) {
    res.status(400).json({ ok: false, error: "companyId e obrigatorio." });
    return;
  }

  try {
    const supabase = getSupabaseAdmin();

    const { data: company, error: companyError } = await supabase
      .from("transfergest_registos")
      .select(COMPANY_FIELDS)
      .eq("id", companyId)
      .single();

    if (companyError || !company) {
      res.status(404).json({ ok: false, error: "Empresa nao encontrada." });
      return;
    }

    const today = new Date().toISOString().slice(0, 10);
    const mergedHistory = buildStatusHistory(company.estado_historico, "cancelado", today);

    const mergedObservation = [
      String(company.observacoes || "").trim(),
      `\n[LANDING ${new Date().toISOString()}] Cancelamento solicitado pela landing publica.`,
    ]
      .filter(Boolean)
      .join("\n")
      .trim();

    const updatePayload = {
      estado: "cancelado",
      estado_historico: mergedHistory,
      ultimo_contacto_em: today,
      interesse_email_marketing: false,
      observacoes: mergedObservation,
    };

    const { data: updatedCompany, error: updateError } = await supabase
      .from("transfergest_registos")
      .update(updatePayload)
      .eq("id", companyId)
      .select(COMPANY_FIELDS)
      .single();

    if (updateError) {
      res.status(500).json({ ok: false, error: updateError.message });
      return;
    }

    await sendCancellationNotificationEmail({
      company: updatedCompany,
    });

    res.status(200).json({
      ok: true,
      message: `Cancelamento registado e email enviado para ${getNotificationRecipientEmail()}.`,
      companyId,
    });
  } catch (error) {
    res.status(500).json({
      ok: false,
      error: error.message || "Unexpected error",
      details: error.details || null,
    });
  }
}
