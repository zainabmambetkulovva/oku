import { BadGatewayException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { generateKeyPairSync } from 'crypto';
import type { Request } from 'express';
import { Env } from '../../../config/env';
import { FinikPaymentProvider } from './finik.provider';
import { signRequest, verifyRequest } from './request-signer';

const keyPair = () =>
  generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });

const merchant = keyPair();
const finik = keyPair();

const config = (overrides: Partial<Env> = {}) =>
  ({
    get: (key: keyof Env) =>
      ({
        FINIK_ENV: 'beta',
        FINIK_API_KEY: 'api-key',
        FINIK_ACCOUNT_ID: 'account-1',
        // Как в .env: переводы строк записаны через \n
        FINIK_PRIVATE_KEY: merchant.privateKey.replace(/\n/g, '\\n'),
        FINIK_PUBLIC_KEY: finik.publicKey,
        API_PUBLIC_URL: 'https://api.oku24.kg',
        FINIK_WEBHOOK_HOST: undefined,
        ...overrides,
      })[key],
  }) as unknown as ConfigService<Env, true>;

const paymentInput = {
  paymentId: '3f2b1d3e-1c2a-4b5c-9d8e-7f6a5b4c3d2e',
  orderNumber: 'OKU-261105-7K3QX',
  amount: 65_050,
  currency: 'KGS',
  returnUrl: 'https://oku24.kg/ru/orders/OKU-261105-7K3QX',
  locale: 'ru' as const,
};

