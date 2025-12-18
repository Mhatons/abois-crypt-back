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
exports.getKYCStats = exports.deleteKYC = exports.rejectKYC = exports.approveKYC = exports.getAllKYC = exports.getKYCById = exports.getKYCStatus = exports.submitKYC = exports.uploadKYC = void 0;
const KYC_1 = __importDefault(require("../models/KYC"));
const User_1 = __importDefault(require("../models/User"));
const multer_1 = __importDefault(require("multer"));
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const mailer_1 = require("../utils/mailer");
const kycSubmission_1 = require("../utils/emailTemplates/kycSubmission");
const kycApproval_1 = require("../utils/emailTemplates/kycApproval");
const kycRejection_1 = require("../utils/emailTemplates/kycRejection");
const aiVerification_1 = require("../services/aiVerification");
const enhancedAIVerification_1 = require("../services/enhancedAIVerification");
const aiVerification = new aiVerification_1.AIVerificationService();
const enhancedAIService = new enhancedAIVerification_1.EnhancedAIVerificationService();
// Configure multer for file uploads
const storage = multer_1.default.diskStorage({
    destination: (req, file, cb) => {
        const uploadDir = path_1.default.join(__dirname, '../../uploads/kyc');
        if (!fs_1.default.existsSync(uploadDir)) {
            fs_1.default.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, file.fieldname + '-' + uniqueSuffix + path_1.default.extname(file.originalname));
    }
});
const upload = (0, multer_1.default)({
    storage: storage,
    limits: {
        fileSize: 5 * 1024 * 1024 // 5MB limit
    },
    fileFilter: (req, file, cb) => {
        if (file.mimetype.startsWith('image/')) {
            cb(null, true);
        }
        else {
            cb(new Error('Only image files are allowed'));
        }
    }
});
// Upload middleware for different file types
exports.uploadKYC = upload.fields([
    { name: 'documentImages', maxCount: 5 },
    { name: 'faceImages', maxCount: 5 }
]);
// Submit KYC application with automated verification
const submitKYC = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c;
    try {
        const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.id;
        if (!userId) {
            return res.status(401).json({ error: 'User not authenticated' });
        }
        const { firstName, lastName, country, idType, dateOfBirth } = req.body;
        // Validate required fields
        if (!firstName || !lastName || !country || !idType || !dateOfBirth) {
            return res.status(400).json({ error: 'All fields are required' });
        }
        // Check if user already has a KYC submission
        const existingKYC = yield KYC_1.default.findOne({ userId });
        if (existingKYC) {
            return res.status(400).json({ error: 'KYC already submitted' });
        }
        // Get uploaded files with proper type checking
        const documentImages = ((_b = req.files) === null || _b === void 0 ? void 0 : _b.documentImages) ?
            req.files.documentImages.map((file) => file.path) : [];
        const faceImages = ((_c = req.files) === null || _c === void 0 ? void 0 : _c.faceImages) ?
            req.files.faceImages.map((file) => file.path) : [];
        if (documentImages.length === 0 || faceImages.length === 0) {
            return res.status(400).json({ error: 'Document and face images are required' });
        }
        // Get user data for verification
        const user = yield User_1.default.findById(userId);
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }
        // Perform enhanced verification with external API integration
        const verificationResult = yield enhancedAIService.performEnhancedVerification(documentImages, faceImages, {
            firstName,
            lastName,
            email: user.email,
            country,
            idType
        });
        // Determine status based on verification result
        let status = 'pending';
        if (verificationResult.finalDecision === 'approved') {
            status = 'approved';
        }
        else if (verificationResult.finalDecision === 'rejected') {
            status = 'rejected';
        }
        // Create KYC record
        const kyc = new KYC_1.default({
            userId,
            firstName,
            lastName,
            country,
            idType,
            dateOfBirth,
            documentImages,
            faceImages,
            status,
            verificationResult: {
                internalAI: verificationResult.internalAI,
                externalAPI: verificationResult.externalAPI,
                combinedScore: verificationResult.combinedScore,
                finalDecision: verificationResult.finalDecision,
                reasoning: verificationResult.reasoning
            },
            submittedAt: new Date()
        });
        yield kyc.save();
        // Update user KYC status
        yield User_1.default.findByIdAndUpdate(userId, { kycStatus: status === 'approved' ? 'verified' : status === 'rejected' ? 'failed' : 'pending' });
        // Send appropriate email based on status
        if (status === 'approved') {
            yield (0, mailer_1.sendEmail)(user.email, 'KYC Application Approved', (0, kycApproval_1.getKYCApprovalEmail)(user.firstName, user.lastName));
        }
        else if (status === 'rejected') {
            yield (0, mailer_1.sendEmail)(user.email, 'KYC Application Status Update', (0, kycRejection_1.getKYCRejectionEmail)(user.firstName, user.lastName, verificationResult.reasoning.join(', ')));
        }
        else {
            yield (0, mailer_1.sendEmail)(user.email, 'KYC Application Submitted', (0, kycSubmission_1.getKYCSubmissionEmail)(user.firstName + ' ' + user.lastName, kyc._id.toString()));
        }
        res.status(201).json({
            message: 'KYC submitted successfully',
            status,
            verificationResult: {
                confidence: verificationResult.combinedScore,
                decision: verificationResult.finalDecision,
                reasoning: verificationResult.reasoning
            }
        });
    }
    catch (error) {
        console.error('KYC submission error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});
exports.submitKYC = submitKYC;
// Get KYC status for user
const getKYCStatus = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a._id;
        if (!userId) {
            return res.status(401).json({ message: 'User not authenticated' });
        }
        const kyc = yield KYC_1.default.findOne({ userId }).select('-__v');
        const user = yield User_1.default.findById(userId).select('kycStatus');
        if (!kyc) {
            return res.json({
                status: 'not_started',
                kyc: null
            });
        }
        res.json({
            status: (user === null || user === void 0 ? void 0 : user.kycStatus) || 'not_started',
            kyc: {
                id: kyc._id,
                country: kyc.country,
                idType: kyc.idType,
                status: kyc.status,
                submittedAt: kyc.submittedAt,
                verifiedAt: kyc.verifiedAt,
                rejectedAt: kyc.rejectedAt,
                rejectionReason: kyc.rejectionReason,
                verificationScore: kyc.verificationScore
            }
        });
    }
    catch (error) {
        console.error('Get KYC status error:', error);
        res.status(500).json({ message: 'Error fetching KYC status' });
    }
});
exports.getKYCStatus = getKYCStatus;
// Get KYC details (for admin)
const getKYCById = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const kyc = yield KYC_1.default.findById(id).populate('userId', 'firstName lastName email');
        if (!kyc) {
            return res.status(404).json({ message: 'KYC application not found' });
        }
        res.json({ kyc });
    }
    catch (error) {
        console.error('Get KYC by ID error:', error);
        res.status(500).json({ message: 'Error fetching KYC details' });
    }
});
exports.getKYCById = getKYCById;
// Get all KYC applications (for admin)
const getAllKYC = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { status, page = 1, limit = 10 } = req.query;
        const skip = (Number(page) - 1) * Number(limit);
        const filter = {};
        if (status && status !== 'all') {
            filter.status = status;
        }
        const kycList = yield KYC_1.default.find(filter)
            .populate('userId', 'firstName lastName email')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(Number(limit));
        const total = yield KYC_1.default.countDocuments(filter);
        res.json({
            kycList,
            pagination: {
                page: Number(page),
                limit: Number(limit),
                total,
                pages: Math.ceil(total / Number(limit))
            }
        });
    }
    catch (error) {
        console.error('Get all KYC error:', error);
        res.status(500).json({ message: 'Error fetching KYC applications' });
    }
});
exports.getAllKYC = getAllKYC;
// Manual override for admin approval (for edge cases)
const approveKYC = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const { adminNotes } = req.body;
        const kyc = yield KYC_1.default.findById(id);
        if (!kyc) {
            return res.status(404).json({ message: 'KYC application not found' });
        }
        if (kyc.status !== 'failed') {
            return res.status(400).json({ message: 'KYC application is not in failed status' });
        }
        // Update KYC status
        kyc.status = 'verified';
        kyc.verifiedAt = new Date();
        kyc.adminNotes = adminNotes || kyc.adminNotes || 'Manually approved by admin';
        kyc.verificationScore = 100;
        yield kyc.save();
        // Update user KYC status
        yield User_1.default.findByIdAndUpdate(kyc.userId, { kycStatus: 'verified' });
        // Send approval email
        try {
            const user = yield User_1.default.findById(kyc.userId);
            if (user) {
                yield (0, mailer_1.sendEmail)(user.email, 'KYC Application Approved', (0, kycApproval_1.getKYCApprovalEmail)(user.firstName, user.lastName));
            }
        }
        catch (emailError) {
            console.error('Failed to send KYC approval email:', emailError);
        }
        res.json({
            message: 'KYC application approved successfully',
            kyc: {
                id: kyc._id,
                status: kyc.status,
                verifiedAt: kyc.verifiedAt
            }
        });
    }
    catch (error) {
        console.error('Approve KYC error:', error);
        res.status(500).json({ message: 'Error approving KYC application' });
    }
});
exports.approveKYC = approveKYC;
// Manual override for admin rejection (for edge cases)
const rejectKYC = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const { rejectionReason, adminNotes } = req.body;
        if (!rejectionReason) {
            return res.status(400).json({ message: 'Rejection reason is required' });
        }
        const kyc = yield KYC_1.default.findById(id);
        if (!kyc) {
            return res.status(404).json({ message: 'KYC application not found' });
        }
        if (kyc.status !== 'verified') {
            return res.status(400).json({ message: 'KYC application is not in verified status' });
        }
        // Update KYC status
        kyc.status = 'failed';
        kyc.rejectedAt = new Date();
        kyc.rejectionReason = rejectionReason;
        kyc.adminNotes = adminNotes || kyc.adminNotes || 'Manually rejected by admin';
        yield kyc.save();
        // Update user KYC status
        yield User_1.default.findByIdAndUpdate(kyc.userId, { kycStatus: 'failed' });
        // Send rejection email
        try {
            const user = yield User_1.default.findById(kyc.userId);
            if (user) {
                yield (0, mailer_1.sendEmail)(user.email, 'KYC Application Status Update', (0, kycRejection_1.getKYCRejectionEmail)(user.firstName, user.lastName, rejectionReason));
            }
        }
        catch (emailError) {
            console.error('Failed to send KYC rejection email:', emailError);
        }
        res.json({
            message: 'KYC application rejected successfully',
            kyc: {
                id: kyc._id,
                status: kyc.status,
                rejectedAt: kyc.rejectedAt,
                rejectionReason: kyc.rejectionReason
            }
        });
    }
    catch (error) {
        console.error('Reject KYC error:', error);
        res.status(500).json({ message: 'Error rejecting KYC application' });
    }
});
exports.rejectKYC = rejectKYC;
// Delete KYC application (admin only)
const deleteKYC = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const kyc = yield KYC_1.default.findById(id);
        if (!kyc) {
            return res.status(404).json({ message: 'KYC application not found' });
        }
        // Delete uploaded files
        const uploadDir = path_1.default.join(__dirname, '../../uploads/kyc');
        if (kyc.idFrontImage) {
            const frontPath = path_1.default.join(uploadDir, path_1.default.basename(kyc.idFrontImage));
            if (fs_1.default.existsSync(frontPath)) {
                fs_1.default.unlinkSync(frontPath);
            }
        }
        if (kyc.idBackImage) {
            const backPath = path_1.default.join(uploadDir, path_1.default.basename(kyc.idBackImage));
            if (fs_1.default.existsSync(backPath)) {
                fs_1.default.unlinkSync(backPath);
            }
        }
        // Delete face images
        if (kyc.faceImages && kyc.faceImages.length > 0) {
            kyc.faceImages.forEach(imagePath => {
                const facePath = path_1.default.join(uploadDir, path_1.default.basename(imagePath));
                if (fs_1.default.existsSync(facePath)) {
                    fs_1.default.unlinkSync(facePath);
                }
            });
        }
        // Delete KYC record
        yield KYC_1.default.findByIdAndDelete(id);
        // Update user KYC status if it was pending
        if (kyc.status === 'pending') {
            yield User_1.default.findByIdAndUpdate(kyc.userId, { kycStatus: 'not_started' });
        }
        res.json({ message: 'KYC application deleted successfully' });
    }
    catch (error) {
        console.error('Delete KYC error:', error);
        res.status(500).json({ message: 'Error deleting KYC application' });
    }
});
exports.deleteKYC = deleteKYC;
// Get KYC statistics (admin only)
const getKYCStats = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c;
    try {
        const stats = yield KYC_1.default.aggregate([
            {
                $group: {
                    _id: '$status',
                    count: { $sum: 1 }
                }
            }
        ]);
        const total = yield KYC_1.default.countDocuments();
        const pending = ((_a = stats.find(s => s._id === 'pending')) === null || _a === void 0 ? void 0 : _a.count) || 0;
        const verified = ((_b = stats.find(s => s._id === 'verified')) === null || _b === void 0 ? void 0 : _b.count) || 0;
        const failed = ((_c = stats.find(s => s._id === 'failed')) === null || _c === void 0 ? void 0 : _c.count) || 0;
        res.json({
            total,
            pending,
            verified,
            failed,
            approvalRate: total > 0 ? ((verified / total) * 100).toFixed(2) : '0'
        });
    }
    catch (error) {
        console.error('Get KYC stats error:', error);
        res.status(500).json({ message: 'Error fetching KYC statistics' });
    }
});
exports.getKYCStats = getKYCStats;
