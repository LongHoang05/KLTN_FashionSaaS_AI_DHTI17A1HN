import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { ApiSuccessEnvelope } from '@kltn/contracts/sse-events';
import { randomUUID } from 'node:crypto';
import type { Response } from 'express';
import { CurrentUser } from './auth.decorators.js';
import { AuthService } from './auth.service.js';
import type {
  AuthenticatedRequest,
  JwtUserPayload,
  PublicUserProfile,
} from './auth.types.js';
import { LoginDto, RegisterCustomerDto, UpdateProfileDto } from './dto/auth.dto.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import {
  REFRESH_COOKIE_NAME,
  buildClearRefreshCookieHeader,
  buildRefreshCookieHeader,
  parseCookieValue,
} from './jwt.util.js';

interface PublicAuthData {
  accessToken: string;
  expiresIn: number;
  user: PublicUserProfile;
}

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @ApiHeader({ name: 'X-Tenant-Slug', required: true, example: 'urban-basic' })
  @ApiOperation({ summary: 'Đăng ký tài khoản Customer trong Tenant ngữ cảnh (UC-01)' })
  async register(
    @Body() dto: RegisterCustomerDto,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ApiSuccessEnvelope<PublicAuthData>> {
    const session = await this.authService.registerCustomer(
      req.header('x-tenant-slug'),
      dto,
      { userAgent: req.header('user-agent'), ipAddress: req.ip },
    );
    res.setHeader('Set-Cookie', buildRefreshCookieHeader(session.refreshToken));
    return {
      success: true,
      data: {
        accessToken: session.accessToken,
        expiresIn: session.expiresIn,
        user: session.user,
      },
      correlationId: req.correlationId ?? randomUUID(),
    };
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiHeader({ name: 'X-Tenant-Slug', required: false, example: 'urban-basic' })
  @ApiOperation({ summary: 'Đăng nhập cấp Access JWT (15p) + Refresh HttpOnly cookie (7d) (UC-02)' })
  async login(
    @Body() dto: LoginDto,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ApiSuccessEnvelope<PublicAuthData>> {
    const session = await this.authService.login(req.header('x-tenant-slug'), dto, {
      userAgent: req.header('user-agent'),
      ipAddress: req.ip,
    });
    res.setHeader('Set-Cookie', buildRefreshCookieHeader(session.refreshToken));
    return {
      success: true,
      data: {
        accessToken: session.accessToken,
        expiresIn: session.expiresIn,
        user: session.user,
      },
      correlationId: req.correlationId ?? randomUUID(),
    };
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiHeader({ name: 'X-Tenant-Slug', required: false, example: 'urban-basic' })
  @ApiOperation({ summary: 'Làm mới Access JWT bằng Refresh Token rotation (UC-03)' })
  async refresh(
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ApiSuccessEnvelope<PublicAuthData>> {
    const rawRefresh = parseCookieValue(req.header('cookie'), REFRESH_COOKIE_NAME);
    const session = await this.authService.refresh(rawRefresh, req.header('x-tenant-slug'), {
      userAgent: req.header('user-agent'),
      ipAddress: req.ip,
    });
    res.setHeader('Set-Cookie', buildRefreshCookieHeader(session.refreshToken));
    return {
      success: true,
      data: {
        accessToken: session.accessToken,
        expiresIn: session.expiresIn,
        user: session.user,
      },
      correlationId: req.correlationId ?? randomUUID(),
    };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Thu hồi Refresh Token & xóa cookie (UC-03)' })
  async logout(
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ApiSuccessEnvelope<{ loggedOut: true }>> {
    const rawRefresh = parseCookieValue(req.header('cookie'), REFRESH_COOKIE_NAME);
    const data = await this.authService.logout(rawRefresh);
    res.setHeader('Set-Cookie', buildClearRefreshCookieHeader());
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Xem hồ sơ tài khoản hiện tại (UC-04)' })
  async getMe(
    @CurrentUser() user: JwtUserPayload,
    @Req() req: AuthenticatedRequest,
  ): Promise<ApiSuccessEnvelope<PublicUserProfile>> {
    const profile = await this.authService.getProfile(user.sub, user.role, user.tenantId);
    return {
      success: true,
      data: profile,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }

  @Patch('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Cập nhật hồ sơ tài khoản cá nhân (UC-04)' })
  async updateMe(
    @CurrentUser() user: JwtUserPayload,
    @Body() dto: UpdateProfileDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<ApiSuccessEnvelope<PublicUserProfile>> {
    const profile = await this.authService.updateProfile(user.sub, user.role, user.tenantId, dto);
    return {
      success: true,
      data: profile,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }
}