describe('FinikPaymentProvider', () => {
  const fetchMock = jest.fn();
  const provider = () => {
    const instance = new FinikPaymentProvider(config());
    jest
      .spyOn(
        (instance as unknown as { logger: { error: () => void; warn: () => void } }).logger,
        'error',
      )
      .mockImplementation(() => undefined);
    jest
      .spyOn((instance as unknown as { logger: { warn: () => void } }).logger, 'warn')
      .mockImplementation(() => undefined);
    return instance;
  };

  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  describe('createPayment', () => {
    it('sends a signed request and returns the payment URL from Location', async () => {
      fetchMock.mockResolvedValue(
        new Response(null, { status: 302, headers: { location: 'https://qr.finik.kg/pay/abc' } }),
      );

      await expect(provider().createPayment(paymentInput)).resolves.toEqual({
        paymentUrl: 'https://qr.finik.kg/pay/abc',
      });

      const [url, init] = fetchMock.mock.calls[0] as [
        string,
        RequestInit & { headers: Record<string, string> },
      ];
      expect(url).toBe('https://beta.api.acquiring.averspay.kg/v1/payment');
      expect(init.redirect).toBe('manual');

      const body = JSON.parse(init.body as string);
      expect(body).toEqual({
        Amount: 650.5,
        CardType: 'FINIK_QR',
        PaymentId: paymentInput.paymentId,
        RedirectUrl: paymentInput.returnUrl,
        Data: {
          accountId: 'account-1',
          name: 'OKU24 OKU-261105-7K3QX',
          name_en: 'OKU_24 order OKU-261105-7K3QX',
          webhookUrl: 'https://api.oku24.kg/api/v1/payments/webhooks/finik',
          description: 'OKU24 OKU-261105-7K3QX',
          additionalData: [
            {
              fieldId: 'paymentId',
              name: 'Payment ID',
              isHidden: true,
              value: paymentInput.paymentId,
            },
            {
              fieldId: 'orderNumber',
              name: 'Order number',
              isHidden: true,
              value: paymentInput.orderNumber,
            },
          ],
        },
      });

      // Подпись проверяется публичным ключом магазина
      const valid = verifyRequest(
        {
          method: 'POST',
          path: '/v1/payment',
          headers: {
            Host: 'beta.api.acquiring.averspay.kg',
            'x-api-key': init.headers['x-api-key'],
            'x-api-timestamp': init.headers['x-api-timestamp'],
          },
          body,
        },
        init.headers.signature,
        merchant.publicKey,
      );
      expect(valid).toBe(true);
      expect(init.headers['x-api-key']).toBe('api-key');
    });

    it('accepts a JSON response with the payment URL', async () => {
      fetchMock.mockResolvedValue(Response.json({ paymentUrl: 'https://qr.finik.kg/pay/x' }));
      await expect(provider().createPayment(paymentInput)).resolves.toEqual({
        paymentUrl: 'https://qr.finik.kg/pay/x',
      });
    });

    it('turns provider errors into 502', async () => {
      fetchMock.mockResolvedValue(new Response('bad request', { status: 400 }));
      await expect(provider().createPayment(paymentInput)).rejects.toBeInstanceOf(
        BadGatewayException,
      );

      fetchMock.mockRejectedValue(new Error('ECONNREFUSED'));
      await expect(provider().createPayment(paymentInput)).rejects.toBeInstanceOf(
        BadGatewayException,
      );
    });
  });

  describe('parseWebhook', () => {
    const webhookBody = {
      id: '692910201_97ab0bec_DEBIT',
      transactionId: '97ab0bec-69c5-419d-8cfa-4b7963b98b82',
      status: 'SUCCEEDED',
      amount: 650.5,
      accountId: 'account-1',
      fields: { paymentId: paymentInput.paymentId, orderNumber: paymentInput.orderNumber },
    };

    const request = (body: object, signature: string, headers: Record<string, string> = {}) =>
      ({
        body,
        path: '/api/v1/payments/webhooks/finik',
        query: {},
        headers,
        header: (name: string) => (name === 'signature' ? signature : headers[name]),
      }) as unknown as Request;

    const signAsFinik = (body: object, headers: Record<string, string> = {}) =>
      signRequest(
        {
          method: 'POST',
          path: '/api/v1/payments/webhooks/finik',
          headers: { Host: 'api.oku24.kg', ...headers },
          body: body as Record<string, unknown>,
        },
        finik.privateKey,
      );

    it('accepts a webhook signed by Finik and converts the amount to tyiyn', async () => {
      const headers = { 'x-api-timestamp': '1737537124659' };
      const event = await provider().parseWebhook(
        request(webhookBody, signAsFinik(webhookBody, headers), headers),
      );

      expect(event).toEqual({
        externalEventId: webhookBody.id,
        paymentId: paymentInput.paymentId,
        providerPaymentId: webhookBody.transactionId,
        status: 'SUCCEEDED',
        amount: 65_050,
        eventType: 'payment.succeeded',
        payload: webhookBody,
      });
    });

    it('rejects a tampered or unsigned webhook', async () => {
      const signature = signAsFinik(webhookBody);
      await expect(
        provider().parseWebhook(request({ ...webhookBody, amount: 1 }, signature)),
      ).resolves.toBeNull();
      await expect(provider().parseWebhook(request(webhookBody, ''))).resolves.toBeNull();
    });

    it('rejects a webhook signed with another key', async () => {
      const other = keyPair();
      const signature = signRequest(
        {
          method: 'POST',
          path: '/api/v1/payments/webhooks/finik',
          headers: { Host: 'api.oku24.kg' },
          body: webhookBody,
        },
        other.privateKey,
      );
      await expect(provider().parseWebhook(request(webhookBody, signature))).resolves.toBeNull();
    });

    it('ignores webhooks without our payment id', async () => {
      const body = { ...webhookBody, fields: {} };
      await expect(provider().parseWebhook(request(body, signAsFinik(body)))).resolves.toBeNull();
    });
  });
});

