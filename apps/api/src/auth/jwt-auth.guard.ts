import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from './auth.decorators.js';
import type { AuthenticatedRequest } from './auth.types.js';
import { verifyAccessToken } from './jwt.util.js';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authHeader = request.header('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'Thiếu hoặc sai định dạng Bearer access token',
      });
    }

    const token = authHeader.slice('Bearer '.length).trim();
    const payload = verifyAccessToken(token);
    if (!payload) {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'Access token không hợp lệ hoặc đã hết hạn',
      });
    }

    // FR-TENANT-006: Block cross-tenant token replay when request targets another resolved tenant.
    if (request.tenantId && !payload.isSuperAdmin && payload.tenantId !== request.tenantId) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Không được phép truy cập chéo dữ liệu cửa hàng khác',
      });
    }

    request.user = payload;
    return true;
  }
}
