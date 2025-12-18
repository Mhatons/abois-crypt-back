import express from 'express';
import { 
  submitKYC, 
  getKYCStatus, 
  getKYCById, 
  getAllKYC, 
  approveKYC, 
  rejectKYC, 
  getKYCStats,
  uploadKYC 
} from '../controllers/kycController';
import { authenticateToken } from '../utils/auth';

const router = express.Router();

// User routes (require authentication)
router.post('/submit', authenticateToken as any, uploadKYC as any, submitKYC as any);
router.get('/status', authenticateToken as any, getKYCStatus as any);

// Admin routes (require admin authentication)
router.get('/admin/all', authenticateToken as any, getAllKYC as any);
router.get('/admin/stats', authenticateToken as any, getKYCStats as any);
router.get('/admin/:id', authenticateToken as any, getKYCById as any);
router.put('/admin/:id/approve', authenticateToken as any, approveKYC as any);
router.put('/admin/:id/reject', authenticateToken as any, rejectKYC as any);

export default router; 