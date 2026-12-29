import { HttpStatus } from '@nestjs/common';
import { I18nHttpException } from '../../common/i18n-http.exception';

export function assertValidTaskPeriod(startDateTime: Date, endDateTime: Date): void {
  if (Number.isNaN(startDateTime.getTime()) || Number.isNaN(endDateTime.getTime())) {
    throw new I18nHttpException('workschd.task.invalidPeriod', HttpStatus.BAD_REQUEST);
  }
  if (endDateTime.getTime() <= startDateTime.getTime()) {
    throw new I18nHttpException('workschd.task.invalidPeriod', HttpStatus.BAD_REQUEST);
  }
}