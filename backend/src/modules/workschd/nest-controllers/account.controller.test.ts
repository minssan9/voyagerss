import { AccountNestController } from './account.controller';
import { I18nHttpException } from '../../common/i18n-http.exception';

describe('AccountNestController security', () => {
  const accountService = {
    getAccountById: jest.fn().mockResolvedValue({
      accountId: 2,
      username: 'u',
      password: 'hash',
      accessToken: 'at',
      refreshToken: 'rt',
    }),
    updateProfile: jest.fn(),
  };
  const controller = new AccountNestController(
    accountService as never,
    {} as never,
    {} as never,
    {} as never,
  );

  it('refuses account access for another user', async () => {
    await expect(
      controller.getAccount('2', { accountId: 3, email: 'x@x.com', roles: ['HELPER'] }),
    ).rejects.toBeInstanceOf(I18nHttpException);
  });

  it('omits password and tokens from account response', async () => {
    const result = await controller.getAccount('2', { accountId: 2, email: 'x@x.com', roles: ['HELPER'] });
    expect(result).not.toHaveProperty('password');
    expect(result).not.toHaveProperty('accessToken');
    expect(result).not.toHaveProperty('refreshToken');
    expect(result).toMatchObject({ accountId: 2, username: 'u' });
  });
});