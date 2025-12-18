import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

dotenv.config(); // make sure env vars are loaded here too

export const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

export const sendEmail = async (
  to: string,
  subject: string,
  html: string
): Promise<void> => {
  try {
    const info = await transporter.sendMail({
      from: `"Crypto Platform" <${process.env.EMAIL_USER}>`,
      to,
      subject,
      html,
    });

    console.log('✅ Email sent:', info.response);
  } catch (error) {
    console.error('❌ Failed to send email:', error);
    throw error;
  }
};
