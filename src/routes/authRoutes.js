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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const User_1 = __importDefault(require("../models/User"));
const email_1 = require("../utils/email");
const passwordChange_1 = require("../utils/emailTemplates/passwordChange");
const passport_1 = __importDefault(require("../utils/passport"));
const upload_1 = __importDefault(require("../utils/upload"));
const router = express_1.default.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret';
// Helper to generate 6-digit code
function generateCode() {
    return Math.floor(100000 + Math.random() * 900000).toString();
}
// Google OAuth start
router.get('/google', passport_1.default.authenticate('google', { scope: ['profile', 'email'] }));
// Google OAuth callback
router.get('/google/callback', passport_1.default.authenticate('google', { failureRedirect: '/auth/signin' }), (req, res) => {
    const token = jsonwebtoken_1.default.sign({ userId: req.user._id }, process.env.JWT_SECRET || 'dev_secret', { expiresIn: '1d' });
    res.redirect(`http://localhost:3000/auth/google-success?token=${token}`);
});
router.post('/register', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { firstName, lastName, email, password } = req.body;
    if (!firstName || !lastName || !email || !password) {
        return res.status(400).json({ error: "All fields are required" });
    }
    try {
        const hash = yield bcryptjs_1.default.hash(password, 10);
        const user = yield User_1.default.create({ firstName, lastName, email, password: hash });
        return res.status(201).json({ id: user._id, email: user.email });
    }
    catch (err) {
        return res.status(400).json({ error: 'User already exists' });
    }
}));
router.post('/login', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { email, password } = req.body;
    const user = yield User_1.default.findOne({ email });
    if (!user) {
        return res.status(401).json({ error: 'Invalid credentials' });
    }
    if (!user.password) {
        return res.status(401).json({ error: 'Invalid credentials' });
    }
    const valid = yield bcryptjs_1.default.compare(password, user.password);
    if (!valid) {
        return res.status(401).json({ error: 'Invalid credentials' });
    }
    const token = jsonwebtoken_1.default.sign({ userId: user._id }, JWT_SECRET, {
        expiresIn: '1d',
    });
    return res.json({ token, userId: user._id, email: user.email });
}));
// Send verification code (after registration or for resending)
router.post('/send-verification', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { email } = req.body;
    if (!email)
        return res.status(400).json({ error: 'Email is required' });
    const user = yield User_1.default.findOne({ email });
    if (!user)
        return res.status(404).json({ error: 'User not found' });
    if (user.isVerified)
        return res.status(400).json({ error: 'User already verified' });
    // Rate limit: only allow sending a new code every 60 seconds
    const now = new Date();
    if (user.lastVerificationSentAt && now.getTime() - user.lastVerificationSentAt.getTime() < 60 * 1000) {
        const wait = 60 - Math.floor((now.getTime() - user.lastVerificationSentAt.getTime()) / 1000);
        return res.status(429).json({ error: `Please wait ${wait} seconds before requesting another code.` });
    }
    const code = generateCode();
    const expires = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
    user.verificationCode = code;
    user.verificationExpires = expires;
    user.lastVerificationSentAt = now;
    yield user.save();
    try {
        yield (0, email_1.sendVerificationEmail)(email, code);
        return res.json({ message: 'Verification code sent' });
    }
    catch (err) {
        console.error('Failed to send email:', err);
        return res.status(500).json({ error: 'Failed to send email' });
    }
}));
// Verify email with code
router.post('/verify-email', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { email, code } = req.body;
    if (!email || !code)
        return res.status(400).json({ error: 'Email and code are required' });
    const user = yield User_1.default.findOne({ email });
    if (!user)
        return res.status(404).json({ error: 'User not found' });
    if (user.isVerified)
        return res.status(400).json({ error: 'User already verified' });
    if (!user.verificationCode || !user.verificationExpires) {
        return res.status(400).json({ error: 'No verification code found. Please request a new one.' });
    }
    if (user.verificationExpires < new Date()) {
        return res.status(400).json({ error: 'Verification code expired. Please request a new one.' });
    }
    if (user.verificationCode !== code) {
        return res.status(400).json({ error: 'Invalid verification code' });
    }
    user.isVerified = true;
    user.verificationCode = null;
    user.verificationExpires = null;
    yield user.save();
    return res.json({ message: 'Email verified successfully' });
}));
// JWT auth middleware
const auth = (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader)
        return res.status(401).json({ error: 'No token provided' });
    const token = authHeader.split(' ')[1];
    try {
        const decoded = jsonwebtoken_1.default.verify(token, JWT_SECRET);
        req.userId = decoded.userId;
        next();
    }
    catch (_a) {
        return res.status(401).json({ error: 'Invalid token' });
    }
};
// Get current user's profile
router.get('/profile', auth, (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const userId = req.userId;
    const user = yield User_1.default.findById(userId);
    if (!user)
        return res.status(404).json({ error: 'User not found' });
    // Update last login
    user.lastLogin = new Date();
    yield user.save();
    res.json({
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phone: user.phone || '',
        address: user.address || '',
        userId: user._id,
        isVerified: user.isVerified,
        profilePicture: user.profilePicture || '',
        lastLogin: user.lastLogin ? user.lastLogin.toLocaleString() : '',
        kycStatus: user.kycStatus || 'not_started',
        recentActivity: user.recentActivity || [],
    });
}));
// Update current user's profile
router.put('/profile', auth, (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const userId = req.userId;
    const { firstName, lastName, phone, address } = req.body;
    const user = yield User_1.default.findById(userId);
    if (!user)
        return res.status(404).json({ error: 'User not found' });
    user.firstName = firstName || user.firstName;
    user.lastName = lastName || user.lastName;
    user.phone = phone || user.phone;
    user.address = address || user.address;
    // Add to recent activity
    const activity = {
        type: 'Profile Update',
        description: 'Profile information updated',
        date: new Date().toLocaleString()
    };
    if (!user.recentActivity)
        user.recentActivity = [];
    user.recentActivity.unshift(activity);
    // Keep only last 10 activities
    user.recentActivity = user.recentActivity.slice(0, 10);
    yield user.save();
    res.json({ message: 'Profile updated successfully' });
}));
// Change password
router.post('/change-password', auth, (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    // console.log('Change password request received:', { body: req.body, userId: (req as any).userId });
    const userId = req.userId;
    const { oldPassword, newPassword } = req.body;
    // console.log('Extracted data:', { oldPassword: !!oldPassword, newPassword: !!newPassword });
    if (!oldPassword || !newPassword) {
        // console.log('Missing password fields');
        return res.status(400).json({ error: 'Old password and new password are required' });
    }
    if (newPassword.length < 6) {
        // console.log('Password too short');
        return res.status(400).json({ error: 'New password must be at least 6 characters long' });
    }
    const user = yield User_1.default.findById(userId);
    if (!user) {
        // console.log('User not found:', userId);
        return res.status(404).json({ error: 'User not found' });
    }
    // console.log('User found:', { hasPassword: !!user.password, email: user.email });
    if (!user.password) {
        // console.log('User has no password (OAuth user)');
        return res.status(400).json({ error: 'Cannot change password for OAuth users' });
    }
    // Verify old password
    const validOldPassword = yield bcryptjs_1.default.compare(oldPassword, user.password);
    // console.log('Password validation result:', validOldPassword);
    if (!validOldPassword) {
        // console.log('Invalid old password');
        // console.log('Sending error response: Current password is incorrect');
        return res.status(400).json({ error: 'Current password is incorrect' });
    }
    // Hash new password
    const hashedNewPassword = yield bcryptjs_1.default.hash(newPassword, 10);
    user.password = hashedNewPassword;
    // Add to recent activity
    const activity = {
        type: 'Password Change',
        description: 'Password was changed',
        date: new Date().toLocaleString()
    };
    if (!user.recentActivity)
        user.recentActivity = [];
    user.recentActivity.unshift(activity);
    user.recentActivity = user.recentActivity.slice(0, 10);
    yield user.save();
    // console.log('Password changed successfully for user:', user.email);
    // Send email alert
    try {
        const deviceInfo = req.headers['user-agent'] || 'Unknown device';
        yield (0, passwordChange_1.sendPasswordChangeAlert)(user.email, user.firstName, new Date().toLocaleString(), deviceInfo);
        // console.log('Password change alert email sent');
    }
    catch (error) {
        console.error('Failed to send password change alert:', error);
        // Don't fail the request if email fails
    }
    // console.log('Sending success response: Password changed successfully');
    res.json({ message: 'Password changed successfully' });
}));
// Update profile picture with file upload
router.post('/profile-picture', auth, upload_1.default.single('profilePicture'), (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const userId = req.userId;
    if (!req.file) {
        return res.status(400).json({ error: 'Profile picture file is required' });
    }
    const user = yield User_1.default.findById(userId);
    if (!user)
        return res.status(404).json({ error: 'User not found' });
    // Generate the URL for the uploaded file
    const baseUrl = process.env.BASE_URL || 'http://localhost:5000';
    const profilePictureUrl = `${baseUrl}/uploads/${req.file.filename}`;
    user.profilePicture = profilePictureUrl;
    // Add to recent activity
    const activity = {
        type: 'Profile Picture',
        description: 'Profile picture updated',
        date: new Date().toLocaleString()
    };
    if (!user.recentActivity)
        user.recentActivity = [];
    user.recentActivity.unshift(activity);
    user.recentActivity = user.recentActivity.slice(0, 10);
    yield user.save();
    res.json({
        message: 'Profile picture updated successfully',
        profilePicture: user.profilePicture
    });
}));
// Update profile picture with URL (alternative method)
router.post('/profile-picture-url', auth, (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const userId = req.userId;
    const { profilePictureUrl } = req.body;
    if (!profilePictureUrl) {
        return res.status(400).json({ error: 'Profile picture URL is required' });
    }
    const user = yield User_1.default.findById(userId);
    if (!user)
        return res.status(404).json({ error: 'User not found' });
    user.profilePicture = profilePictureUrl;
    // Add to recent activity
    const activity = {
        type: 'Profile Picture',
        description: 'Profile picture updated',
        date: new Date().toLocaleString()
    };
    if (!user.recentActivity)
        user.recentActivity = [];
    user.recentActivity.unshift(activity);
    user.recentActivity = user.recentActivity.slice(0, 10);
    yield user.save();
    res.json({
        message: 'Profile picture updated successfully',
        profilePicture: user.profilePicture
    });
}));
exports.default = router;
