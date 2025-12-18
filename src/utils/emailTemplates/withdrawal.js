"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.withdrawalTemplate = withdrawalTemplate;
function withdrawalTemplate(name, amount, asset, status) {
    return {
        subject: `Withdrawal ${status} - CryptoTrade Pro`,
        html: `
      <div style="font-family:sans-serif;max-width:400px;margin:auto;background:#1e1b4b;padding:24px;border-radius:12px;color:#fff;">
        <h2 style="color:#a78bfa;">Withdrawal ${status}</h2>
        <p>Hi, ${name}</p>
        <p>Your withdrawal of <b>${amount} ${asset}</b> has been <b>${status.toLowerCase()}</b>.</p>
        <p>If you did not initiate this, please contact support immediately.</p>
      </div>
    `
    };
}
