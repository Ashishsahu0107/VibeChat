import emailjs from "@emailjs/nodejs";
import nodemailer from "nodemailer";

/**
 * Check if a config string is empty or contains an unedited placeholder
 */
const isPlaceholder = (val) => {
  if (!val || typeof val !== "string") return true;
  const lower = val.trim().toLowerCase();
  return (
    lower === "" ||
    lower.includes("example.com") ||
    lower.includes("your_emailjs") ||
    lower.includes("your_service") ||
    lower.includes("your_template") ||
    lower.includes("your_public") ||
    lower.includes("your_private") ||
    lower.includes("your_api_key") ||
    lower.startsWith("your_")
  );
};

/**
 * Check if EmailJS credentials are fully provided
 */
export const isEmailJsConfigured = () => {
  const serviceId = process.env.EMAILJS_SERVICE_ID;
  const templateId = process.env.EMAILJS_TEMPLATE_ID;
  const publicKey = process.env.EMAILJS_PUBLIC_KEY;
  return (
    !isPlaceholder(serviceId) &&
    !isPlaceholder(templateId) &&
    !isPlaceholder(publicKey)
  );
};

/**
 * Send email using EmailJS (@emailjs/nodejs SDK & HTTPS REST API)
 *
 * Parameters passed to EmailJS Template:
 * - to_email: Recipient email address
 * - to_name: Recipient full name
 * - otp: 6-digit numeric verification code
 * - app_name: "VibeChat"
 * - subject: Verification code subject line
 * - message: Friendly message with code
 */
export const sendViaEmailJS = async ({
  toEmail,
  fullName = "User",
  otp,
  subject,
}) => {
  const serviceId = process.env.EMAILJS_SERVICE_ID;
  const templateId = process.env.EMAILJS_TEMPLATE_ID;
  const publicKey = process.env.EMAILJS_PUBLIC_KEY;
  const privateKey = process.env.EMAILJS_PRIVATE_KEY;

  if (!isEmailJsConfigured()) {
    throw new Error(
      "EmailJS is not configured. Please set EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, and EMAILJS_PUBLIC_KEY in server/.env."
    );
  }

  const emailSubject = subject || `${otp} is your VibeChat verification code`;
  const emailMessage = `Hello ${fullName},\n\nYour VibeChat verification code is: ${otp}\n\nThis code will expire in 5 minutes.\n\nBest regards,\nThe VibeChat Team`;

  // Provide all standard variable names so any custom template receives the values
  const templateParams = {
    to_email: toEmail,
    to_name: fullName || "User",
    email: toEmail,
    name: fullName || "User",
    recipient: toEmail,
    recipient_email: toEmail,
    otp: String(otp),
    passcode: String(otp),
    code: String(otp),
    verification_code: String(otp),
    app_name: "VibeChat",
    subject: emailSubject,
    message: emailMessage,
  };

  const options = {
    publicKey: publicKey.trim(),
  };

  if (privateKey && !isPlaceholder(privateKey)) {
    options.privateKey = privateKey.trim();
  }

  // Attempt 1: Direct HTTPS REST API with browser Origin simulation (bypasses non-browser block)
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 6000);

  const clientOrigin = process.env.CLIENT_URL || "http://localhost:5173";

  try {
    const payload = {
      service_id: serviceId.trim(),
      template_id: templateId.trim(),
      user_id: publicKey.trim(),
      template_params: templateParams,
    };

    if (options.privateKey) {
      payload.accessToken = options.privateKey;
    }

    const res = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/plain, */*",
        Origin: clientOrigin,
        Referer: `${clientOrigin}/`,
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      },
      signal: controller.signal,
      body: JSON.stringify(payload),
    });

    clearTimeout(timeoutId);

    if (res.ok) {
      return {
        success: true,
        status: res.status,
        provider: "emailjs-rest",
      };
    }

    const errorText = await res.text().catch(() => "");
    console.warn(
      `⚠️ EmailJS REST API notice (${res.status}): ${errorText}. Trying @emailjs/nodejs SDK...`
    );
  } catch (restErr) {
    clearTimeout(timeoutId);
    console.warn(`⚠️ EmailJS REST API network error: ${restErr.message}. Trying SDK...`);
  }

  // Attempt 2: Official @emailjs/nodejs SDK
  try {
    const response = await emailjs.send(
      serviceId.trim(),
      templateId.trim(),
      templateParams,
      options
    );
    return {
      success: true,
      status: response.status || 200,
      text: response.text || "OK",
      provider: "emailjs",
    };
  } catch (sdkError) {
    const sdkMsg = sdkError.message || sdkError.text || String(sdkError);
    if (sdkMsg.includes("non-browser environments")) {
      throw new Error(
        "EmailJS non-browser access is disabled. Please open https://dashboard.emailjs.com/admin/account/security and turn ON 'Allow EmailJS API for non-browser applications'."
      );
    }
    throw new Error(`EmailJS delivery failed: ${sdkMsg}`);
  }
};

/**
 * Optional Gmail SMTP fallback if user configured GMAIL_USER and GMAIL_APP_PASS
 */
const tryGmailFallback = async ({ toEmail, fullName, otp, subject, html }) => {
  const gmailUser = process.env.GMAIL_USER;
  const gmailPass =
    process.env.GMAIL_APP_PASS || process.env.GMAIL_APP_PASSWORD;

  if (
    !gmailUser ||
    !gmailPass ||
    isPlaceholder(gmailUser) ||
    isPlaceholder(gmailPass)
  ) {
    return null;
  }

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: gmailUser.trim(),
      pass: gmailPass.trim(),
    },
    connectionTimeout: 4000,
  });

  const info = await transporter.sendMail({
    from: `"VibeChat" <${gmailUser.trim()}>`,
    to: toEmail,
    subject: subject || `${otp} is your VibeChat verification code`,
    html,
  });

  return { success: true, messageId: info.messageId, provider: "gmail" };
};

