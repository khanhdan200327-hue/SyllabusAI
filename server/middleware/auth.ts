import type { NextFunction, Request, Response } from 'express';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import firebaseConfig from '../../firebase-applet-config.json' with { type: 'json' };

const projectId = firebaseConfig.projectId;
const hasValidProjectId =
  typeof projectId === 'string' &&
  projectId.length > 0 &&
  projectId !== 'remixed-project-id';

const adminApp = hasValidProjectId
  ? getApps().length
    ? getApps()[0]
    : initializeApp({ projectId })
  : null;

export interface AuthenticatedRequest extends Request {
  user?: DecodedIdToken;
}

/**
 * Xác thực Firebase ID Token bằng chữ ký mật mã (không cần quyền IAM).
 */
export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!adminApp) {
    res.status(503).json({
      error: 'Cấu hình xác thực chưa sẵn sàng trên máy chủ.',
    });
    return;
  }

  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.',
    });
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({
      error: 'Thiếu mã xác thực phiên làm việc.',
    });
    return;
  }

  try {
    const decoded = await getAuth(adminApp).verifyIdToken(token);
    if (!decoded.email_verified) {
      res.status(403).json({
        error: 'Email tài khoản chưa được xác minh.',
      });
      return;
    }
    req.user = decoded;
    next();
  } catch {
    res.status(401).json({
      error: 'Mã xác thực đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.',
    });
  }
}
