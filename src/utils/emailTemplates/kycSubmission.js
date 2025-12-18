"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getKYCSubmissionEmail = void 0;
const getKYCSubmissionEmail = (userName, kycId) => {
    return `
    <div style="font-family:sans-serif;max-width:500px;margin:auto;background:linear-gradient(135deg,#1e1b4b,#312e81);padding:32px;border-radius:16px;color:#fff;">
      <div style="text-align:center;margin-bottom:24px;">
        <h1 style="color:#a78bfa;margin:0;font-size:24px;">KYC Application Submitted</h1>
      </div>
      
      <div style="background:rgba(255,255,255,0.1);padding:24px;border-radius:12px;margin:24px 0;">
        <h2 style="color:#c4b5fd;margin-top:0;">Hello ${userName},</h2>
        <p style="line-height:1.6;margin-bottom:16px;">
          Thank you for submitting your KYC (Know Your Customer) application. We have received your verification documents and our team is now reviewing them.
        </p>
        
        <div style="background:rgba(139,92,246,0.2);border-left:4px solid #8b5cf6;padding:16px;margin:16px 0;border-radius:8px;">
          <h3 style="color:#a78bfa;margin:0 0 8px 0;">Application Details</h3>
          <p style="margin:0;color:#e0e7ff;">
            <strong>Application ID:</strong> ${kycId}<br>
            <strong>Status:</strong> Under Review<br>
            <strong>Submitted:</strong> ${new Date().toLocaleDateString()}
          </p>
        </div>
        
        <p style="line-height:1.6;">
          Our verification process typically takes 1-2 business days. You will receive an email notification once your application has been reviewed.
        </p>
      </div>
      
      <div style="background:rgba(34,197,94,0.2);border:1px solid #22c55e;padding:16px;border-radius:8px;margin:24px 0;">
        <h3 style="color:#4ade80;margin:0 0 8px 0;">What's Next?</h3>
        <ul style="color:#dcfce7;margin:0;padding-left:20px;">
          <li>Our team will review your submitted documents</li>
          <li>We may contact you if additional information is needed</li>
          <li>You'll receive an approval or rejection notification</li>
          <li>Once approved, you'll have full access to all platform features</li>
        </ul>
      </div>
      
      <div style="text-align:center;margin-top:32px;padding-top:24px;border-top:1px solid rgba(255,255,255,0.1);">
        <p style="color:#a1a1aa;font-size:14px;margin:0;">
          If you have any questions, please contact our support team.
        </p>
      </div>
    </div>
  `;
};
exports.getKYCSubmissionEmail = getKYCSubmissionEmail;
