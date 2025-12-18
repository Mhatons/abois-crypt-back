import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import User from '../models/User';
import Admin from '../models/Admin';

const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret';

// export function authenticateJWT(req: Request, res: Response, next: NextFunction) {
//   const authHeader = req.headers.authorization;
//   if (!authHeader) return res.status(401).json({ error: 'No token provided' });
//   const token = authHeader.split(' ')[1];
//   try {
//     const decoded = jwt.verify(token, JWT_SECRET) as { userId: string };
//     (req as any).userId = decoded.userId;
//     next();
//   } catch {
//     res.status(401).json({ error: 'Invalid token' });
//   }
// }

export function authenticateJWT(req: Request, res: Response, next: NextFunction) {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      res.status(401).json({ error: 'No token provided' });
      return;
    }
    const token = authHeader.split(' ')[1];
    try {
      const decoded = jwt.verify(token, JWT_SECRET) as { userId: string };
      (req as any).userId = decoded.userId;
      next();
    } catch {
      res.status(401).json({ error: 'Invalid token' });
    }
  }

// Enhanced authenticateToken that loads the user object
export function authenticateToken(req: Request, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({ message: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      return res.status(401).json({ message: 'Invalid token format' });
    }

    const decoded = jwt.verify(token, JWT_SECRET) as { userId: string };
    (req as any).userId = decoded.userId;

    // Load full user for downstream middlewares (including role)
    User.findById(decoded.userId)
      .select('firstName lastName email role kycStatus isVerified')
      .then((userDoc) => {
        if (!userDoc) {
          return res.status(401).json({ message: 'User not found' });
        }
        (req as any).user = userDoc;
        next();
      })
      .catch((error) => {
        console.error('Authentication error (load user):', error);
        return res.status(401).json({ message: 'Invalid token' });
      });
  } catch (error) {
    console.error('Authentication error:', error);
    return res.status(401).json({ message: 'Invalid token' });
  }
}

// Admin authentication middleware
export async function authenticateAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    await authenticateToken(req, res, () => {});
    
    const user = (req as any).user;
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ message: 'Admin access required' });
    }
    
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Authentication failed' });
    }
  }

export async function authenticateAdminToken(req: Request, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({ message: 'No token provided' });
    }
    const token = authHeader.split(' ')[1];
    if (!token) {
      return res.status(401).json({ message: 'Invalid token format' });
    }
    const decoded = jwt.verify(token, JWT_SECRET) as { adminId?: string; role?: string };
    if (!decoded.adminId) {
      return res.status(403).json({ message: 'Admin access required' });
    }
    const admin = await Admin.findById(decoded.adminId).select('email role');
    if (!admin) {
      return res.status(403).json({ message: 'Admin access required' });
    }
    (req as any).adminId = decoded.adminId;
    (req as any).admin = admin;
    next();
  } catch (error) {
    console.error('Admin authentication error:', error);
    return res.status(401).json({ message: 'Invalid token' });
  }
}