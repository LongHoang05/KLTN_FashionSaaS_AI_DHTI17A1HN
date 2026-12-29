import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedRequest } from '../auth/auth.types.js';
import { PrismaTenantService } from '../common/prisma-tenant.service.js';
import { extractTenantSlugFromRequest } from './tenant-presets.js';

/**
 * Resolves tenant context from X-Tenant-Slug header or Host subdomain (FR-TENANT-004/006),
 * blocks SUSPENDED tenants (403 TENANT_SUSPENDED), and blocks cross-tenant JWT access (403 FORBIDDEN).
 */
@Injectable()
export class TenantContextGuard implements CanActivate {
  constructor(private readonly prismaTenant: PrismaTenantService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const slug = extractTenantSlugFromRequest(
      request.header('x-tenant-slug'),
      request.header('host'),
    );

    if (!slug) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Không xác định được cửa hàng (thiếu X-Tenant-Slug hoặc subdomain)',
      });
    }

    const tenant = await this.prismaTenant.client.tenant.findUnique({ where: { slug } });
    if (!tenant) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: `Cửa hàng "${slug}" không tồn tại`,
      });
    }

    if (tenant.status === 'SUSPENDED') {
      throw new ForbiddenException({
        code: 'TENANT_SUSPENDED',
        message: 'Cửa hàng hiện đang tạm ngưng hoạt động',
      });
    }

    if (tenant.status === 'PROVISIONING') {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Cửa hàng đang chờ quản trị nền tảng xét duyệt kích hoạt',
      });
    }

    if (request.user && !request.user.isSuperAdmin && request.user.tenantId !== tenant.id) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Không được phép truy cập chéo dữ liệu cửa hàng khác',
      });
    }

    request.tenantId = tenant.id;
    request.tenantSlug = tenant.slug;
    return true;
  }
}
