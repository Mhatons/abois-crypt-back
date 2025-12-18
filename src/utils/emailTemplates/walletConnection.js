"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.walletConnectionTemplate = walletConnectionTemplate;
function walletConnectionTemplate(name, walletName, status) {
    return {
        subject: `Wallet Connection ${status} - CryptoTrade Pro`,
        html: `
      <div style="font-family:sans-serif;max-width:400px;margin:auto;background:#1e1b4b;padding:24px;border-radius:12px;color:#fff;">
        <h2 style="color:#a78bfa;">Wallet Connection ${status}</h2>
        <p>Hi, ${name}</p>
        <p>Your attempt to connect wallet <b>${walletName}</b> was <b>${status.toLowerCase()}</b>.</p>
        <p>${status === 'Success' ? 'You can now manage your assets with this wallet.' : 'Please try again or contact support if the issue persists.'}</p>
      </div>
    `
    };
}
