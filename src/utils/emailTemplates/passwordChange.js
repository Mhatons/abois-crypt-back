"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendPasswordChangeAlert = sendPasswordChangeAlert;
const mailer_1 = require("../mailer");
function sendPasswordChangeAlert(to, firstName, timestamp, deviceInfo) {
    return __awaiter(this, void 0, void 0, function* () {
        const subject = 'Password Changed - CryptoTrade Pro Security Alert';
        const html = `
    <div style="font-family:sans-serif;max-width:500px;margin:auto;background:#1e1b4b;padding:24px;border-radius:12px;color:#fff;">
      <div style="text-align:center;margin-bottom:24px;">
        <h2 style="color:#a78bfa;margin:0;">🔐 Password Changed</h2>
      </div>
      
      <div style="background:#312e81;padding:20px;border-radius:8px;margin-bottom:20px;">
        <p style="margin:0 0 16px 0;color:#e0e7ff;">Hi ${firstName},</p>
        <p style="margin:0 0 16px 0;color:#e0e7ff;">We detected that your password was recently changed on your CryptoTrade Pro account.</p>
        
        <div style="background:#1e1b4b;padding:16px;border-radius:6px;margin:16px 0;">
          <p style="margin:0;color:#a78bfa;font-weight:bold;">Change Details:</p>
          <p style="margin:8px 0 0 0;color:#e0e7ff;">📅 Date: ${timestamp}</p>
          ${deviceInfo ? `<p style="margin:8px 0 0 0;color:#e0e7ff;">💻 Device: ${deviceInfo}</p>` : ''}
        </div>
      </div>
      
      <div style="background:#dc2626;padding:16px;border-radius:8px;margin-bottom:20px;">
        <p style="margin:0;color:#fecaca;font-weight:bold;">⚠️ Security Notice:</p>
        <p style="margin:8px 0 0 0;color:#fecaca;">If you didn't make this change, please contact our support team immediately and consider enabling two-factor authentication for additional security.</p>
      </div>
      
      <div style="text-align:center;margin-top:24px;">
        <p style="margin:0;color:#a78bfa;font-size:14px;">Thank you for using CryptoTrade Pro</p>
      </div>
    </div>
  `;
        yield (0, mailer_1.sendEmail)(to, subject, html);
    });
}
