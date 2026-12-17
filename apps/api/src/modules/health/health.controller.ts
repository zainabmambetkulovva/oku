import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { Public } from '../../common/decorators/public.decorator';
import { ApiOkResponse, ApiServiceUnavailableResponse, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { ConfigService } from '@nestjs/config';
import { Env } from '../../config/env';
import { PrismaService } from '../../prisma/prisma.service';

@ApiTags('health')
@SkipThrottle()
@Public()
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  @Get()
  @ApiOkResponse({ description: 'Приложение и база данных работают' })
  @ApiServiceUnavailableResponse({ description: 'База данных недоступна' })
  async check() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      throw new ServiceUnavailableException('Database is unavailable');
    }

    return {
      status: 'ok',
      database: 'up',
      uptimeSeconds: Math.round(process.uptime()),
      // Что включено — только режимы и «да/нет», без ключей и адресов.
      // mail: log — письма НЕ отправляются, только пишутся в журнал сервера
      services: {
        mail: this.config.get('MAIL_TRANSPORT', { infer: true }),
        payments: this.config.get('PAYMENT_PROVIDER', { infer: true }),
        paymentTestAmountSom: this.config.get('PAYMENT_TEST_AMOUNT_SOM', { infer: true }) || null,
        googleLogin: Boolean(this.config.get('GOOGLE_CLIENT_ID', { infer: true })),
        adminTelegram2fa: Boolean(this.config.get('TELEGRAM_BOT_TOKEN', { infer: true })),
        aiAssistant: Boolean(
          this.config.get('GROQ_API_KEY', { infer: true }) ||
          this.config.get('XAI_API_KEY', { infer: true }) ||
          this.config.get('GEMINI_API_KEY', { infer: true }) ||
          this.config.get('ANTHROPIC_API_KEY', { infer: true }),
        ),
        fileStorage: Boolean(this.config.get('S3_PUBLIC_BUCKET', { infer: true })),
      },
    };
  }
}
