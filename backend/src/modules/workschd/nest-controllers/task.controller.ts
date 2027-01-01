import {
  BadRequestException,
  Controller, Get, Post, Put, Delete, Param, Body, Query, UseGuards, HttpCode, HttpStatus,
} from '@nestjs/common';
import { TaskService } from '../services/TaskService';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { WorkschdSubscriptionGuard } from '../guards/workschd-subscription.guard';
import { RolesGuard } from '../guards/roles.guard';
import { TaskOwnerGuard } from '../guards/task-owner.guard';
import { Roles } from '../decorators/roles.decorator';
import { AuthUser, CurrentUser, CurrentWorkschdUser, WorkschdAuthUser } from '../decorators/user.decorator';

function parsePositiveInt(raw: string, label: string): number {
  const value = Number.parseInt(raw, 10);
  if (!Number.isInteger(value) || value <= 0) {
    throw new BadRequestException(`Invalid ${label}`);
  }
  return value;
}

function parseNonNegativeInt(raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw === '') return fallback;
  const value = Number.parseInt(raw, 10);
  return Number.isInteger(value) && value >= 0 ? value : fallback;
}

function parseOptionalDate(raw: string | undefined, label: string): Date | undefined {
  if (!raw) return undefined;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequestException(`Invalid ${label}`);
  }
  return parsed;
}

@Controller('workschd')
@UseGuards(JwtAuthGuard, WorkschdSubscriptionGuard)
export class TaskNestController {
  constructor(private readonly taskService: TaskService) {}

  @Post('task')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'SUPER_ADMIN', 'TEAM_LEADER')
  @HttpCode(HttpStatus.CREATED)
  createTask(@Body() body: any, @CurrentWorkschdUser() user: WorkschdAuthUser) {
    return this.taskService.createTask(body, user.accountId);
  }

  @Post('task/tasks')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'SUPER_ADMIN', 'TEAM_LEADER')
  @HttpCode(HttpStatus.CREATED)
  createMultipleTasks(@Body() body: any, @CurrentWorkschdUser() user: WorkschdAuthUser) {
    return this.taskService.createTasks(body, user.accountId);
  }

  @Get('task')
  getAllTasks(@Query() query: any) {
    const { page, size, region, status, search, sort, startDate, endDate } = query;
    return this.taskService.getAllTasks({
      page: parseNonNegativeInt(page, 0),
      size: Math.min(Math.max(parseNonNegativeInt(size, 10), 1), 200),
      region,
      status,
      search,
      sort,
      startDate: parseOptionalDate(startDate, 'startDate'),
      endDate: parseOptionalDate(endDate, 'endDate'),
    });
  }

  @Get('task/agenda')
  getAgenda(@CurrentUser() user: AuthUser) {
    return this.taskService.getAgenda(user);
  }

  @Get('task/:id')
  getTaskById(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.taskService.getTaskById(parsePositiveInt(id, 'task id'), user);
  }

  @Put('task/:id')
  @UseGuards(RolesGuard, TaskOwnerGuard)
  @Roles('ADMIN', 'SUPER_ADMIN', 'TEAM_LEADER')
  updateTask(@Param('id') id: string, @Body() body: any) {
    return this.taskService.updateTask(parsePositiveInt(id, 'task id'), body);
  }

  @Delete('task/:id')
  @UseGuards(RolesGuard, TaskOwnerGuard)
  @Roles('ADMIN', 'SUPER_ADMIN', 'TEAM_LEADER')
  deleteTask(@Param('id') id: string, @CurrentWorkschdUser() user: WorkschdAuthUser) {
    return this.taskService.deleteTask(parsePositiveInt(id, 'task id'), user?.accountId);
  }

  @Get('task/:id/employees')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'SUPER_ADMIN', 'TEAM_LEADER', 'MANAGER', 'USER', 'HELPER', 'WORKER', 'MEMBER', 'ROLE_USER')
  getTaskEmployees(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.taskService.getTaskEmployees(parsePositiveInt(id, 'task id'), user);
  }

  @Post('task/:taskId/request')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'SUPER_ADMIN', 'TEAM_LEADER', 'HELPER', 'USER', 'ROLE_USER', 'MEMBER', 'WORKER', 'MANAGER')
  @HttpCode(HttpStatus.CREATED)
  createJoinRequest(@Param('taskId') taskId: string, @CurrentWorkschdUser() user: WorkschdAuthUser) {
    return this.taskService.createJoinRequest(parsePositiveInt(taskId, 'taskId'), user.accountId);
  }

  @Post('task/request/:requestId/approve')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'SUPER_ADMIN', 'TEAM_LEADER', 'MANAGER')
  @HttpCode(HttpStatus.OK)
  approveJoinRequest(@Param('requestId') requestId: string, @CurrentUser() user: AuthUser) {
    return this.taskService.approveJoinRequest(parsePositiveInt(requestId, 'requestId'), user);
  }

  @Post('task/request/:requestId/reject')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'SUPER_ADMIN', 'TEAM_LEADER', 'MANAGER')
  @HttpCode(HttpStatus.OK)
  rejectJoinRequest(@Param('requestId') requestId: string, @CurrentUser() user: AuthUser) {
    return this.taskService.rejectJoinRequest(parsePositiveInt(requestId, 'requestId'), user);
  }

  @Delete('task/request/:requestId')
  cancelJoinRequest(@Param('requestId') requestId: string, @CurrentWorkschdUser() user: WorkschdAuthUser) {
    return this.taskService.cancelJoinRequest(parsePositiveInt(requestId, 'requestId'), user.accountId);
  }

  @Post('task-employee/:taskEmployeeId/check-in')
  @HttpCode(HttpStatus.OK)
  checkIn(@Param('taskEmployeeId') taskEmployeeId: string, @CurrentWorkschdUser() user: WorkschdAuthUser) {
    return this.taskService.checkIn(parsePositiveInt(taskEmployeeId, 'taskEmployeeId'), user.accountId);
  }

  @Post('task-employee/:taskEmployeeId/check-out')
  @HttpCode(HttpStatus.OK)
  checkOut(@Param('taskEmployeeId') taskEmployeeId: string, @CurrentWorkschdUser() user: WorkschdAuthUser) {
    return this.taskService.checkOut(parsePositiveInt(taskEmployeeId, 'taskEmployeeId'), user.accountId);
  }

  @Post('task/:id/complete')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'SUPER_ADMIN', 'TEAM_LEADER', 'MANAGER')
  @HttpCode(HttpStatus.OK)
  completeTask(@Param('id') id: string, @CurrentWorkschdUser() user: WorkschdAuthUser) {
    return this.taskService.completeTask(parsePositiveInt(id, 'task id'), user.accountId, user.roles);
  }

  @Post('task/:id/assign')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'SUPER_ADMIN', 'TEAM_LEADER', 'MANAGER')
  @HttpCode(HttpStatus.OK)
  assignEmployee(
    @Param('id') id: string,
    @Body() body: { accountId: number },
    @CurrentWorkschdUser() user: WorkschdAuthUser,
  ) {
    const accountId = Number(body?.accountId);
    if (!Number.isInteger(accountId) || accountId <= 0) {
      throw new BadRequestException('Invalid accountId');
    }
    return this.taskService.assignEmployee(parsePositiveInt(id, 'task id'), accountId, user.accountId, user.roles);
  }
}
