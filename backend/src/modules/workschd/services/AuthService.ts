import { Inject, Injectable, forwardRef } from '@nestjs/common';
import { IdentityService } from '../../identity/identity.service';

@Injectable()
export class AuthService {
  constructor(
    @Inject(forwardRef(() => IdentityService))
    private readonly identityService: IdentityService,
  ) {}

  async login(email: string, pass: string) {
    return this.identityService.passwordLogin(email, pass);
  }

  async signup(email: string, password: string, username: string) {
    const user = await this.identityService.signup(email, password, username);
    return { id: user.id, email: user.email, username: user.displayName };
  }
}
