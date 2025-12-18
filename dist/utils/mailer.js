"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendEmail = exports.transporter = void 0;
const nodemailer_1 = __importDefault(require("nodemailer"));
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config(); // make sure env vars are loaded here too
exports.transporter = nodemailer_1.default.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
    },
});
const sendEmail = async (to, subject, html) => {
    try {
        const info = await exports.transporter.sendMail({
            from: `"Crypto Platform" <${process.env.EMAIL_USER}>`,
            to,
            subject,
            html,
        });
        console.log('✅ Email sent:', info.response);
    }
    catch (error) {
        console.error('❌ Failed to send email:', error);
        throw error;
    }
};
exports.sendEmail = sendEmail;
