"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.passwordResetTemplate = passwordResetTemplate;
function passwordResetTemplate(name, resetLink) {
    return {
        subject: "Reset Your CryptoTrade Pro Password",
        html: `
        <div style="font-family:sans-serif;max-width:400px;margin:auto;background:#1e1b4b;padding:24px;border-radius:12px;color:#fff;">
          <h2 style="color:#a78bfa;">Hi, ${name}</h2>
          <p>Click the link below to reset your password:</p>
          <a href="${resetLink}" style="color:#a78bfa;">Reset Password</a>
          <p>If you did not request this, please ignore this email.</p>
        </div>
      `
    };
}
//   Import the template you need, e.g.:
//   import { welcomeTemplate } from './utils/emailTemplates/welcome';
//   Generate the email:
//   const { subject, html } = welcomeTemplate(user.firstName);
//   Send 
//   await sendEmail(user.email, subject, html);
