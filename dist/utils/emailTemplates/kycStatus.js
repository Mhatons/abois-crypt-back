"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.kycStatusTemplate = kycStatusTemplate;
function kycStatusTemplate(name, status) {
    return {
        subject: `KYC ${status} - CryptoTrade Pro`,
        html: `
      <div style="font-family:sans-serif;max-width:400px;margin:auto;background:#1e1b4b;padding:24px;border-radius:12px;color:#fff;">
        <h2 style="color:#a78bfa;">KYC ${status}</h2>
        <p>Hi, ${name}</p>
        <p>Your KYC verification was <b>${status.toLowerCase()}</b>.</p>
        <p>${status === 'Success' ? 'You now have full access to all features.' : 'Please review your submission and try again.'}</p>
      </div>
    `
    };
}
