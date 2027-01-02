import { Controller, Get, Post, Put, Delete, Param, Body, Query, UseGuards, HttpCode } from '@nestjs/common';
import { ShopService } from '../services/ShopService';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { WorkschdSubscriptionGuard } from '../guards/workschd-subscription.guard';
import { RolesGuard } from '../guards/roles.guard';
import { Roles } from '../decorators/roles.decorator';
import { CurrentWorkschdUser, WorkschdAuthUser } from '../decorators/user.decorator';

@Controller('workschd/shop')
@UseGuards(JwtAuthGuard, WorkschdSubscriptionGuard)
export class GlobalShopNestController {
  constructor(private readonly shopService: ShopService) {}

  @Get()
  getAllShops(@Query('district') district?: string, @Query('status') status?: string) {
    return this.shopService.findAll({ district, status });
  }

  @Get(':id')
  getShopById(@Param('id') id: string) {
    return this.shopService.getShopById(parseInt(id, 10));
  }

  @Post()
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'SUPER_ADMIN', 'TEAM_LEADER')
  createShop(@Body() body: any) {
    return this.shopService.createShop(body);
  }

  @Put(':id')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'SUPER_ADMIN', 'TEAM_LEADER')
  @HttpCode(200)
  updateShop(@Param('id') id: string, @Body() body: any) {
    return this.shopService.updateShop(parseInt(id, 10), body);
  }

  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'SUPER_ADMIN', 'TEAM_LEADER')
  deleteShop(
    @Param('id') id: string,
    @Query('soft') soft?: string,
    @CurrentWorkschdUser() user?: WorkschdAuthUser,
  ) {
    return this.shopService.deleteShop(parseInt(id, 10), {
      soft: soft === 'true',
      actorId: user?.accountId,
    });
  }
}

@Controller('workschd/team/:teamId/shop')
@UseGuards(JwtAuthGuard, WorkschdSubscriptionGuard)
export class ShopNestController {
  constructor(private readonly shopService: ShopService) {}

  @Post()
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'SUPER_ADMIN', 'TEAM_LEADER')
  createShop(@Param('teamId') teamId: string, @Body() body: any) {
    const parsedTeamId = parseInt(teamId, 10);
    if (body?.shopId) {
      return this.shopService.linkTeam(parseInt(String(body.shopId), 10), parsedTeamId);
    }
    const teamIds = Array.isArray(body?.teamIds)
      ? Array.from(new Set([...body.teamIds.map(Number), parsedTeamId]))
      : [parsedTeamId];
    return this.shopService.createShop({ ...body, teamId: parsedTeamId, teamIds });
  }

  @Get()
  getAllShops(@Param('teamId') teamId: string, @Query('district') district?: string) {
    if (district) return this.shopService.findByTeamIdAndDistrict(parseInt(teamId, 10), district);
    return this.shopService.findByTeamId(parseInt(teamId, 10));
  }

  @Get('active')
  getActiveShops(@Param('teamId') teamId: string) {
    return this.shopService.findActiveStoresByTeamId(parseInt(teamId, 10));
  }

  @Get(':id')
  getShopById(@Param('teamId') _teamId: string, @Param('id') id: string) {
    return this.shopService.getShopById(parseInt(id, 10));
  }

  @Put(':id')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'SUPER_ADMIN', 'TEAM_LEADER')
  @HttpCode(200)
  updateShop(@Param('id') id: string, @Body() body: any) {
    return this.shopService.updateShop(parseInt(id, 10), body);
  }

  @Post(':shopId/link')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'SUPER_ADMIN', 'TEAM_LEADER')
  @HttpCode(200)
  linkShopToTeam(@Param('teamId') teamId: string, @Param('shopId') shopId: string) {
    return this.shopService.linkTeam(parseInt(shopId, 10), parseInt(teamId, 10));
  }

  @Delete(':shopId/link')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'SUPER_ADMIN', 'TEAM_LEADER')
  unlinkShopFromTeam(@Param('teamId') teamId: string, @Param('shopId') shopId: string) {
    return this.shopService.unlinkTeam(parseInt(shopId, 10), parseInt(teamId, 10));
  }

  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'SUPER_ADMIN', 'TEAM_LEADER')
  deleteShop(
    @Param('id') id: string,
    @Query('soft') soft?: string,
    @CurrentWorkschdUser() user?: WorkschdAuthUser,
  ) {
    return this.shopService.deleteShop(parseInt(id, 10), {
      soft: soft === 'true',
      actorId: user?.accountId,
    });
  }
}
