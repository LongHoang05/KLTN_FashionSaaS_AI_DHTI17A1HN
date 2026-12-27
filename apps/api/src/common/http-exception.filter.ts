import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { ApiErrorEnvelope } from '@kltn/contracts/sse-events';
import { randomUUID } from 'node:crypto';
import type { Response } from 'express';
import type { RequestWithCorrelationId } from './correlation-id.middleware.js';

type ErrorCode = ApiErrorEnvelope['error']['code'];

function statusToDefaultCode(status: number): ErrorCode {
  switch (status) {
    case HttpStatus.BAD_REQUEST:
      return 'VALIDATION_ERROR';
    case HttpStatus.UNAUTHORIZED:
      return 'UNAUTHORIZED';
    case HttpStatus.FORBIDDEN:
      return 'FORBIDDEN';
    case HttpStatus.NOT_FOUND:
      return 'NOT_FOUND';
    case HttpStatus.TOO_MANY_REQUESTS:
      return 'RATE_LIMITED';
    default:
      return 'VALIDATION_ERROR';
  }
}

function isDatabaseUnavailableError(exception: unknown): boolean {
  if (!(exception instanceof Error)) {
    return false;
  }
  const name = exception.name ?? '';
  const msg = exception.message ?? '';
  const prismaCode = (exception as { code?: unknown }).code;

  if (name === 'PrismaClientInitializationError') {
    return true;
  }
  if (typeof prismaCode === 'string' && (prismaCode === 'P1001' || prismaCode === 'P1002' || prismaCode === 'P1003')) {
    return true;
  }
  return (
    msg.includes('Environment variable not found: DATABASE_URL') ||
    msg.includes("Can't reach database server") ||
    msg.includes('ECONNREFUSED')
  );
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<RequestWithCorrelationId>();
    const correlationId = request.correlationId ?? randomUUID();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code: ErrorCode = 'VALIDATION_ERROR';
    let message = 'Internal server error';
    let details: Record<string, unknown> | undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      code = statusToDefaultCode(status);
      const res = exception.getResponse();

      if (typeof res === 'string') {
        message = res;
      } else if (typeof res === 'object' && res !== null) {
        const record = res as Record<string, unknown>;
        if (typeof record.code === 'string') {
          code = record.code as ErrorCode;
        }
        if (typeof record.message === 'string') {
          message = record.message;
        } else if (Array.isArray(record.message)) {
          message = record.message.join('; ');
          details = { issues: record.message };
        }
        if (typeof record.details === 'object' && record.details !== null) {
          details = record.details as Record<string, unknown>;
        }
      }
    } else if (isDatabaseUnavailableError(exception)) {
      status = HttpStatus.SERVICE_UNAVAILABLE;
      code = 'VALIDATION_ERROR';
      message =
        'Chưa kết nối được cơ sở dữ liệu PostgreSQL. Hãy khởi chạy PostgreSQL (hoặc Docker Compose trong infra/) và cấu hình DATABASE_URL để lưu cửa hàng.';
      details = { reason: 'DATABASE_UNAVAILABLE' };
    }

    const body: ApiErrorEnvelope = {
      success: false,
      error: {
        code,
        message,
        ...(details ? { details } : {}),
      },
      correlationId,
      timestamp: new Date().toISOString(),
    };

    response.status(status).json(body);
  }
}
