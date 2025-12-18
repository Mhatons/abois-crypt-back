"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getKYCRejectionEmail = void 0;
const getKYCRejectionEmail = (firstName, lastName, rejectionReason) => {
    return `
    <div style="font-family:sans-serif;max-width:500px;margin:auto;background:linear-gradient(135deg,#7f1d1d,#991b1b);padding:32px;border-radius:16px;color:#fff;">
      <div style="text-align:center;margin-bottom:24px;">
        <h1 style="color:#f87171;margin:0;font-size:24px;">⚠️ KYC Application Update</h1>
      </div>
      
      <div style="background:rgba(255,255,255,0.1);padding:24px;border-radius:12px;margin:24px 0;">
        <h2 style="color:#fca5a5;margin-top:0;">Hello ${firstName} ${lastName},</h2>
        <p style="line-height:1.6;margin-bottom:16px;">
          We have reviewed your KYC (Know Your Customer) application and unfortunately, it could not be approved at this time.
        </p>
        
        <div style="background:rgba(239,68,68,0.2);border-left:4px solid #ef4444;padding:16px;margin:16px 0;border-radius:8px;">
          <h3 style="color:#f87171;margin:0 0 8px 0;">Application Details</h3>
          <p style="margin:0;color:#fecaca;">
            <strong>Status:</strong> ❌ Rejected<br>
            <strong>Reviewed:</strong> ${new Date().toLocaleDateString()}
          </p>
        </div>
        
        <div style="background:rgba(220,38,38,0.2);border:1px solid #dc2626;padding:16px;border-radius:8px;margin:24px 0;">
          <h3 style="color:#f87171;margin:0 0 8px 0;">Rejection Reason</h3>
          <p style="color:#fecaca;margin:0;line-height:1.6;">
            ${rejectionReason}
          </p>
        </div>
        
        <p style="line-height:1.6;">
          Please address the issues mentioned above and submit a new application. We're here to help you complete the verification process successfully.
        </p>
      </div>
      
      <div style="background:rgba(34,197,94,0.2);border:1px solid #22c55e;padding:16px;border-radius:8px;margin:24px 0;">
        <h3 style="color:#4ade80;margin:0 0 8px 0;">Next Steps</h3>
        <ul style="color:#dcfce7;margin:0;padding-left:20px;">
          <li>Review the rejection reason carefully</li>
          <li>Gather the correct documents</li>
          <li>Ensure all information is accurate and up-to-date</li>
          <li>Submit a new application when ready</li>
          <li>Contact support if you need assistance</li>
        </ul>
      </div>
      
      <div style="text-align:center;margin-top:32px;padding-top:24px;border-top:1px solid rgba(255,255,255,0.1);">
        <p style="color:#a1a1aa;font-size:14px;margin:0;">
          We're committed to helping you complete the verification process successfully.
        </p>
      </div>
    </div>
  `;
};
exports.getKYCRejectionEmail = getKYCRejectionEmail;
