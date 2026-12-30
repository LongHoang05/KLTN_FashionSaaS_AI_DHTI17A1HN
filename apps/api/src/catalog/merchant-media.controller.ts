import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { ApiSuccessEnvelope } from '@kltn/contracts/sse-events';
import type { Response } from 'express';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { RequestWithCorrelationId } from '../common/correlation-id.middleware.js';
import { UploadCatalogMediaDto } from './catalog.dto.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SAFE_FILENAME_REGEX = /^[0-9a-f-]{36}\.(jpg|jpeg|png|webp)$/i;
const DATA_URL_REGEX = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/i;
const MAX_IMAGE_BYTES = 1_500_000;

const EXT_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

function getMediaRootDir(): string {
  return resolve(process.env.MEDIA_UPLOAD_DIR ?? join(tmpdir(), 'kltn-fashion-media'));
}

function assertTenantUuid(tenantId: string | undefined): string {
  if (!tenantId || !UUID_REGEX.test(tenantId)) {
    throw new BadRequestException({
      code: 'VALIDATION_ERROR',
      message: 'Header X-Tenant-Id phải là UUID hợp lệ.',
    });
  }
  return tenantId;
}

@ApiTags('Merchant Dashboard')
@Controller('merchant/media')
export class MerchantMediaController {
  @Post('upload')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Tải ảnh sản phẩm từ máy tính (kéo-thả) và trả về URL phục vụ (SCR-13)' })
  @ApiHeader({ name: 'X-Tenant-Id', required: true })
  async uploadCatalogImage(
    @Headers('x-tenant-id') tenantIdHeader: string | undefined,
    @Body() dto: UploadCatalogMediaDto,
    @Req() req: RequestWithCorrelationId,
  ): Promise<
    ApiSuccessEnvelope<{
      url: string;
      fileName: string;
      mimeType: string;
      fileSizeKb: number;
    }>
  > {
    const tenantId = assertTenantUuid(tenantIdHeader);
    const match = DATA_URL_REGEX.exec(dto.dataUrl.trim());
    if (!match) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Chỉ hỗ trợ ảnh định dạng JPG, PNG hoặc WebP.',
      });
    }

    const rawSubtype = match[1]!.toLowerCase();
    const ext = rawSubtype === 'jpeg' ? 'jpg' : rawSubtype;
    const base64Payload = match[2]!;
    const buffer = Buffer.from(base64Payload, 'base64');

    if (buffer.byteLength === 0 || buffer.byteLength > MAX_IMAGE_BYTES) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Kích thước ảnh sau khi nén phải lớn hơn 0 và nhỏ hơn 1.5 MB.',
      });
    }

    const fileName = `${randomUUID()}.${ext}`;
    const tenantDir = join(getMediaRootDir(), tenantId);
    await mkdir(tenantDir, { recursive: true });
    await writeFile(join(tenantDir, fileName), buffer);

    return {
      success: true,
      data: {
        url: `/api/v1/media/catalog/${tenantId}/${fileName}`,
        fileName,
        mimeType: EXT_TO_MIME[ext] ?? 'image/webp',
        fileSizeKb: Math.max(1, Math.round(buffer.byteLength / 1024)),
      },
      correlationId: req.correlationId ?? randomUUID(),
    };
  }
}

@ApiTags('Storefront')
@Controller('media/catalog')
export class PublicCatalogMediaController {
  @Get(':tenantId/:fileName')
  @ApiOperation({ summary: 'Phục vụ ảnh sản phẩm đã tải lên theo tenant' })
  async serveCatalogImage(
    @Param('tenantId') tenantId: string,
    @Param('fileName') fileName: string,
    @Res() res: Response,
  ): Promise<void> {
    if (!UUID_REGEX.test(tenantId) || !SAFE_FILENAME_REGEX.test(fileName)) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Đường dẫn ảnh không hợp lệ.',
      });
    }

    const filePath = join(getMediaRootDir(), tenantId, fileName);
    try {
      const data = await readFile(filePath);
      const ext = fileName.split('.').pop()?.toLowerCase() ?? 'webp';
      res.setHeader('Content-Type', EXT_TO_MIME[ext] ?? 'application/octet-stream');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.send(data);
    } catch {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Không tìm thấy ảnh sản phẩm.',
      });
    }
  }
}
