import { Module } from '@nestjs/common';
import { ConsultingSubmissionController } from './nest-controllers/consulting-submission.controller';
import { ConsultingPaymentController } from './nest-controllers/consulting-payment.controller';
import { ConsultingContentController } from './nest-controllers/consulting-content.controller';
import { ConsultingSubmissionService } from './services/consulting-submission.service';
import { ConsultingPaymentService } from './services/consulting-payment.service';
import { ConsultingContentService } from './services/consulting-content.service';

@Module({
  controllers: [ConsultingSubmissionController, ConsultingPaymentController, ConsultingContentController],
  providers: [ConsultingSubmissionService, ConsultingPaymentService, ConsultingContentService],
  exports: [ConsultingContentService],
})
export class ConsultingModule {}
