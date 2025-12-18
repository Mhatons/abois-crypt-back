"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.welcomeTemplate = welcomeTemplate;
function welcomeTemplate(name) {
    return {
        subject: 'Welcome to CryptoTrade Pro!',
        html: `
      <div style="font-family:sans-serif;max-width:400px;margin:auto;background:#1e1b4b;padding:24px;border-radius:12px;color:#fff;">
        <h2 style="color:#a78bfa;">Welcome, ${name}!</h2>
        <p>Thank you for joining <b>CryptoTrade Pro</b>. We're excited to have you on board.</p>
        <p>Start exploring the platform and connect your wallets to begin trading.</p>
      </div>
    `
    };
}
