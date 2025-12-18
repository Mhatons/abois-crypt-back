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
exports.sendVerificationEmail = sendVerificationEmail;
const mailer_1 = require("./mailer");
// console.log('Sending email to:', to);
// console.log('From:', process.env.EMAIL_USER);
// console.log('Pass exists:', !!process.env.EMAIL_PASS);
function sendVerificationEmail(to, code) {
    return __awaiter(this, void 0, void 0, function* () {
        const subject = 'Your CryptoTrade Pro Verification Code';
        const html = `
    <div style="font-family:sans-serif;max-width:400px;margin:auto;background:#1e1b4b;padding:24px;border-radius:12px;color:#fff;">
      <h2 style="color:#a78bfa;">Verify your email</h2>
      <p>Your verification code is:</p>
      <div style="font-size:2rem;letter-spacing:0.5rem;background:#fff;color:#a78bfa;padding:12px 0;border-radius:8px;text-align:center;margin:16px 0;">
        <b>${code}</b>
      </div>
      <p>This code will expire in 10 minutes.</p>
    </div>
  `;
        yield (0, mailer_1.sendEmail)(to, subject, html);
    });
}
