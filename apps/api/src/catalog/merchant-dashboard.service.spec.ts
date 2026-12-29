import { UnprocessableEntityException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaTenantService } from '../common/prisma-tenant.service.js';
import { MerchantDashboardService } from './merchant-dashboard.service.js';

describe('MerchantDashboardService', () => {
  const tenantId = 'aaaaaaaa-0000-0000-0000-000000000001';

  it('rejects scanned PDF with empty extracted text (HTTP 422 PDF_SCAN_UNSUPPORTED)', async () => {
    const runInTenant = vi.fn();
    const service = new MerchantDashboardService({ runInTenant } as unknown as PrismaTenantService);

    await expect(
      service.uploadKnowledgeDocument(tenantId, {
        fileName: 'scan_only.pdf',
        mimeType: 'application/pdf',
        extractedText: '   ',
      }),
    ).rejects.toThrow(UnprocessableEntityException);
    expect(runInTenant).not.toHaveBeenCalled();
  });

  it('chunks valid text PDF into knowledge_documents & knowledge_chunks inside runInTenant', async () => {
    const docCreate = vi.fn().mockResolvedValue({
      id: 'doc-1',
      fileName: 'chinh_sach_doi_size.pdf',
      chunkCount: 1,
      status: 'READY',
    });
    const chunkCreateMany = vi.fn().mockResolvedValue({ count: 1 });
    const runInTenant = vi.fn(async (_tid: string, fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        knowledgeDocument: { create: docCreate },
        knowledgeChunk: { createMany: chunkCreateMany },
      }),
    );

    const service = new MerchantDashboardService({ runInTenant } as unknown as PrismaTenantService);
    const result = await service.uploadKnowledgeDocument(tenantId, {
      fileName: 'chinh_sach_doi_size.pdf',
      mimeType: 'application/pdf',
      pageCount: 2,
      extractedText:
        'Chính sách đổi size miễn phí trong 7 ngày tại Urban Basic cho mọi đơn hàng nguyên tem mác.',
    });

    expect(runInTenant).toHaveBeenCalledWith(tenantId, expect.any(Function));
    expect(result.status).toBe('READY');
    expect(chunkCreateMany).toHaveBeenCalledTimes(1);
  });
});