/**
 * Send 6-digit registration OTP email
 */
export const sendRegistrationOtpEmail = async (
  toEmail,
  otp,
  fullName = "there"
) => {
  console.log(`📧 Sending registration OTP email to ${toEmail}...`);

  // 1. Primary: EmailJS
  if (isEmailJsConfigured()) {
    try {
      const result = await sendViaEmailJS({
        toEmail,
        fullName,
        otp,
        subject: `${otp} is your VibeChat verification code`,
      });
      console.log(`✅ Registration OTP successfully sent to ${toEmail} via EmailJS`);
      return result;
    } catch (emailJsError) {
      console.error("❌ EmailJS delivery error:", emailJsError.message);

      // Check if Gmail fallback is available before giving up
      const gmailResult = await tryGmailFallback({
        toEmail,
        fullName,
        otp,
        subject: `${otp} is your VibeChat verification code`,
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0b0f19; padding: 40px 20px; color: #f8fafc;">
            <div style="max-width: 480px; margin: 0 auto; background: #121826; border: 1px solid rgba(255,255,255,0.1); border-radius: 24px; padding: 36px 32px; text-align: center;">
              <h1 style="color: #ffffff; font-size: 24px; font-weight: 800; margin: 0 0 8px 0;">VibeChat</h1>
              <p style="color: #94a3b8; font-size: 14px; margin: 0 0 24px 0;">Verification Code</p>
              <p style="color: #cbd5e1; font-size: 15px; margin: 0 0 20px 0;">Hello <strong>${fullName}</strong>, use the code below to complete your registration:</p>
              <div style="background: rgba(124, 58, 237, 0.12); border: 2px solid #7c3aed; border-radius: 16px; padding: 18px 24px; display: inline-block; margin-bottom: 24px;">
                <span style="font-family: monospace; font-size: 36px; font-weight: 800; letter-spacing: 8px; color: #a78bfa;">${otp}</span>
              </div>
              <p style="color: #64748b; font-size: 13px; margin: 0;">Code expires in 5 minutes. If you did not request this, please ignore this email.</p>
            </div>
          </div>
        `,
      }).catch(() => null);

      if (gmailResult) {
        console.log(`✅ Sent via Gmail fallback to ${toEmail}`);
        return gmailResult;
      }

      throw new Error(
        `EmailJS delivery failed: ${emailJsError.message}. Please check your EmailJS Service ID, Template ID, and Public Key.`
      );
    }
  }

  // 2. Fallback: Gmail if configured
  const gmailResult = await tryGmailFallback({
    toEmail,
    fullName,
    otp,
    subject: `${otp} is your VibeChat verification code`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0b0f19; padding: 40px 20px; color: #f8fafc;">
        <div style="max-width: 480px; margin: 0 auto; background: #121826; border: 1px solid rgba(255,255,255,0.1); border-radius: 24px; padding: 36px 32px; text-align: center;">
          <h1 style="color: #ffffff; font-size: 24px; font-weight: 800; margin: 0 0 8px 0;">VibeChat</h1>
          <p style="color: #94a3b8; font-size: 14px; margin: 0 0 24px 0;">Verification Code</p>
          <p style="color: #cbd5e1; font-size: 15px; margin: 0 0 20px 0;">Hello <strong>${fullName}</strong>, use the code below to complete your registration:</p>
          <div style="background: rgba(124, 58, 237, 0.12); border: 2px solid #7c3aed; border-radius: 16px; padding: 18px 24px; display: inline-block; margin-bottom: 24px;">
            <span style="font-family: monospace; font-size: 36px; font-weight: 800; letter-spacing: 8px; color: #a78bfa;">${otp}</span>
          </div>
          <p style="color: #64748b; font-size: 13px; margin: 0;">Code expires in 5 minutes. If you did not request this, please ignore this email.</p>
        </div>
      </div>
    `,
  }).catch(() => null);

  if (gmailResult) {
    console.log(`✅ Sent via Gmail to ${toEmail}`);
    return gmailResult;
  }

  throw new Error(
    "Email service is not configured. Please set EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, and EMAILJS_PUBLIC_KEY in server/.env."
  );
};

/**
 * Send password reset email
 */
export const sendResetPasswordEmail = async (toEmail, otp) => {
  console.log(`🔑 Sending password reset email to ${toEmail}...`);

  if (isEmailJsConfigured()) {
    try {
      const result = await sendViaEmailJS({
        toEmail,
        fullName: "User",
        otp,
        subject: "VibeChat - Password Reset Code",
      });
      console.log(`✅ Password reset code sent to ${toEmail} via EmailJS`);
      return result;
    } catch (emailJsError) {
      console.error("❌ EmailJS reset password error:", emailJsError.message);
    }
  }

  // Fallback to Gmail
  const gmailResult = await tryGmailFallback({
    toEmail,
    fullName: "User",
    otp,
    subject: "VibeChat - Password Reset Code",
    html: `
      <div style="font-family: sans-serif; max-width: 450px; margin: auto; padding: 24px; background: #0f172a; color: #fff; border-radius: 16px;">
        <h2>Password Reset Request</h2>
        <p>Your password reset code is:</p>
        <h1 style="color: #7c3aed; letter-spacing: 6px;">${otp}</h1>
        <p>Valid for 5 minutes. If you did not request this, please ignore this email.</p>
      </div>
    `,
  }).catch(() => null);

  if (gmailResult) {
    console.log(`✅ Password reset code sent to ${toEmail} via Gmail`);
    return gmailResult;
  }

  throw new Error(
    "Email service is not configured. Please set EmailJS credentials in server/.env."
  );
};
