import { Body, Controller, Headers, HttpCode, HttpStatus, Post, Query, Req } from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { ApiSuccessEnvelope } from '@kltn/contracts/sse-events';
import { randomUUID } from 'node:crypto';
import type { RequestWithCorrelationId } from '../common/correlation-id.middleware.js';
import { CreateConsentDto } from './store.dto.js';
import { type ConsentRecordResult, StoreService } from './store.service.js';

@ApiTags('Behavior & Consent')
@Controller('consents')
export class ConsentsController {
  constructor(private readonly storeService: StoreService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Ghi nhận Consent điện tử vào consent_logs (Luật 91/2025/QH15)' })
  @ApiHeader({ name: 'X-Tenant-Slug', required: false, example: 'urban-basic' })
  async recordConsent(
    @Headers('x-tenant-slug') headerSlug: string | undefined,
    @Query('slug') querySlug: string | undefined,
    @Headers('x-user-id') userId: string | undefined,
    @Body() dto: CreateConsentDto,
    @Req() req: RequestWithCorrelationId,
  ): Promise<ApiSuccessEnvelope<ConsentRecordResult>> {
    const data = await this.storeService.recordConsent(headerSlug ?? querySlug, dto, {
      userId,
      ip: req.ip,
    });
    return {
      success: true,
      data,
      correlationId: req.correlationId ?? randomUUID(),
    };
  }
}
