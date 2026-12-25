import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { ApiSuccessEnvelope } from '@kltn/contracts/sse-events';
import { randomUUID } from 'node:crypto';
import type { Response } from 'express';
import type { AuthenticatedRequest, PublicUserProfile } from '../auth/auth.types.js';
import { buildRefreshCookieHeader } from '../auth/jwt.util.js';
import { RegisterShopDto } from './dto/register-shop.dto.js';
import { TenantsService, type PublicTenantConfig } from './tenants.service.js';

interface RegisterShopResponseData {
  tenant: PublicTenantConfig;
  accessToken: string;
  expiresIn: number;
  user: PublicUserProfile;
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
    summary: 'Đăng ký mở cửa hàng & khởi tạo Tenant nguyên tử + seed RLS (UC-05)',
  })
  async registerShop(
    @Body() dto: RegisterShopDto,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ApiSuccessEnvelope<RegisterShopResponseData>> {
    const result = await this.tenantsService.registerShop(dto, {
      userAgent: req.header('user-agent'),
      ipAddress: req.ip,
    });
    res.setHeader('Set-Cookie', buildRefreshCookieHeader(result.session.refreshToken));
    return {
      success: true,
      data: {
        tenant: result.tenant,
        accessToken: result.session.accessToken,
        expiresIn: result.session.expiresIn,
        user: result.session.user,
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
