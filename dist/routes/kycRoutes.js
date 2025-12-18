"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const kycController_1 = require("../controllers/kycController");
const auth_1 = require("../utils/auth");
const router = express_1.default.Router();
// User routes (require authentication)
router.post('/submit', auth_1.authenticateToken, kycController_1.uploadKYC, kycController_1.submitKYC);
router.get('/status', auth_1.authenticateToken, kycController_1.getKYCStatus);
// Admin routes (require admin authentication)
router.get('/admin/all', auth_1.authenticateToken, kycController_1.getAllKYC);
router.get('/admin/stats', auth_1.authenticateToken, kycController_1.getKYCStats);
router.get('/admin/:id', auth_1.authenticateToken, kycController_1.getKYCById);
router.put('/admin/:id/approve', auth_1.authenticateToken, kycController_1.approveKYC);
router.put('/admin/:id/reject', auth_1.authenticateToken, kycController_1.rejectKYC);
exports.default = router;
