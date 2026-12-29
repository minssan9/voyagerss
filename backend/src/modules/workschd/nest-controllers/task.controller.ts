import {
  Controller, Get, Post, Put, Delete, Param, Body, Query, UseGuards, HttpCode, HttpStatus,
} from '@nestjs/common';
import { TaskService } from '../services/TaskService';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { WorkschdSubscriptionGuard } from '../guards/workschd-subscription.guard';
import { RolesGuard } from '../guards/roles.guard';
import { TaskOwnerGuard } from '../guards/task-owner.guard';
import { Roles } from '../decorators/roles.decorator';
import { AuthUser, CurrentUser, CurrentWorkschdUser, WorkschdAuthUser } from '../decorators/user.decorator';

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
    const { page = '0', size = '10', region, status, search, sort, startDate, endDate } = query;
    return this.taskService.getAllTasks({
      page: parseInt(page),
      size: parseInt(size),
      region,
      status,
      search,
      sort,
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined,
    });
  }

  @Get('task/agenda')
  getAgenda(@CurrentUser() user: AuthUser) {
    return this.taskService.getAgenda(user);
  }

  @Get('task/:id')
  getTaskById(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.taskService.getTaskById(parseInt(id), user);
  }

  @Put('task/:id')
  @UseGuards(RolesGuard, TaskOwnerGuard)
  @Roles('ADMIN', 'SUPER_ADMIN', 'TEAM_LEADER')
  updateTask(@Param('id') id: string, @Body() body: any) {
    return this.taskService.updateTask(parseInt(id), body);
  }

  @Delete('task/:id')
  @UseGuards(RolesGuard, TaskOwnerGuard)
  @Roles('ADMIN', 'SUPER_ADMIN', 'TEAM_LEADER')
  deleteTask(@Param('id') id: string, @CurrentWorkschdUser() user: WorkschdAuthUser) {
    return this.taskService.deleteTask(parseInt(id), user?.accountId);
  }

  @Get('task/:id/employees')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'SUPER_ADMIN', 'TEAM_LEADER', 'MANAGER', 'USER', 'HELPER', 'WORKER', 'MEMBER', 'ROLE_USER')
  getTaskEmployees(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.taskService.getTaskEmployees(parseInt(id), user);
  }

  @Post('task/:taskId/request')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'SUPER_ADMIN', 'TEAM_LEADER', 'HELPER', 'USER', 'ROLE_USER', 'MEMBER', 'WORKER', 'MANAGER')
  @HttpCode(HttpStatus.CREATED)
  createJoinRequest(@Param('taskId') taskId: string, @CurrentWorkschdUser() user: WorkschdAuthUser) {
    return this.taskService.createJoinRequest(parseInt(taskId), user.accountId);
  }

  @Post('task/request/:requestId/approve')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'SUPER_ADMIN', 'TEAM_LEADER', 'MANAGER')
  @HttpCode(HttpStatus.OK)
  approveJoinRequest(@Param('requestId') requestId: string, @CurrentUser() user: AuthUser) {
    return this.taskService.approveJoinRequest(parseInt(requestId), user);
  }

  @Post('task/request/:requestId/reject')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'SUPER_ADMIN', 'TEAM_LEADER', 'MANAGER')
  @HttpCode(HttpStatus.OK)
  rejectJoinRequest(@Param('requestId') requestId: string, @CurrentUser() user: AuthUser) {
    return this.taskService.rejectJoinRequest(parseInt(requestId), user);
  }

  @Delete('task/request/:requestId')
  cancelJoinRequest(@Param('requestId') requestId: string, @CurrentWorkschdUser() user: WorkschdAuthUser) {
    return this.taskService.cancelJoinRequest(parseInt(requestId), user.accountId);
  }

  @Post('task-employee/:taskEmployeeId/check-in')
  @HttpCode(HttpStatus.OK)
  checkIn(@Param('taskEmployeeId') taskEmployeeId: string, @CurrentWorkschdUser() user: WorkschdAuthUser) {
    return this.taskService.checkIn(parseInt(taskEmployeeId), user.accountId);
  }

  @Post('task-employee/:taskEmployeeId/check-out')
  @HttpCode(HttpStatus.OK)
  checkOut(@Param('taskEmployeeId') taskEmployeeId: string, @CurrentWorkschdUser() user: WorkschdAuthUser) {
    return this.taskService.checkOut(parseInt(taskEmployeeId), user.accountId);
  }

  @Post('task/:id/complete')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'SUPER_ADMIN', 'TEAM_LEADER', 'MANAGER')
  @HttpCode(HttpStatus.OK)
  completeTask(@Param('id') id: string, @CurrentWorkschdUser() user: WorkschdAuthUser) {
    return this.taskService.completeTask(parseInt(id, 10), user.accountId, user.roles);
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
    return this.taskService.assignEmployee(parseInt(id, 10), Number(body.accountId), user.accountId, user.roles);
  }
}
