import { BadGatewayException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import type { Request } from 'express';
import { Env } from '../../../config/env';
import {
  CreatePaymentInput,
  CreatedPayment,
  type PaymentEventStatus,
  PaymentProvider,
  VerifiedPaymentEvent,
} from './payment-provider';
import { isReadableKey, pemFromEnv, signRequest, verifyRequest } from './request-signer';

export const FINIK_HOSTS = {
  beta: 'beta.api.acquiring.averspay.kg',
  prod: 'api.acquiring.averspay.kg',
} as const;
export const FINIK_PAYMENT_PATH = '/v1/payment';
export const FINIK_WEBHOOK_PATH = '/api/v1/payments/webhooks/finik';
const FINIK_TIMEOUT_MS = 15_000;
const FINIK_VARIANTS = ['base', 'plain', 'names', 'top', 'full'] as const;
type FinikVariant = (typeof FINIK_VARIANTS)[number];

const STATUS_MAP: Record<string, PaymentEventStatus> = {
  SUCCEEDED: 'SUCCEEDED',
  FAILED: 'FAILED',
  CANCELED: 'CANCELLED',
  CANCELLED: 'CANCELLED',
  REFUNDED: 'REFUNDED',
};

/**
 * Finik (Кыргызстан): оплата через приложение-кошелёк или QR.
 *
 * Формат запросов и вебхуков собран по библиотеке подписи разработчиков Finik
 * (@mancho.devs/authorizer) и открытым интеграциям. Перед запуском его нужно
 * сверить с официальной документацией Finik и проверить оплатой в beta-среде
 * (см. docs/payments-finik.md).
 */
@Injectable()
export class FinikPaymentProvider implements PaymentProvider {
  readonly name = 'finik';
  private readonly logger = new Logger(FinikPaymentProvider.name);

  private readonly host: string;
  private readonly apiKey: string;
  private readonly accountId: string;
  private readonly privateKey: string;
  private readonly publicKey: string;
  private readonly webhookUrl: string;
  private readonly webhookHost: string;

  constructor(config: ConfigService<Env, true>) {
    this.host = FINIK_HOSTS[config.get('FINIK_ENV', { infer: true })];
    this.apiKey = config.get('FINIK_API_KEY', { infer: true }) ?? '';
    this.accountId = config.get('FINIK_ACCOUNT_ID', { infer: true }) ?? '';
    this.privateKey = readableKey(config.get('FINIK_PRIVATE_KEY', { infer: true }), 'private');
    this.publicKey = readableKey(config.get('FINIK_PUBLIC_KEY', { infer: true }), 'public');

    const missing = this.missingKeys();
    if (missing.length > 0) {
      this.logger.error(
        `Finik keys are missing or unreadable: ${missing.join(', ')} — online payment is off`,
      );
    }

    const apiUrl = new URL(config.get('API_PUBLIC_URL', { infer: true }));
    this.webhookUrl = new URL(FINIK_WEBHOOK_PATH, apiUrl).toString();
    this.webhookHost = config.get('FINIK_WEBHOOK_HOST', { infer: true }) ?? apiUrl.host;
  }

  /** Переменные Finik, которых нет или которые не удалось прочитать. */
  private missingKeys(): string[] {
    return [
      ['FINIK_API_KEY', this.apiKey],
      ['FINIK_ACCOUNT_ID', this.accountId],
      ['FINIK_PRIVATE_KEY', this.privateKey],
      ['FINIK_PUBLIC_KEY', this.publicKey],
    ]
      .filter(([, value]) => !value)
      .map(([name]) => name);
  }

  /** Один запрос к Finik: подпись, отправка, разбор ответа. */
  private async request(
    input: CreatePaymentInput,
    variant: FinikVariant = 'base',
  ): Promise<{
    status: number;
    location: string | null;
    data: Record<string, unknown>;
    text: string;
  }> {
    const body = {
      // Finik принимает сумму в сомах
      Amount: input.amount / 100,
      CardType: 'FINIK_QR',
      PaymentId: input.paymentId,
      RedirectUrl: input.returnUrl,
      Data: {
        accountId: this.accountId,
        // Боевая среда Finik требует поле name (ответ 400: "name" not provided in the payment data)
        name: `OKU24 ${input.orderNumber}`,
        name_en: `OKU_24 order ${input.orderNumber}`,
        webhookUrl: this.webhookUrl,
        description: `OKU24 ${input.orderNumber}`,
        // Каждое дополнительное поле должно иметь name — без него Finik отвечает
        // 400 "name" not provided in the payment data
        additionalData: [
          { fieldId: 'paymentId', name: 'Payment ID', isHidden: true, value: input.paymentId },
          {
            fieldId: 'orderNumber',
            name: 'Order number',
            isHidden: true,
            value: input.orderNumber,
          },
        ] as Array<Record<string, unknown>> | undefined,
      },
    };
    // Без дополнительных полей: заказ всё равно находится по PaymentId (fields.paymentId)
    if (variant === 'plain') {
      delete body.Data.additionalData;
    }
    // Запасные варианты названия платежа: Finik в разных средах просит его в разных полях
    if (variant === 'names') {
      Object.assign(body.Data, {
        name_ru: `OKU24 заказ ${input.orderNumber}`,
        name_ky: `OKU24 буйрутма ${input.orderNumber}`,
        description: `OKU24 ${input.orderNumber}`,
      });
    }
    if (variant === 'full') {
      // Все известные названия полей сразу: snake_case из описания REST API,
      // camelCase из SDK Finik, код вида деятельности и номер запроса
      Object.assign(body.Data, {
        name: `OKU24 ${input.orderNumber}`,
        nameEn: `OKU_24 order ${input.orderNumber}`,
        name_ru: `OKU24 заказ ${input.orderNumber}`,
        name_ky: `OKU24 буйрутма ${input.orderNumber}`,
        description: `OKU24 ${input.orderNumber}`,
        merchantCategoryCode: '0742',
        requestId: input.paymentId,
        callbackUrl: this.webhookUrl,
      });
    }
    if (variant === 'top') {
      Object.assign(body, {
        Name: `OKU24 ${input.orderNumber}`,
        name: `OKU24 ${input.orderNumber}`,
      });
    }
    const headers = {
      Host: this.host,
      'x-api-key': this.apiKey,
      'x-api-timestamp': String(Date.now()),
    };
    const signature = signRequest(
      { method: 'POST', path: FINIK_PAYMENT_PATH, headers, body },
      this.privateKey,
    );

    const response = await fetch(`https://${this.host}${FINIK_PAYMENT_PATH}`, {
      method: 'POST',
      redirect: 'manual',
      // Не держать покупателя дольше 15 секунд, если Finik не отвечает
      signal: AbortSignal.timeout(FINIK_TIMEOUT_MS),
      headers: {
        'content-type': 'application/json',
        'x-api-key': headers['x-api-key'],
        'x-api-timestamp': headers['x-api-timestamp'],
        signature,
      },
      body: JSON.stringify(body),
    });
    const location = response.headers.get('location');
    const raw = await response.text().catch(() => '');
    let data: Record<string, unknown> = {};
    try {
      data = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      // ответ не JSON — нужен только текст
    }
    return { status: response.status, location, data, text: raw };
  }

  /** Код причины отказа без подробностей ответа — его можно показывать на сайте. */
  private reasonFor(status: number): string {
    if (status === 401 || status === 403) return 'auth';
    if (status === 404) return 'endpoint';
    if (status === 400 || status === 422) return 'rejected';
    if (status >= 500) return 'finik_down';
    return 'unexpected';
  }

  private urlFrom(result: {
    status: number;
    location: string | null;
    data: Record<string, unknown>;
  }) {
    // Ссылка на оплату приходит в Location (редирект) или в JSON-ответе
    if (result.location && result.status >= 300 && result.status < 400) return result.location;
    if (result.status >= 200 && result.status < 300) {
      const url = result.data.paymentUrl ?? result.data.url;
      if (typeof url === 'string') return url;
    }
    return null;
  }

  async createPayment(input: CreatePaymentInput): Promise<CreatedPayment> {
    if (this.missingKeys().length > 0) {
      throw new BadGatewayException({
        message: 'Online payment is not configured',
        details: { reason: 'not_configured' },
      });
    }
    let result: Awaited<ReturnType<FinikPaymentProvider['request']>> | undefined;
    // Если Finik отвечает 400 (чаще всего — не хватает названия платежа), пробуем
    // запасные варианты тела запроса; первый принятый используется
    for (const variant of FINIK_VARIANTS) {
      try {
        result = await this.request(input, variant);
      } catch (error) {
        this.logger.error(`Finik request failed: ${(error as Error).message}`);
        throw new BadGatewayException({
          message: 'Payment provider is unavailable',
          details: { reason: 'network' },
        });
      }
      const url = this.urlFrom(result);
      if (url) {
        if (variant !== 'base') this.logger.warn(`Finik accepted the "${variant}" request variant`);
        return { paymentUrl: url };
      }
      if (result.status !== 400 && result.status !== 422) break;
    }

    this.logger.error(
      `Finik rejected payment ${input.paymentId}: ${result?.status} ${result?.text.slice(0, 500)}`,
    );
    throw new BadGatewayException({
      message: 'Payment provider rejected the payment',
      details: { reason: this.reasonFor(result?.status ?? 0), status: result?.status },
    });
  }

  /**
   * Проверка для администратора: пробный платёж на 1 сом (ссылка не используется и
   * не оплачивается). Возвращает ответ Finik, чтобы стало видно, что не так с ключами.
   */
  async diagnose(): Promise<{
    ok: boolean;
    env: string;
    host: string;
    status: number;
    reason: string | null;
    message: string;
    keys: { apiKey: boolean; accountId: boolean; privateKey: boolean; publicKey: boolean };
  }> {
    const keys = {
      apiKey: Boolean(this.apiKey),
      accountId: Boolean(this.accountId),
      privateKey: Boolean(this.privateKey),
      publicKey: Boolean(this.publicKey),
    };
    const env = this.host.startsWith('beta') ? 'beta' : 'prod';
    if (this.missingKeys().length > 0) {
      return {
        ok: false,
        env,
        host: this.host,
        status: 0,
        reason: 'not_configured',
        message: this.missingKeys().join(', '),
        keys,
      };
    }
    try {
      const attempts: string[] = [];
      let last: Awaited<ReturnType<FinikPaymentProvider['request']>> | undefined;
      for (const variant of FINIK_VARIANTS) {
        last = await this.request(
          {
            paymentId: randomUUID(),
            orderNumber: 'DIAGNOSTIC',
            amount: 100,
            currency: 'KGS',
            returnUrl: this.webhookUrl.replace(FINIK_WEBHOOK_PATH, '/'),
            locale: 'ru',
          },
          variant,
        );
        if (this.urlFrom(last)) {
          return {
            ok: true,
            env,
            host: this.host,
            status: last.status,
            reason: null,
            message: variant === 'base' ? '' : `variant:${variant}`,
            keys,
          };
        }
        attempts.push(`${variant}: ${last.status} ${last.text.slice(0, 140)}`);
        if (last.status !== 400 && last.status !== 422) break;
      }
      return {
        ok: false,
        env,
        host: this.host,
        status: last?.status ?? 0,
        reason: this.reasonFor(last?.status ?? 0),
        // Ответы Finik видны только администратору; ключи в них не попадают
        message: attempts.join(' | ').slice(0, 420),
        keys,
      };
    } catch (error) {
      return {
        ok: false,
        env,
        host: this.host,
        status: 0,
        reason: 'network',
        message: (error as Error).message.slice(0, 200),
        keys,
      };
    }
  }

  async parseWebhook(request: Request): Promise<VerifiedPaymentEvent | null> {
    const signature = request.header('signature');
    const body = request.body as Record<string, unknown> | undefined;
    if (!signature || !body || typeof body !== 'object' || !this.publicKey) {
      return null;
    }

    const headers: Record<string, string> = { Host: this.webhookHost };
    for (const [key, value] of Object.entries(request.headers)) {
      if (key.toLowerCase().startsWith('x-api-') && typeof value === 'string') {
        headers[key.toLowerCase()] = value;
      }
    }
    const query = Object.fromEntries(
      Object.entries(request.query).filter(([, value]) => typeof value === 'string'),
    ) as Record<string, string>;

    const valid = verifyRequest(
      { method: 'POST', path: request.path, headers, query, body },
      signature,
      this.publicKey,
    );
    if (!valid) {
      this.logger.warn('Finik webhook with an invalid signature rejected');
      return null;
    }

    const fields = (body.fields ?? {}) as Record<string, unknown>;
    const paymentId = fields.paymentId ?? body.PaymentId ?? body.paymentId;
    const status = STATUS_MAP[String(body.status ?? '').toUpperCase()];
    const amount = Number(body.amount);
    const externalEventId = body.id ?? body.transactionId;

    if (typeof paymentId !== 'string' || !status || !Number.isFinite(amount) || !externalEventId) {
      this.logger.warn(
        `Finik webhook with an unexpected format: ${JSON.stringify(body).slice(0, 500)}`,
      );
      return null;
    }

    return {
      externalEventId: String(externalEventId),
      paymentId,
      providerPaymentId: body.transactionId ? String(body.transactionId) : undefined,
      status,
      // Finik присылает сумму в сомах
      amount: Math.round(amount * 100),
      eventType: `payment.${status.toLowerCase()}`,
      payload: body,
    };
  }
}

/** PEM-ключ из переменной окружения или пустая строка, если его нет или он не читается. */
function readableKey(value: string | undefined, kind: 'private' | 'public'): string {
  const pem = pemFromEnv(value ?? '', kind);
  return pem && isReadableKey(pem, kind) ? pem : '';
}
