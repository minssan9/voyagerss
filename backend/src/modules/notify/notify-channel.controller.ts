import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../workschd/guards/jwt-auth.guard';
import { AuthUser, CurrentUser } from '../workschd/decorators/user.decorator';
import { NotifyChannelService } from './notify-channel.service';

function requireIdentity(user: AuthUser): string {
  if (!user.identityUserId) throw new UnauthorizedException('Identity login required');
  return user.identityUserId;
}

@Controller('notify')
export class NotifyChannelController {
  constructor(private readonly channels: NotifyChannelService) {}

  @Get('channels')
  @UseGuards(JwtAuthGuard)
  async list(@CurrentUser() user: AuthUser) {
    const userId = requireIdentity(user);
    const email = await this.channels.defaultEmail(userId, user.email ?? '');
    return this.channels.list(userId, email);
  }

  @Put('channels/:channel')
  @UseGuards(JwtAuthGuard)
  async upsert(
    @CurrentUser() user: AuthUser,
    @Param('channel') channel: string,
    @Body() body: { enabled?: boolean; target?: string },
  ) {
    const userId = requireIdentity(user);
    const email = await this.channels.defaultEmail(userId, user.email ?? '');
    return this.channels.upsert(userId, this.channels.parseChannel(channel), body ?? {}, email);
  }

  @Delete('channels/:channel')
  @UseGuards(JwtAuthGuard)
  async unlink(@CurrentUser() user: AuthUser, @Param('channel') channel: string) {
    const userId = requireIdentity(user);
    const email = await this.channels.defaultEmail(userId, user.email ?? '');
    return this.channels.unlink(userId, this.channels.parseChannel(channel), email);
  }

  @Post('channels/:channel/test')
  @UseGuards(JwtAuthGuard)
  async test(@CurrentUser() user: AuthUser, @Param('channel') channel: string) {
    return this.channels.sendTest(requireIdentity(user), this.channels.parseChannel(channel));
  }

  @Post('telegram/link')
  @UseGuards(JwtAuthGuard)
  async telegramLink(@CurrentUser() user: AuthUser) {
    return this.channels.issueTelegramLink(requireIdentity(user));
  }
}
