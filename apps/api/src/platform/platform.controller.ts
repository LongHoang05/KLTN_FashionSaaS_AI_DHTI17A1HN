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
  CancelVtonJobDto,
  CreateTenantByAdminDto,
  QueryAiUsageLogsDto,
  QueryTenantsDto,
  RenewSubscriptionDto,
  ResetOwnerPasswordDto,
  UpdatePlanDto,
  UpdateTenantPlanDto,
  UpdateTenantStatusDto,
  UpdateTenantThemeDto,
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

  @Get('plans')
  @ApiOperation({ summary: 'Danh sách gói thuê bao FREE/PRO và định mức tài nguyên' })
  async listPlans(
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<Awaited<ReturnType<PlatformService['listPlans']>>>> {
    const data = await this.platformService.listPlans();
    return { success: true, data, correlationId: req.correlationId ?? '' };
  }

  @Patch('plans/:id')
  @ApiOperation({ summary: 'Cập nhật định mức gói thuê bao & ghi audit_logs' })
  async updatePlan(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePlanDto,
    @CurrentUser() user: JwtUserPayload,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<Awaited<ReturnType<PlatformService['updatePlan']>>>> {
    const data = await this.platformService.updatePlan(id, dto, user);
    return { success: true, data, correlationId: req.correlationId ?? '' };
  }

  @Get('vton-jobs')
  @ApiOperation({ summary: 'Danh sách hàng đợi GPU FASHN VTON v1.5 toàn nền tảng' })
  async listVtonJobs(
    @Query('status') status: string | undefined,
    @Query('limit') limit: string | undefined,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<Awaited<ReturnType<PlatformService['listVtonJobs']>>>> {
    const parsedLimit = limit ? Number(limit) : 50;
    const data = await this.platformService.listVtonJobs(
      status,
      Number.isFinite(parsedLimit) ? parsedLimit : 50,
    );
    return { success: true, data, correlationId: req.correlationId ?? '' };
  }

  @Post('vton-jobs/:id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Hủy job VTON bị treo & hoàn lại 1 lượt quota cho cửa hàng' })
  async cancelVtonJob(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelVtonJobDto,
    @CurrentUser() user: JwtUserPayload,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<Awaited<ReturnType<PlatformService['cancelVtonJob']>>>> {
    const data = await this.platformService.cancelVtonJob(id, dto, user);
    return { success: true, data, correlationId: req.correlationId ?? '' };
  }

  @Get('tenants/:id/detail')
  @ApiOperation({ summary: 'Xem chi tiết tổng hợp tài nguyên, VietQR & audit của 1 cửa hàng' })
  async getTenantDetail(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<Awaited<ReturnType<PlatformService['getTenantDetail']>>>> {
    const data = await this.platformService.getTenantDetail(id);
    return { success: true, data, correlationId: req.correlationId ?? '' };
  }

  @Post('tenants/:id/reset-owner-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cấp lại mật khẩu tạm cho chủ cửa hàng & thu hồi phiên cũ' })
  async resetTenantOwnerPassword(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResetOwnerPasswordDto,
    @CurrentUser() user: JwtUserPayload,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<Awaited<ReturnType<PlatformService['resetTenantOwnerPassword']>>>> {
    const data = await this.platformService.resetTenantOwnerPassword(id, dto, user);
    return { success: true, data, correlationId: req.correlationId ?? '' };
  }

  @Post('tenants/:id/renew')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Gia hạn hợp đồng thuê bao SaaS (+1/3/6/12 tháng) & ghi audit_logs' })
  async renewTenantSubscription(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RenewSubscriptionDto,
    @CurrentUser() user: JwtUserPayload,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<Awaited<ReturnType<PlatformService['renewTenantSubscription']>>>> {
    const data = await this.platformService.renewTenantSubscription(id, dto, user);
    return { success: true, data, correlationId: req.correlationId ?? '' };
  }

  @Patch('tenants/:id/theme')
  @ApiOperation({
    summary: 'Hỗ trợ chỉnh cấu hình giao diện theme_config JSONB cho 1 cửa hàng & ghi audit_logs',
  })
  async updateTenantTheme(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTenantThemeDto,
    @CurrentUser() user: JwtUserPayload,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<Awaited<ReturnType<PlatformService['updateTenantTheme']>>>> {
    const data = await this.platformService.updateTenantTheme(id, dto, user);
    return { success: true, data, correlationId: req.correlationId ?? '' };
  }
}
