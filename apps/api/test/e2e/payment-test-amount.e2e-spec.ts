// Режим проверки оплаты включается до импорта приложения: ConfigModule читает окружение при импорте
process.env.PAYMENT_TEST_AMOUNT_SOM = '1';

import { randomUUID } from 'crypto';
import {
  signTestWebhook,
  TEST_SIGNATURE_HEADER,
  TestWebhookBody,
} from '../../src/modules/payments/providers/test.provider';
import {
  bearer,
  createTestApp,
  registerUser,
  RegisteredUser,
  resetState,
  TestApp,
} from '../helpers/app';

describe('Payment test amount (PAYMENT_TEST_AMOUNT_SOM)', () => {
  let t: TestApp;
  let user: RegisteredUser;

  const api = (path: string) => `/api/v1${path}`;
  const webhook = (body: TestWebhookBody) =>
    t
      .http()
      .post(api('/payments/webhooks/test'))
      .set(TEST_SIGNATURE_HEADER, signTestWebhook(body, 'test-payment-secret'))
      .send(body);

  beforeAll(async () => {
    t = await createTestApp();
  });

  beforeEach(async () => {
    await resetState(t);
    user = await registerUser(t);
  });

  afterAll(async () => {
    delete process.env.PAYMENT_TEST_AMOUNT_SOM;
    await t?.app.close();
  });

  it('charges 1 som instead of the order total', async () => {
    const book = await t.prisma.book.create({
      data: {
        title: 'Джамиля',
        author: 'Чингиз Айтматов',
        slug: `book-${randomUUID()}`,
        price: 65_000,
        stockQuantity: 5,
        status: 'ACTIVE',
      },
    });
    await t
      .http()
      .post(api('/cart/items'))
      .set(bearer(user.accessToken))
      .send({ bookId: book.id })
      .expect(201);
    const { order, payment } = (
      await t
        .http()
        .post(api('/orders'))
        .set(bearer(user.accessToken))
        .send({
          recipientName: 'Айгерим',
          recipientPhone: '+996 700 123 456',
          deliveryMethod: 'PICKUP',
          paymentMethod: 'ONLINE',
        })
        .expect(201)
    ).body.data;

    // Заказ хранит настоящую сумму, к оплате выставлен 1 сом (100 тыйын)
    expect(order.total).toBe(65_000);
    expect(payment.amount).toBe(100);

    // Подтверждение от провайдера на 1 сом отмечает заказ оплаченным
    await webhook({
      eventId: randomUUID(),
      paymentId: payment.id,
      amount: 100,
      status: 'SUCCEEDED',
    }).expect(200);
    expect((await t.prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe(
      'PAID',
    );
  });
});
