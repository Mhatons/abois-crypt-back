"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.depositTemplate = depositTemplate;
function depositTemplate(name, amount, asset, status) {
    return {
        subject: `Deposit ${status} - CryptoTrade Pro`,
        html: `
      <div style="font-family:sans-serif;max-width:400px;margin:auto;background:#1e1b4b;padding:24px;border-radius:12px;color:#fff;">
        <h2 style="color:#a78bfa;">Deposit ${status}</h2>
        <p>Hi, ${name}</p>
        <p>Your deposit of <b>${amount} ${asset}</b> has been <b>${status.toLowerCase()}</b>.</p>
        <p>Thank you for using CryptoTrade Pro.</p>
      </div>
    `
    };
}
