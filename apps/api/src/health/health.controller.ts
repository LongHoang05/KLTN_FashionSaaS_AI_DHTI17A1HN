import { Controller, Get, Req } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { ApiSuccessEnvelope } from '@kltn/contracts/sse-events';
import { randomUUID } from 'node:crypto';
import type { RequestWithCorrelationId } from '../common/correlation-id.middleware.js';

export interface HealthPayload {
  status: 'ok';
  service: 'api';
  timestamp: string;
}

@ApiTags('Health')
@Controller('health')
export class HealthController {
  @Get()
  @ApiOperation({ summary: 'Health check stub (DOC-10 GET /api/v1/health)' })
  getHealth(@Req() req: RequestWithCorrelationId): ApiSuccessEnvelope<HealthPayload> {
    return {
      success: true,
      data: {
        status: 'ok',
        service: 'api',
        timestamp: new Date().toISOString(),
      },
      correlationId: req.correlationId ?? randomUUID(),
    };
  }
}
