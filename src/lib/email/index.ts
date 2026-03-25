import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

const DEFAULT_FROM =
  process.env.EMAIL_FROM ?? "HRFlow <noreply@hrflow.com>";

export interface SendEmailOptions {
  to: string | string[];
  subject: string;
  html: string;
  from?: string;
  replyTo?: string;
  cc?: string | string[];
  bcc?: string | string[];
  tags?: { name: string; value: string }[];
}

/**
 * Send an email using Resend.
 *
 * @param options - Email options (to, subject, html, etc.).
 * @returns The Resend response containing the email ID.
 * @throws If the Resend API returns an error.
 */
export async function sendEmail(
  options: SendEmailOptions
): Promise<{ id: string }> {
  const { to, subject, html, from, replyTo, cc, bcc, tags } = options;

  const { data, error } = await resend.emails.send({
    from: from ?? DEFAULT_FROM,
    to: Array.isArray(to) ? to : [to],
    subject,
    html,
    replyTo: replyTo ?? undefined,
    cc: cc ? (Array.isArray(cc) ? cc : [cc]) : undefined,
    bcc: bcc ? (Array.isArray(bcc) ? bcc : [bcc]) : undefined,
    tags: tags ?? undefined,
  });

  if (error) {
    console.error("[Email] Resend API error:", error);
    throw new Error(`Failed to send email: ${error.message}`);
  }

  if (!data) {
    throw new Error("Failed to send email: no data returned from Resend");
  }

  return { id: data.id };
}

/**
 * Send a templated welcome email to a new employee.
 */
export async function sendWelcomeEmail(
  to: string,
  firstName: string,
  temporaryPassword?: string
): Promise<{ id: string }> {
  const subject = "Welcome to HRFlow - Your Account is Ready";
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #2563eb;">Welcome to HRFlow!</h2>
      <p>Hi ${firstName},</p>
      <p>Your account has been created successfully. You can now log in to the HR portal to access your dashboard.</p>
      ${
        temporaryPassword
          ? `
        <div style="background: #f3f4f6; padding: 16px; border-radius: 8px; margin: 16px 0;">
          <p style="margin: 0;"><strong>Your temporary password:</strong></p>
          <p style="margin: 8px 0 0 0; font-family: monospace; font-size: 18px;">${temporaryPassword}</p>
        </div>
        <p style="color: #dc2626;">Please change your password after your first login.</p>
      `
          : ""
      }
      <p>
        <a href="${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}/login"
           style="display: inline-block; padding: 12px 24px; background: #2563eb; color: white; text-decoration: none; border-radius: 6px;">
          Log In to HRFlow
        </a>
      </p>
      <p style="color: #6b7280; font-size: 14px;">If you have any questions, please contact your HR department.</p>
    </div>
  `;

  return sendEmail({ to, subject, html });
}

/**
 * Send a payslip notification email.
 */
export async function sendPayslipEmail(
  to: string,
  firstName: string,
  period: string,
  payslipUrl?: string
): Promise<{ id: string }> {
  const subject = `Your Payslip for ${period} is Ready`;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #2563eb;">Payslip Available</h2>
      <p>Hi ${firstName},</p>
      <p>Your payslip for <strong>${period}</strong> is now available.</p>
      ${
        payslipUrl
          ? `
        <p>
          <a href="${payslipUrl}"
             style="display: inline-block; padding: 12px 24px; background: #2563eb; color: white; text-decoration: none; border-radius: 6px;">
            View Payslip
          </a>
        </p>
      `
          : `
        <p>
          <a href="${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}/dashboard/payslips"
             style="display: inline-block; padding: 12px 24px; background: #2563eb; color: white; text-decoration: none; border-radius: 6px;">
            View in Dashboard
          </a>
        </p>
      `
      }
      <p style="color: #6b7280; font-size: 14px;">This is an automated notification from HRFlow.</p>
    </div>
  `;

  return sendEmail({ to, subject, html });
}

/**
 * Send a leave request notification email.
 */
export async function sendLeaveNotificationEmail(
  to: string,
  employeeName: string,
  leaveType: string,
  startDate: string,
  endDate: string,
  status: string
): Promise<{ id: string }> {
  const isApprover = status === "PENDING";
  const subject = isApprover
    ? `Leave Request from ${employeeName} - Action Required`
    : `Your Leave Request has been ${status.toLowerCase().replace("_", " ")}`;

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #2563eb;">Leave Request ${isApprover ? "Pending Approval" : "Update"}</h2>
      <p>${
        isApprover
          ? `${employeeName} has submitted a leave request that requires your approval.`
          : `Hi ${employeeName}, your leave request status has been updated.`
      }</p>
      <div style="background: #f3f4f6; padding: 16px; border-radius: 8px; margin: 16px 0;">
        <p style="margin: 0;"><strong>Type:</strong> ${leaveType}</p>
        <p style="margin: 8px 0 0 0;"><strong>From:</strong> ${startDate}</p>
        <p style="margin: 8px 0 0 0;"><strong>To:</strong> ${endDate}</p>
        <p style="margin: 8px 0 0 0;"><strong>Status:</strong> ${status.replace("_", " ")}</p>
      </div>
      <p>
        <a href="${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}/dashboard/leave"
           style="display: inline-block; padding: 12px 24px; background: #2563eb; color: white; text-decoration: none; border-radius: 6px;">
          View in Dashboard
        </a>
      </p>
    </div>
  `;

  return sendEmail({ to, subject, html });
}

export { resend };
