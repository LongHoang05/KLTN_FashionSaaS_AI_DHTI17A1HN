import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import express from 'express';
import { AppModule } from './app.module.js';
import { HttpExceptionFilter } from './common/http-exception.filter.js';

async function bootstrap(): Promise<void> {
  // Disable default bodyParser so /api/v1/webhooks/sepay receives intact raw Buffer for HMAC-SHA256.
  const app = await NestFactory.create(AppModule, { bodyParser: false });

  app.use('/api/v1/webhooks/sepay', express.raw({ type: 'application/json', limit: '1mb' }));
  app.use((req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (req.originalUrl.startsWith('/api/v1/webhooks/sepay')) {
      next();
      return;
    }
    express.json({ limit: '2mb' })(req, res, next);
  });
  app.use((req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (req.originalUrl.startsWith('/api/v1/webhooks/sepay')) {
      next();
      return;
    }
    express.urlencoded({ extended: true, limit: '2mb' })(req, res, next);
  });

  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());

  const swaggerConfig = new DocumentBuilder()
    .setTitle('SaaS Thời Trang Multi-Tenant + AI Tự Host API')
    .setDescription('Public API contract synced with packages/contracts/openapi-public.yaml')
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  const port = Number(process.env.PORT ?? 4000);
  await app.listen(port);
}

void bootstrap();
