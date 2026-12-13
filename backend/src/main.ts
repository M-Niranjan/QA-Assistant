import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { SanitizedHttpExceptionFilter } from './common/filters/http-exception.filter';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';

async function bootstrap(): Promise<void> {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  const port = configService.get<number>('port') ?? 3001;
  const host = configService.get<string>('host') ?? '127.0.0.1';
  const allowedOrigins = configService.get<string[]>('allowedOrigins') ?? [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ];

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  app.enableCors({
    origin: (origin, callback) => {
      if (!origin) {
        callback(null, true);
        return;
      }
      if (allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error(`Origin '${origin}' is not allowed by HardwareIQ CORS policy.`), false);
    },
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-hardwareiq-key'],
    credentials: false,
  });

  app.setGlobalPrefix('api');
  app.useGlobalFilters(new SanitizedHttpExceptionFilter());
  app.useGlobalInterceptors(new LoggingInterceptor());

  const swaggerConfig = new DocumentBuilder()
    .setTitle('HardwareIQ AI API')
    .setDescription(
      'Secure local hardware inspection and AI tool-calling orchestration API for Linux laptops.',
    )
    .setVersion('1.0.0')
    .addBearerAuth()
    .addApiKey({ type: 'apiKey', name: 'x-hardwareiq-key', in: 'header' }, 'local-api-key')
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  await app.listen(port, host);
  logger.log(`HardwareIQ AI backend listening on http://${host}:${port}/api`);
  logger.log(`Swagger documentation available at http://${host}:${port}/api/docs`);
}

bootstrap();
