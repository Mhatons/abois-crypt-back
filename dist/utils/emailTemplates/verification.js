"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.verificationTemplate = verificationTemplate;
function verificationTemplate(code) {
    return {
        subject: 'Your CryptoTrade Pro Verification Code',
        html: `
      <div style="font-family:sans-serif;max-width:400px;margin:auto;background:#1e1b4b;padding:24px;border-radius:12px;color:#fff;">
        <h2 style="color:#a78bfa;">Verify your email</h2>
        <p>Your verification code is:</p>
        <div style="font-size:2rem;letter-spacing:0.5rem;background:#fff;color:#a78bfa;padding:12px 0;border-radius:8px;text-align:center;margin:16px 0;">
          <b>${code}</b>
        </div>
        <p>This code will expire in 10 minutes.</p>
      </div>
    `
    };
}
