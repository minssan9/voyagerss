import { Controller, Get, Put, Param, Body, Query, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { SettlementService } from '../services/SettlementService';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { WorkschdSubscriptionGuard } from '../guards/workschd-subscription.guard';
import { RolesGuard } from '../guards/roles.guard';
import { Roles } from '../decorators/roles.decorator';
import { AuthUser, CurrentUser, CurrentWorkschdUser, WorkschdAuthUser } from '../decorators/user.decorator';

@Controller('workschd/settlement')
@UseGuards(JwtAuthGuard, WorkschdSubscriptionGuard)
export class SettlementNestController {
  constructor(private readonly settlementService: SettlementService) {}

  @Get()
  getWeekly(@CurrentUser() user: AuthUser, @Query('week') week?: string) {
    return this.settlementService.getWeeklySettlement(user, week);
  }

  @Put('pay')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'SUPER_ADMIN')
  @HttpCode(HttpStatus.OK)
  updatePay(
    @Body() body: { taskEmployeeIds: number[]; hourlyRate: number },
    @CurrentWorkschdUser() user: WorkschdAuthUser,
  ) {
    return this.settlementService.updateHourlyRates(user, body);
  }

  @Put(':taskEmployeeId/time')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'SUPER_ADMIN', 'MANAGER')
  @HttpCode(HttpStatus.OK)
  updateTime(
    @Param('taskEmployeeId') taskEmployeeId: string,
    @Body() body: { joinedAt: string; leftAt: string | null },
    @CurrentWorkschdUser() user: WorkschdAuthUser,
  ) {
    return this.settlementService.updateAttendanceTime(parseInt(taskEmployeeId, 10), user, body);
  }
}