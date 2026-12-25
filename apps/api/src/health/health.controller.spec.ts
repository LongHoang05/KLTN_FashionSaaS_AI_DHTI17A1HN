import { describe, expect, it } from 'vitest';
import { HealthController } from './health.controller.js';
import type { RequestWithCorrelationId } from '../common/correlation-id.middleware.js';

describe('HealthController', () => {
  it('returns ApiSuccessEnvelope with correlationId', () => {
    const controller = new HealthController();
    const res = controller.getHealth({ correlationId: 'corr-123' } as RequestWithCorrelationId);
    expect(res.success).toBe(true);
    expect(res.data.status).toBe('ok');
    expect(res.correlationId).toBe('corr-123');
  });
});
