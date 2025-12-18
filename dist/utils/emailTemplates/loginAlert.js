"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.loginAlertTemplate = loginAlertTemplate;
function loginAlertTemplate(name, location, time) {
    return {
        subject: 'New Login Alert - CryptoTrade Pro',
        html: `
      <div style="font-family:sans-serif;max-width:400px;margin:auto;background:#1e1b4b;padding:24px;border-radius:12px;color:#fff;">
        <h2 style="color:#a78bfa;">New Login Detected</h2>
        <p>Hi, ${name}</p>
        <p>A new login to your account was detected.</p>
        <p><b>Location:</b> ${location}<br/><b>Time:</b> ${time}</p>
        <p>If this was not you, please reset your password immediately.</p>
      </div>
    `
    };
}
