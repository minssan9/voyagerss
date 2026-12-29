export function omitAccountSecrets<T extends Record<string, unknown>>(account: T): Omit<T, 'password' | 'accessToken' | 'refreshToken'> {
  const { password: _p, accessToken: _a, refreshToken: _r, ...safe } = account;
  return safe;
}