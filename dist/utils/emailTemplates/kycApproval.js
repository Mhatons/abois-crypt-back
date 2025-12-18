"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getKYCApprovalEmail = void 0;
const getKYCApprovalEmail = (firstName, lastName) => {
    return `
    <div style="font-family:sans-serif;max-width:500px;margin:auto;background:linear-gradient(135deg,#064e3b,#065f46);padding:32px;border-radius:16px;color:#fff;">
      <div style="text-align:center;margin-bottom:24px;">
        <h1 style="color:#10b981;margin:0;font-size:24px;">🎉 KYC Application Approved!</h1>
      </div>
      
      <div style="background:rgba(255,255,255,0.1);padding:24px;border-radius:12px;margin:24px 0;">
        <h2 style="color:#6ee7b7;margin-top:0;">Congratulations ${firstName} ${lastName}!</h2>
        <p style="line-height:1.6;margin-bottom:16px;">
          Your KYC (Know Your Customer) application has been successfully approved! You now have full access to all platform features.
        </p>
        
        <div style="background:rgba(16,185,129,0.2);border-left:4px solid #10b981;padding:16px;margin:16px 0;border-radius:8px;">
          <h3 style="color:#34d399;margin:0 0 8px 0;">Application Details</h3>
          <p style="margin:0;color:#d1fae5;">
            <strong>Status:</strong> ✅ Approved<br>
            <strong>Approved:</strong> ${new Date().toLocaleDateString()}
          </p>
        </div>
        
        <p style="line-height:1.6;">
          Your account is now fully verified and you can enjoy all the benefits of our platform, including higher transaction limits and additional features.
        </p>
      </div>
      
      <div style="background:rgba(34,197,94,0.2);border:1px solid #22c55e;padding:16px;border-radius:8px;margin:24px 0;">
        <h3 style="color:#4ade80;margin:0 0 8px 0;">What You Can Do Now</h3>
        <ul style="color:#dcfce7;margin:0;padding-left:20px;">
          <li>Access all trading features</li>
          <li>Make deposits and withdrawals</li>
          <li>Use advanced trading tools</li>
          <li>Participate in all platform activities</li>
        </ul>
      </div>
      
      <div style="text-align:center;margin-top:32px;padding-top:24px;border-top:1px solid rgba(255,255,255,0.1);">
        <p style="color:#a1a1aa;font-size:14px;margin:0;">
          Welcome to the fully verified community! 🚀
        </p>
      </div>
    </div>
  `;
};
exports.getKYCApprovalEmail = getKYCApprovalEmail;
