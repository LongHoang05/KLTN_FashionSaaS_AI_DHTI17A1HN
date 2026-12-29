import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { ApiSuccessEnvelope } from '@kltn/contracts/sse-events';
import { randomUUID } from 'node:crypto';
import type { AuthenticatedRequest } from '../auth/auth.types.js';
import { RegisterShopDto } from './dto/register-shop.dto.js';
import { TenantsService, type PublicTenantConfig } from './tenants.service.js';

interface RegisterShopResponseData {
  tenant: PublicTenantConfig;
  pendingApproval: boolean;
  owner: {
    id: string;
    email: string;
    fullName: string;
  };
}

@ApiTags('Tenants')
@Controller('tenants')
export class TenantsController {
  constructor(private readonly tenantsService: TenantsService) {}

  @Get('check-slug')
  @ApiQuery({ name: 'slug', required: true, example: 'urban-basic' })
  @ApiOperation({ summary: 'Kiểm tra tính khả dụng của slug cửa hàng realtime (SCR-01)' })
  async checkSlug(
    @Query('slug') slug: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<
    ApiSuccessEnvelope<{
      slug: string;
      available: boolean;
      reason?: string;
      suggestions: string[];
    }>
  > {
    const data = await this.tenantsService.checkSlug(slug ?? '');
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Gửi yêu cầu mở cửa hàng (trạng thái PROVISIONING — chờ Super Admin duyệt kích hoạt)',
  })
  async registerShop(
    @Body() dto: RegisterShopDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<ApiSuccessEnvelope<RegisterShopResponseData>> {
    const result = await this.tenantsService.registerShop(dto, {
      userAgent: req.header('user-agent'),
      ipAddress: req.ip,
    });
    return {
      success: true,
      data: {
        tenant: result.tenant,
        pendingApproval: result.pendingApproval,
        owner: result.owner,
      },
      correlationId: req.correlationId ?? randomUUID(),
    };
  }

  @Get('current/config')
  @ApiHeader({ name: 'X-Tenant-Slug', required: false, example: 'urban-basic' })
  @ApiOperation({
    summary: 'Lấy Theme JSONB, tên shop & cấu hình công khai cho Storefront (SCR-03)',
  })
  async getCurrentConfig(
    @Req() req: AuthenticatedRequest,
  ): Promise<ApiSuccessEnvelope<PublicTenantConfig>> {
    const data = await this.tenantsService.getCurrentConfig(
      req.header('x-tenant-slug'),
      req.header('host'),
    );
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }
}
