import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { ApiSuccessEnvelope } from '@kltn/contracts/sse-events';
import { randomUUID } from 'node:crypto';
import type { RequestWithCorrelationId } from '../common/correlation-id.middleware.js';
import {
  UpdateMerchantSettingsDto,
  UpdateStaffMemberDto,
  UploadKnowledgeDocDto,
} from './merchant-dashboard.dto.js';
import { MerchantDashboardService } from './merchant-dashboard.service.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function requireTenantUuid(tenantId: string | undefined): string {
  if (!tenantId || !UUID_REGEX.test(tenantId)) {
    throw new BadRequestException({
      code: 'VALIDATION_ERROR',
      message: 'Header X-Tenant-Id phải là UUID hợp lệ.',
    });
  }
  return tenantId;
}

function requireUuidParam(value: string, label: string): string {
  if (!UUID_REGEX.test(value)) {
    throw new BadRequestException({
      code: 'VALIDATION_ERROR',
      message: `Tham số ${label} phải là UUID hợp lệ.`,
    });
  }
  return value;
}

@ApiTags('Merchant Dashboard')
@Controller('merchant')
export class MerchantDashboardController {
  constructor(private readonly dashboardService: MerchantDashboardService) {}

  @Get('dashboard/overview')
  @ApiOperation({ summary: 'KPI doanh thu, đơn PAID, phễu AI & thanh quota 80/100% (SCR-11)' })
  @ApiHeader({ name: 'X-Tenant-Id', required: true })
  async getOverview(
    @Headers('x-tenant-id') tenantIdHeader: string | undefined,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<unknown>> {
    const tenantId = requireTenantUuid(tenantIdHeader);
    const data = await this.dashboardService.getOverview(tenantId);
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }

  @Get('insights')
  @ApiOperation({ summary: 'Danh sách cụm K-Means, Conversion Gap & đề xuất AI (SCR-12)' })
  @ApiHeader({ name: 'X-Tenant-Id', required: true })
  async getInsights(
    @Headers('x-tenant-id') tenantIdHeader: string | undefined,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<unknown>> {
    const tenantId = requireTenantUuid(tenantIdHeader);
    const data = await this.dashboardService.getInsights(tenantId);
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }

  @Post('insights/recompute')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: 'Kích hoạt chạy lại phân tích Time-Decay & K-Means (SCR-12)' })
  @ApiHeader({ name: 'X-Tenant-Id', required: true })
  async recomputeInsights(
    @Headers('x-tenant-id') tenantIdHeader: string | undefined,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<{ queued: true; tenantId: string; status: string }>> {
    const tenantId = requireTenantUuid(tenantIdHeader);
    return {
      success: true,
      data: {
        queued: true,
        tenantId,
        status: 'RECOMPUTE_ACCEPTED',
      },
      correlationId: req.correlationId ?? randomUUID(),
    };
  }

  @Get('settings')
  @ApiOperation({ summary: 'Cấu hình Theme JSONB, VietQR & danh sách tài liệu PDF RAG (SCR-14)' })
  @ApiHeader({ name: 'X-Tenant-Id', required: true })
  async getSettings(
    @Headers('x-tenant-id') tenantIdHeader: string | undefined,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<unknown>> {
    const tenantId = requireTenantUuid(tenantIdHeader);
    const data = await this.dashboardService.getSettings(tenantId);
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }

  @Patch('settings')
  @ApiOperation({ summary: 'Lưu tùy chỉnh Theme JSONB & tài khoản VietQR/SePay (SCR-14)' })
  @ApiHeader({ name: 'X-Tenant-Id', required: true })
  async updateSettings(
    @Headers('x-tenant-id') tenantIdHeader: string | undefined,
    @Headers('x-actor-id') actorId: string | undefined,
    @Body() dto: UpdateMerchantSettingsDto,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<unknown>> {
    const tenantId = requireTenantUuid(tenantIdHeader);
    const data = await this.dashboardService.updateSettings(tenantId, dto, actorId);
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }

  @Post('knowledge')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Tải lên tài liệu PDF/MD tri thức RAG (chặn PDF scan 422) (SCR-14, UC-25)' })
  @ApiHeader({ name: 'X-Tenant-Id', required: true })
  async uploadKnowledge(
    @Headers('x-tenant-id') tenantIdHeader: string | undefined,
    @Headers('x-actor-id') actorId: string | undefined,
    @Body() dto: UploadKnowledgeDocDto,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<unknown>> {
    const tenantId = requireTenantUuid(tenantIdHeader);
    const data = await this.dashboardService.uploadKnowledgeDocument(tenantId, dto, actorId);
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }

  @Delete('knowledge/:id')
  @ApiOperation({ summary: 'Xóa tài liệu tri thức RAG của cửa hàng (SCR-14)' })
  @ApiHeader({ name: 'X-Tenant-Id', required: true })
  async deleteKnowledge(
    @Headers('x-tenant-id') tenantIdHeader: string | undefined,
    @Param('id') rawDocId: string,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<unknown>> {
    const tenantId = requireTenantUuid(tenantIdHeader);
    const docId = requireUuidParam(rawDocId, 'id');
    const data = await this.dashboardService.deleteKnowledgeDocument(tenantId, docId);
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }

  @Get('staff')
  @ApiOperation({ summary: 'Danh sách Admin/Staff & quyền JSONB của cửa hàng (SCR-17, UC-10)' })
  @ApiHeader({ name: 'X-Tenant-Id', required: true })
  async listStaff(
    @Headers('x-tenant-id') tenantIdHeader: string | undefined,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<unknown>> {
    const tenantId = requireTenantUuid(tenantIdHeader);
    const data = await this.dashboardService.listStaffMembers(tenantId);
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }

  @Patch('staff/:memberId')
  @ApiOperation({ summary: 'Cập nhật quyền JSONB hoặc trạng thái hoạt động của Staff (SCR-17)' })
  @ApiHeader({ name: 'X-Tenant-Id', required: true })
  async updateStaff(
    @Headers('x-tenant-id') tenantIdHeader: string | undefined,
    @Param('memberId') rawMemberId: string,
    @Body() dto: UpdateStaffMemberDto,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<unknown>> {
    const tenantId = requireTenantUuid(tenantIdHeader);
    const memberId = requireUuidParam(rawMemberId, 'memberId');
    const data = await this.dashboardService.updateStaffMember(tenantId, memberId, dto);
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }
}
