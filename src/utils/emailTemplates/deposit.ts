import { sendEmail } from '../mailer';

export async function sendDepositStatusEmail(to: string, name: string, amount: number, asset: string, status: string) {
  const isApproved = status.toLowerCase() === 'approved';
  const bgColor = isApproved ? '#065f46' : '#dc2626';
  const titleColor = isApproved ? '#10b981' : '#fecaca';
  
  const subject = `Deposit ${status} - CryptoTrade Pro`;
  const html = `
    <div style="font-family:sans-serif;max-width:500px;margin:auto;background:#1e1b4b;padding:24px;border-radius:12px;color:#fff;">
      <div style="text-align:center;margin-bottom:24px;">
        <h2 style="color:#a78bfa;margin:0;">💳 Deposit ${status}</h2>
      </div>
      
      <div style="background:#312e81;padding:20px;border-radius:8px;margin-bottom:20px;">
        <p style="margin:0 0 16px 0;color:#e0e7ff;">Hi ${name},</p>
        <p style="margin:0 0 16px 0;color:#e0e7ff;">
          Your deposit request has been reviewed and ${status.toLowerCase()} by our team.
        </p>
        
        <div style="background:#1e1b4b;padding:16px;border-radius:6px;margin:16px 0;">
          <p style="margin:0;color:#a78bfa;font-weight:bold;">Deposit Details:</p>
          <p style="margin:8px 0 0 0;color:#e0e7ff;">💰 Amount: ${amount} ${asset}</p>
          <p style="margin:8px 0 0 0;color:#e0e7ff;">📅 Status: <b>${status}</b></p>
          <p style="margin:8px 0 0 0;color:#e0e7ff;">📅 Date: ${new Date().toLocaleDateString()}</p>
        </div>
      </div>
      
      <div style="background:${bgColor};padding:16px;border-radius:8px;margin-bottom:20px;">
        <p style="margin:0;color:${titleColor};font-weight:bold;">
          ${isApproved ? '✅ Deposit Approved' : '❌ Deposit Rejected'}
        </p>
        <p style="margin:8px 0 0 0;color:${titleColor};">
          ${isApproved 
            ? 'Your funds have been successfully added to your account. Thank you for using CryptoTrade Pro!' 
            : 'We were unable to process your deposit request. Please contact support if you have any questions.'}
        </p>
      </div>
      
      <div style="text-align:center;margin-top:24px;">
        <p style="margin:0;color:#a78bfa;font-size:14px;">Thank you for using CryptoTrade Pro</p>
      </div>
    </div>
  `;
  
  await sendEmail(to, subject, html);
}

