import express, { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import Admin from '../models/Admin';
import User from '../models/User';

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret';

// Local admin auth middleware
async function authenticateAdminToken(req: Request, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ message: 'No token provided' });
    const token = authHeader.split(' ')[1];
    if (!token) return res.status(401).json({ message: 'Invalid token format' });
    const decoded = jwt.verify(token, JWT_SECRET) as { adminId?: string };
    if (!decoded.adminId) return res.status(403).json({ message: 'Admin access required' });
    const admin = await Admin.findById(decoded.adminId).select('email role');
    if (!admin) return res.status(403).json({ message: 'Admin access required' });
    (req as any).adminId = decoded.adminId;
    (req as any).admin = admin;
    next();
  } catch (error) {
    console.error('Admin authentication error:', error);
    return res.status(401).json({ message: 'Invalid token' });
  }
}

// Admin auth login
router.post('/auth/login', async (req: Request, res: Response) => {
  const { email, password } = req.body as { email: string; password: string };
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

  const admin = await Admin.findOne({ email });
  if (!admin) return res.status(401).json({ error: 'Invalid credentials' });

  const valid = await bcrypt.compare(password, admin.password);
  if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

  const token = jwt.sign({ adminId: admin._id, role: 'admin' }, JWT_SECRET, { expiresIn: '1d' });
  res.json({ token, role: 'admin', email: admin.email });
});

// Admin: Get all users with pagination/filter/search and optional KYC summary
router.get('/users', authenticateAdminToken, async (req: Request, res: Response) => {
  try {
    const { search = '', kycStatus = 'all', page = '1', limit = '20', sort = 'createdAt_desc', includeKyc = 'true' } = req.query as Record<string, string>;
    const pageNum = Math.max(parseInt(page as string, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(limit as string, 10) || 20, 1), 100);
    const skip = (pageNum - 1) * limitNum;

    const match: any = {};
    if (search) {
      match.$or = [
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
      ];
    }
    if (kycStatus && kycStatus !== 'all') {
      match.kycStatus = kycStatus;
    }

    const sortSpec: any = (() => {
      switch (sort) {
        case 'name_asc': return { firstName: 1, lastName: 1 };
        case 'name_desc': return { firstName: -1, lastName: -1 };
        case 'createdAt_asc': return { createdAt: 1 };
        case 'createdAt_desc':
        default: return { createdAt: -1 };
      }
    })();

    const pipeline: any[] = [
      { $match: match },
      { $sort: sortSpec },
      { $skip: skip },
      { $limit: limitNum },
      { $project: { firstName: 1, lastName: 1, email: 1, isVerified: 1, kycStatus: 1, createdAt: 1 } },
    ];

    if (includeKyc === 'true') {
      pipeline.push(
        {
          $lookup: {
            from: 'kycs',
            localField: '_id',
            foreignField: 'userId',
            as: 'kycDoc'
          }
        },
        { $unwind: { path: '$kycDoc', preserveNullAndEmptyArrays: true } },
        {
          $addFields: {
            kyc: {
              status: { $ifNull: ['$kycDoc.status', '$kycStatus'] },
              submittedAt: '$kycDoc.submittedAt',
              verifiedAt: '$kycDoc.verifiedAt',
              country: '$kycDoc.country'
            }
          }
        }
      );
    }

    const [results, total] = await Promise.all([
      (User as any).aggregate(pipeline),
      User.countDocuments(match)
    ]);

    const formatted = results.map((user: any) => ({
      id: user._id,
      name: `${user.firstName} ${user.lastName}`.trim(),
      email: user.email,
      isVerified: user.isVerified,
      kycStatus: user.kycStatus || 'not_started',
      joinDate: user.createdAt,
      status: 'active',
      balance: 0,
      trades: 0,
      kyc: user.kyc || undefined,
    }));

    res.json({
      users: formatted,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        pages: Math.ceil(total / limitNum)
      }
    });
  } catch (error) {
    console.error('Admin /users error:', error);
    res.status(500).json({ error: 'Failed to get users' });
  }
});

export default router;
