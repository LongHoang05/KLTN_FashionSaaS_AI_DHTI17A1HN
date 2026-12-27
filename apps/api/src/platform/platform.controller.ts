import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { ApiSuccessEnvelope } from '@kltn/contracts/sse-events';
import { CurrentUser, Roles } from '../auth/auth.decorators.js';
import type { JwtUserPayload } from '../auth/auth.types.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import type { RequestWithCorrelationId } from '../common/correlation-id.middleware.js';
import {
  CreateTenantByAdminDto,
  QueryAiUsageLogsDto,
  QueryTenantsDto,
  UpdateTenantPlanDto,
  UpdateTenantStatusDto,
} from './dto/platform.dto.js';
import { PlatformService } from './platform.service.js';

@ApiTags('Super Admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('SUPER_ADMIN')
@Controller('super-admin')
export class PlatformController {
  constructor(private readonly platformService: PlatformService) {}

  @Get('overview')
  @ApiOperation({ summary: 'Tổng quan nền tảng, Redis VTON, VRAM & tỷ lệ lỗi AI (SCR-18)' })
  async getOverview(
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<Awaited<ReturnType<PlatformService['getOverview']>>>> {
    const data = await this.platformService.getOverview();
    return { success: true, data, correlationId: req.correlationId ?? '' };
  }

  @Get('tenants')
  @ApiOperation({ summary: 'Danh sách Tenant, mức dùng compute/VRAM & trạng thái (SCR-19)' })
  async listTenants(
    @Query() query: QueryTenantsDto,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<Awaited<ReturnType<PlatformService['listTenants']>>>> {
    const data = await this.platformService.listTenants(query);
    return { success: true, data, correlationId: req.correlationId ?? '' };
  }

  @Post('tenants')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Super Admin tạo trực tiếp cửa hàng ACTIVE & cấp tài khoản chủ shop' })
  async createTenantDirect(
    @Body() dto: CreateTenantByAdminDto,
    @CurrentUser() user: JwtUserPayload,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<Awaited<ReturnType<PlatformService['createTenantDirect']>>>> {
    const data = await this.platformService.createTenantDirect(dto, user);
    return { success: true, data, correlationId: req.correlationId ?? '' };
  }

  @Patch('tenants/:id/status')
  @ApiOperation({ summary: 'Tạm khóa (SUSPENDED) hoặc kích hoạt Tenant — bắt buộc nhập lý do (UC-08)' })
  async updateTenantStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTenantStatusDto,
    @CurrentUser() user: JwtUserPayload,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<Awaited<ReturnType<PlatformService['updateTenantStatus']>>>> {
    const data = await this.platformService.updateTenantStatus(id, dto, user);
    return { success: true, data, correlationId: req.correlationId ?? '' };
  }

  @Patch('tenants/:id/plan')
  @ApiOperation({ summary: 'Cập nhật gói thuê bao FREE / PRO & hạn mức GPU cho Tenant (UC-08)' })
  async updateTenantPlan(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTenantPlanDto,
    @CurrentUser() user: JwtUserPayload,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<Awaited<ReturnType<PlatformService['updateTenantPlan']>>>> {
    const data = await this.platformService.updateTenantPlan(id, dto, user);
    return { success: true, data, correlationId: req.correlationId ?? '' };
  }

  @Get('ai-usage-logs')
  @ApiOperation({ summary: 'Truy vấn bảng ai_usage_logs duy nhất (0 cột chi phí USD) (SCR-20)' })
  async listAiUsageLogs(
    @Query() query: QueryAiUsageLogsDto,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<Awaited<ReturnType<PlatformService['listAiUsageLogs']>>>> {
    const data = await this.platformService.listAiUsageLogs(query);
    return { success: true, data, correlationId: req.correlationId ?? '' };
  }

  @Get('audit-logs')
  @ApiOperation({ summary: 'Truy vấn audit_logs hệ thống cho Super Admin (SCR-20)' })
  async listAuditLogs(
    @Query('tenantId') tenantId: string | undefined,
    @Query('limit') limit: string | undefined,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<Awaited<ReturnType<PlatformService['listAuditLogs']>>>> {
    const parsedLimit = limit ? Number(limit) : 50;
    const data = await this.platformService.listAuditLogs(
      tenantId,
      Number.isFinite(parsedLimit) ? parsedLimit : 50,
    );
    return { success: true, data, correlationId: req.correlationId ?? '' };
  }
}
