import { getApiBase } from './apiBase';

// ── Backend OTP ───────────
// Sends a 6-digit code via backend → Twilio Verify (SMS/WhatsApp/Voice) or Resend email
export async function sendBackendOTP(
  contact: string, // phone number or email
  channel?: 'sms' | 'whatsapp' | 'call', // phone only — ignored for email
): Promise<{ success: boolean; otp?: string; channel?: string; error?: string }> {
  try {
    const isEmail = contact.includes('@');
    const body = isEmail ? { email: contact } : { phone: contact, ...(channel ? { channel } : {}) };
    const res = await fetch(`${getApiBase()}/otp/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) return { success: false, error: data.error || 'Failed to send OTP' };
    // The backend always responds 200 even when the code was never
    // actually delivered (e.g. Twilio/Resend not configured or the send
    // itself failed) — it only logs the code server-side in that case.
    // res.ok alone was previously treated as "code sent", so a delivery
    // failure looked identical to success: the user would see "Code
    // sent!" and wait for an SMS/email that was never actually delivered,
    // with no indication anything had gone wrong.
    if (!data.sent) {
      return { success: false, error: 'Could not deliver a verification code right now. Please try again shortly, or contact support if this continues.' };
    }
    // In dev mode, backend also returns the OTP directly for testing
    return { success: true, otp: data.otp, channel: data.channel };
  } catch {
    return { success: false, error: 'Could not reach server. Please check your connection.' };
  }
}

export async function verifyBackendOTP(
  contact: string,
  code: string,
): Promise<{ success: boolean; error?: string }> {
  try {
    const isEmail = contact.includes('@');
    const body = isEmail ? { email: contact, otp: code } : { phone: contact, otp: code };
    const res = await fetch(`${getApiBase()}/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok || !data.verified) return { success: false, error: data.error || 'Invalid code' };
    return { success: true };
  } catch {
    return { success: false, error: 'Could not reach server. Please check your connection.' };
  }
}
