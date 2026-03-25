export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { db } from "@/lib/db";
import { forgotPasswordSchema } from "@/lib/validations/auth";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    // Validate input
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      const firstError = parsed.error.issues[0];
      return NextResponse.json(
        { error: firstError.message },
        { status: 400 }
      );
    }

    const { email } = parsed.data;
    const normalizedEmail = email.toLowerCase().trim();

    // Always return success to prevent email enumeration
    const successResponse = NextResponse.json(
      {
        message:
          "If an account with that email exists, a password reset link has been sent.",
      },
      { status: 200 }
    );

    // Find user (but don't reveal if they exist)
    const user = await db.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user) {
      return successResponse;
    }

    // Generate reset token
    const resetToken = uuidv4();
    const expires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    // Delete any existing reset tokens for this email
    await db.verificationToken.deleteMany({
      where: { identifier: normalizedEmail },
    });

    // Store token
    await db.verificationToken.create({
      data: {
        identifier: normalizedEmail,
        token: resetToken,
        expires,
      },
    });

    // Build reset URL
    const baseUrl =
      process.env.NEXTAUTH_URL ||
      process.env.NEXT_PUBLIC_APP_URL ||
      "http://localhost:3000";
    const resetUrl = `${baseUrl}/reset-password?token=${resetToken}`;

    // Attempt to send email via Resend
    if (process.env.RESEND_API_KEY) {
      try {
        const { Resend } = await import("resend");
        const resend = new Resend(process.env.RESEND_API_KEY);

        await resend.emails.send({
          from:
            process.env.EMAIL_FROM || "HRFlow <noreply@hrflow.com>",
          to: normalizedEmail,
          subject: "Reset your HRFlow password",
          html: `
            <!DOCTYPE html>
            <html>
              <head>
                <meta charset="utf-8" />
                <meta name="viewport" content="width=device-width, initial-scale=1.0" />
              </head>
              <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
                <div style="text-align: center; margin-bottom: 30px;">
                  <div style="display: inline-block; background: #2563eb; color: white; font-weight: bold; font-size: 20px; padding: 10px 16px; border-radius: 10px;">HR</div>
                  <h1 style="margin: 10px 0 0; font-size: 24px; color: #111;">HRFlow</h1>
                </div>
                <h2 style="color: #111; font-size: 20px;">Password Reset Request</h2>
                <p>We received a request to reset your password. Click the button below to choose a new password:</p>
                <div style="text-align: center; margin: 30px 0;">
                  <a href="${resetUrl}" style="display: inline-block; background: #2563eb; color: white; text-decoration: none; padding: 12px 32px; border-radius: 6px; font-weight: 600; font-size: 14px;">Reset Password</a>
                </div>
                <p style="font-size: 14px; color: #666;">This link will expire in 1 hour. If you did not request a password reset, you can safely ignore this email.</p>
                <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;" />
                <p style="font-size: 12px; color: #999; text-align: center;">&copy; ${new Date().getFullYear()} HRFlow. All rights reserved.</p>
              </body>
            </html>
          `,
        });
      } catch (emailError) {
        console.error("[FORGOT_PASSWORD_EMAIL_ERROR]", emailError);
        // Log the reset link as fallback
        console.log(`[FORGOT_PASSWORD] Reset link for ${normalizedEmail}: ${resetUrl}`);
      }
    } else {
      // Resend not configured - log the link for development
      console.log(
        `[FORGOT_PASSWORD] Reset link for ${normalizedEmail}: ${resetUrl}`
      );
    }

    return successResponse;
  } catch (error) {
    console.error("[FORGOT_PASSWORD_ERROR]", error);
    return NextResponse.json(
      { error: "An internal error occurred. Please try again later." },
      { status: 500 }
    );
  }
}
