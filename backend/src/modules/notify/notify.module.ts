import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module';
import { WorkschdAuthModule } from '../workschd/workschd-auth.module';
import { NotifyChannelController } from './notify-channel.controller';
import { NotifyChannelService } from './notify-channel.service';

@Module({
  imports: [WorkschdAuthModule, IdentityModule],
  controllers: [NotifyChannelController],
  providers: [NotifyChannelService],
  exports: [NotifyChannelService],
})
export class NotifyModule {}
