import { Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { PrismaClient as IdentityClient } from '@prisma/client-identity';
import { rbacPrisma } from '../../../config/prisma';
import { configService } from '../../../config/config-service';
import { aiprJwtSecret } from '../aipr-jwt-secret';
import { AiprRequest, aiprAuthMiddleware } from './auth';

let identity: IdentityClient | undefined;

export async function gitProviderAuthMiddleware(req: AiprRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.split(' ')[1] : '';
  if (!token) return aiprAuthMiddleware(req, res, next);

  try {
    jwt.verify(token, aiprJwtSecret());
    return aiprAuthMiddleware(req, res, next);
  } catch {
    // 통합 연동 키 페이지에서는 플랫폼 슈퍼관리자 토큰을 사용한다.
  }

  try {
    const decoded = jwt.verify(token, configService.get('JWT_SECRET', 'default_secret')!, {
      algorithms: ['HS256'],
    }) as jwt.JwtPayload;
    if (typeof decoded.sub !== 'string') throw new Error('Invalid subject');
    identity ??= new IdentityClient();
    const user = await identity.user.findUnique({ where: { id: decoded.sub } });
    if (!user || user.status !== 'ACTIVE') {
      res.status(401).json({ message: 'Unauthorized: invalid token' });
      return;
    }
    const roles = await rbacPrisma.subjectRole.findMany({
      where: { subjectId: user.id },
      include: { role: true },
    });
    if (!roles.some((r) => r.role.code === 'SUPER_ADMIN')) {
      res.status(403).json({ message: 'Super-admin access required' });
      return;
    }
    req.user = { id: user.id, email: user.email, role: 'SUPER_ADMIN' };
    next();
  } catch {
    res.status(401).json({ message: 'Unauthorized: invalid token' });
  }
}
