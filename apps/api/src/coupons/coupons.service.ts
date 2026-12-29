import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DiscountType } from '@prisma/client';
import { PrismaTenantService } from '../common/prisma-tenant.service.js';
import type { CreateCouponDto, UpdateCouponDto, ValidateCouponDto } from './coupons.dto.js';

export interface CouponValidationResult {
  valid: true;
  couponId: string;
  code: string;
  discountType: DiscountType;
  discountVnd: number;
  finalTotalVnd: number;
  isPublicForAi: boolean;
}

@Injectable()
export class CouponsService {
  constructor(private readonly prismaTenant: PrismaTenantService) {}

  async listMerchantCoupons(tenantId: string) {
    return this.prismaTenant.runInTenant(tenantId, async (tx) => {
      return tx.coupon.findMany({
        orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }],
      });
    });
  }

  async createMerchantCoupon(tenantId: string, dto: CreateCouponDto) {
    if (dto.discountType === DiscountType.PERCENT && dto.discountValue > 100) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Phần trăm giảm giá không được vượt quá 100%.',
      });
    }

    const normalizedCode = dto.code.trim().toUpperCase();
    return this.prismaTenant.runInTenant(tenantId, async (tx) => {
      const existing = await tx.coupon.findUnique({
        where: { tenantId_code: { tenantId, code: normalizedCode } },
        select: { id: true },
      });
      if (existing) {
        throw new ConflictException({
          code: 'SLUG_CONFLICT',
          message: `Mã voucher "${normalizedCode}" đã tồn tại trong cửa hàng này.`,
        });
      }

      return tx.coupon.create({
        data: {
          tenantId,
          code: normalizedCode,
          description: dto.description ?? '',
          discountType: dto.discountType,
          discountValue: dto.discountValue,
          maxDiscountVnd: dto.maxDiscountVnd ?? null,
          minOrderVnd: dto.minOrderVnd ?? 0,
          maxUses: dto.maxUses ?? null,
          startsAt: dto.startsAt ? new Date(dto.startsAt) : new Date(),
          endsAt: dto.endsAt ? new Date(dto.endsAt) : null,
          isPublicForAi: dto.isPublicForAi ?? false,
          isActive: dto.isActive ?? true,
        },
      });
    });
  }

  async updateMerchantCoupon(tenantId: string, couponId: string, dto: UpdateCouponDto) {
    return this.prismaTenant.runInTenant(tenantId, async (tx) => {
      const existing = await tx.coupon.findUnique({
        where: { id: couponId },
      });
      if (!existing) {
        throw new NotFoundException({
          code: 'NOT_FOUND',
          message: 'Không tìm thấy mã voucher cần cập nhật.',
        });
      }

      if (
        existing.discountType === DiscountType.PERCENT &&
        dto.discountValue !== undefined &&
        dto.discountValue > 100
      ) {
        throw new BadRequestException({
          code: 'VALIDATION_ERROR',
          message: 'Phần trăm giảm giá không được vượt quá 100%.',
        });
      }

      return tx.coupon.update({
        where: { id: couponId },
        data: {
          ...(dto.description !== undefined ? { description: dto.description } : {}),
          ...(dto.discountValue !== undefined ? { discountValue: dto.discountValue } : {}),
          ...(dto.maxDiscountVnd !== undefined ? { maxDiscountVnd: dto.maxDiscountVnd } : {}),
          ...(dto.minOrderVnd !== undefined ? { minOrderVnd: dto.minOrderVnd } : {}),
          ...(dto.maxUses !== undefined ? { maxUses: dto.maxUses } : {}),
          ...(dto.endsAt !== undefined ? { endsAt: new Date(dto.endsAt) } : {}),
          ...(dto.isPublicForAi !== undefined ? { isPublicForAi: dto.isPublicForAi } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
      });
    });
  }

  async validateCouponForTenant(
    tenantId: string,
    dto: ValidateCouponDto,
    now = new Date(),
  ): Promise<CouponValidationResult> {
    const normalizedCode = dto.code.trim().toUpperCase();

    return this.prismaTenant.runInTenant(tenantId, async (tx) => {
      const coupon = await tx.coupon.findUnique({
        where: { tenantId_code: { tenantId, code: normalizedCode } },
      });

      if (!coupon || !coupon.isActive) {
        throw new BadRequestException({
          code: 'VALIDATION_ERROR',
          message: `Mã giảm giá "${normalizedCode}" không tồn tại hoặc đã ngừng áp dụng.`,
        });
      }

      if (coupon.startsAt > now || (coupon.endsAt && coupon.endsAt < now)) {
        throw new BadRequestException({
          code: 'VALIDATION_ERROR',
          message: `Mã giảm giá "${normalizedCode}" đã hết hạn hoặc chưa đến thời gian áp dụng.`,
        });
      }

      if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) {
        throw new ConflictException({
          code: 'COUPON_EXHAUSTED',
          message: `Mã giảm giá "${normalizedCode}" đã hết lượt sử dụng.`,
        });
      }

      if (dto.subtotalVnd < coupon.minOrderVnd) {
        throw new BadRequestException({
          code: 'VALIDATION_ERROR',
          message: `Đơn hàng cần tối thiểu ${coupon.minOrderVnd.toLocaleString('vi-VN')} ₫ để áp dụng mã "${normalizedCode}".`,
        });
      }

      let rawDiscount =
        coupon.discountType === DiscountType.PERCENT
          ? Math.floor((dto.subtotalVnd * coupon.discountValue) / 100)
          : coupon.discountValue;

      if (coupon.maxDiscountVnd !== null) {
        rawDiscount = Math.min(rawDiscount, coupon.maxDiscountVnd);
      }

      const discountVnd = Math.min(dto.subtotalVnd, Math.max(0, rawDiscount));

      return {
        valid: true,
        couponId: coupon.id,
        code: coupon.code,
        discountType: coupon.discountType,
        discountVnd,
        finalTotalVnd: Math.max(0, dto.subtotalVnd - discountVnd),
        isPublicForAi: coupon.isPublicForAi,
      };
    });
  }
}
