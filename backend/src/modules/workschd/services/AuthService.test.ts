import { AuthService } from './AuthService';
import { IdentityService } from '../../identity/identity.service';

jest.mock('../../identity/identity.service');

describe('AuthService', () => {
  let service: AuthService;
  let identityService: jest.Mocked<IdentityService>;

  beforeEach(() => {
    identityService = {
      signup: jest.fn().mockResolvedValue({
        id: 'identity-user-1',
        email: 'test@example.com',
        displayName: 'testuser',
      }),
      passwordLogin: jest.fn(),
    } as unknown as jest.Mocked<IdentityService>;
    service = new AuthService(identityService);
    jest.clearAllMocks();
  });

  describe('signup', () => {
    it('creates an identity user without a workschd subscription', async () => {
      const result = await service.signup('test@example.com', 'password123', 'testuser');

      expect(identityService.signup).toHaveBeenCalledWith('test@example.com', 'password123', 'testuser');
      expect(result).toMatchObject({ id: 'identity-user-1', email: 'test@example.com' });
    });

    it('propagates duplicate email errors', async () => {
      const err: any = new Error('Email already registered');
      err.status = 409;
      identityService.signup.mockRejectedValue(err);

      await expect(service.signup('dupe@example.com', 'password123', 'user')).rejects.toMatchObject({
        status: 409,
      });
    });
  });
});
