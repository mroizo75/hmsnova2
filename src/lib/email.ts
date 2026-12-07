/**
 * Email utility - wrapper for email service
 * Re-exports sendEmail from email-service for compatibility
 */

import { Resend } from "resend";
import { emailSendQueue, isResendRateLimitError } from "@/lib/email-rate-queue";

const FROM_EMAIL = process.env.RESEND_FROM_EMAIL ?? "HMS Nova <noreply@hmsnova.no>";

let resendClient: Resend | null = null;

function getResend(): Resend {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error("RESEND_API_KEY mangler");
  }
  if (!resendClient) {
    resendClient = new Resend(apiKey);
  }
  return resendClient;
}

interface SendEmailParams {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
}

function asRateLimitError(error: { message: string; name?: string; statusCode?: number | null }): Error {
  const wrapped = new Error(`Failed to send email: ${error.message}`);
  if (isResendRateLimitError(error)) {
    wrapped.name = "rate_limit_exceeded";
  }
  return wrapped;
}

async function deliverEmail({ to, subject, html, replyTo }: SendEmailParams) {
  const { data, error } = await getResend().emails.send({
    from: FROM_EMAIL,
    to: [to],
    subject,
    html,
    ...(replyTo ? { replyTo } : {}),
  });

  if (error) {
    throw asRateLimitError(error);
  }

  return { success: true as const, messageId: data?.id };
}

/**
 * Generic email sender. Køen holder utsendingen under Resend sin grense
 * og prøver på nytt når API-et svarer «Too many requests».
 */
export async function sendEmail(params: SendEmailParams) {
  try {
    const result = await emailSendQueue.enqueue(() => deliverEmail(params));
    console.log(`✅ Email sent to ${params.to}:`, result.messageId);
    return result;
  } catch (error) {
    console.error("Send email error:", error);
    throw error;
  }
}