describe('FinikPaymentProvider diagnosis', () => {
  afterEach(() => jest.restoreAllMocks());

  it('reports a safe reason and the Finik answer when the keys are refused', async () => {
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(new Response('{"message":"Invalid signature"}', { status: 403 }));
    const provider = new FinikPaymentProvider(config());
    const result = await provider.diagnose();
    expect(result).toMatchObject({
      ok: false,
      env: 'beta',
      status: 403,
      reason: 'auth',
      keys: { apiKey: true, accountId: true, privateKey: true, publicKey: true },
    });
    expect(result.message).toContain('Invalid signature');
    expect(JSON.stringify(result)).not.toContain('BEGIN');
  });

  it('does not tell customers more than a reason code when Finik refuses', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(new Response('secret details', { status: 401 }));
    const provider = new FinikPaymentProvider(config());
    await expect(provider.createPayment(paymentInput)).rejects.toMatchObject({
      response: { details: { reason: 'auth', status: 401 } },
    });
  });

  it('succeeds when Finik redirects to the payment page', async () => {
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(
        new Response(null, { status: 302, headers: { location: 'https://pay.finik/abc' } }),
      );
    const provider = new FinikPaymentProvider(config());
    expect((await provider.diagnose()).ok).toBe(true);
  });
});

describe('FinikPaymentProvider request body', () => {
  afterEach(() => jest.restoreAllMocks());

  it('sends the payment name that the production Finik requires', async () => {
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(
        new Response(null, { status: 302, headers: { location: 'https://pay.finik/abc' } }),
      );
    await new FinikPaymentProvider(config()).createPayment(paymentInput);
    const body = JSON.parse(String(fetchMock.mock.calls.at(-1)?.[1]?.body));
    expect(body.Data.name).toBe('OKU24 OKU-261105-7K3QX');
    expect(body.Data.name_en).toContain('OKU-261105-7K3QX');
  });
});

describe('FinikPaymentProvider request variants', () => {
  afterEach(() => jest.restoreAllMocks());

  it('refuses to start a payment without keys and does not call Finik', async () => {
    const fetchMock = jest.spyOn(global, 'fetch');
    fetchMock.mockClear();
    const values: Record<string, string> = {
      FINIK_ENV: 'prod',
      API_PUBLIC_URL: 'https://oku-24.vercel.app',
    };
    const bare = { get: (key: string) => values[key] } as unknown as ConstructorParameters<
      typeof FinikPaymentProvider
    >[0];
    await expect(new FinikPaymentProvider(bare).createPayment(paymentInput)).rejects.toBeInstanceOf(
      BadGatewayException,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('gives every additional field a name and retries without additional fields on 400', async () => {
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(
        new Response('{"ErrorMessage":"\\"name\\" not provided"}', { status: 400 }),
      )
      .mockResolvedValueOnce(
        new Response(null, { status: 302, headers: { location: 'https://pay.finik/ok' } }),
      );
    const created = await new FinikPaymentProvider(config()).createPayment(paymentInput);
    expect(created.paymentUrl).toBe('https://pay.finik/ok');
    const first = JSON.parse(String(fetchMock.mock.calls.at(-2)?.[1]?.body));
    for (const field of first.Data.additionalData) expect(field.name).toBeTruthy();
    const second = JSON.parse(String(fetchMock.mock.calls.at(-1)?.[1]?.body));
    expect(second.Data.additionalData).toBeUndefined();
    expect(second.PaymentId).toBe(paymentInput.paymentId);
  });

  it('retries with a richer body when Finik answers 400 and uses the one it accepts', async () => {
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(
        new Response('{"ErrorMessage":"\\"name\\" not provided"}', { status: 400 }),
      )
      .mockResolvedValueOnce(new Response('{"ErrorMessage":"bad"}', { status: 400 }))
      .mockResolvedValueOnce(
        new Response(null, { status: 302, headers: { location: 'https://pay.finik/ok' } }),
      );
    const created = await new FinikPaymentProvider(config()).createPayment(paymentInput);
    expect(created.paymentUrl).toBe('https://pay.finik/ok');
    const second = JSON.parse(String(fetchMock.mock.calls.at(-1)?.[1]?.body));
    expect(second.Data.name_ru).toContain('OKU24');
  });

  it('does not retry on authorization errors', async () => {
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(new Response('denied', { status: 403 }));
    fetchMock.mockClear();
    await expect(
      new FinikPaymentProvider(config()).createPayment(paymentInput),
    ).rejects.toBeInstanceOf(BadGatewayException);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
