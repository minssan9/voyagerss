import jwt from 'jsonwebtoken';
import { aiprAuthMiddleware } from './auth';

jest.mock('../aipr-jwt-secret', () => ({
  aiprJwtSecret: () => 'platform-secret:aipr',
}));

describe('aiprAuthMiddleware', () => {
  it('rejects tokens signed with plain platform JWT_SECRET', () => {
    const token = jwt.sign({ sub: '1', email: 'a@b.com', role: 'ADMIN' }, 'platform-secret');
    const req = { headers: { authorization: `Bearer ${token}` } } as any;
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    const next = jest.fn();

    aiprAuthMiddleware(req, res as any, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('accepts tokens signed with aiprJwtSecret', () => {
    const token = jwt.sign({ sub: '1', email: 'a@b.com', role: 'ADMIN' }, 'platform-secret:aipr');
    const req = { headers: { authorization: `Bearer ${token}` } } as any;
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    const next = jest.fn();

    aiprAuthMiddleware(req, res as any, next);

    expect(next).toHaveBeenCalled();
    expect(req.user).toEqual({ id: '1', email: 'a@b.com', role: 'ADMIN' });
  });
});