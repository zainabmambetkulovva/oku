import { bearer, createAdmin, createTestApp, refreshCookieFrom, TestApp } from '../helpers/app';
import { truncateAll } from '../helpers/database';

describe('Admin Telegram 2FA, site content and default categories (e2e)', () => {
  let t: TestApp;
  const realFetch = global.fetch;
  let sent: { chat_id: string; text: string }[];
  let updates: unknown[];

  beforeAll(async () => {
    t = await createTestApp();
    jest.spyOn(global, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.startsWith('https://api.telegram.org/bottest-bot-token/')) {
        const json = (result: unknown) =>
          new globalThis.Response(JSON.stringify({ ok: true, result }), { status: 200 });
        if (url.endsWith('/getUpdates')) return json(updates);
        if (url.endsWith('/sendMessage')) {
          sent.push(JSON.parse(String(init?.body)));
          return json({});
        }
      }
      return realFetch(input, init);
    });
  });

  beforeEach(async () => {
    await truncateAll(t.prisma);
    sent = [];
    updates = [];
  });

  afterAll(async () => {
    jest.restoreAllMocks();
    await t?.app.close();
  });

  async function linkTelegram(token: string): Promise<void> {
    const link = await t
      .http()
      .post('/api/v1/auth/2fa/telegram/link')
      .set(bearer(token))
      .expect(200);
    updates = [
      {
        message: {
          text: `/start ${link.body.data.code}`,
          chat: { id: 555, type: 'private' },
          from: { username: 'owner' },
        },
      },
    ];
    const check = await t
      .http()
      .post('/api/v1/auth/2fa/telegram/check')
      .set(bearer(token))
      .expect(200);
    expect(check.body.data).toEqual({ linked: true, username: 'owner' });
  }

  it('requires a Telegram code after the password once the admin linked the bot', async () => {
    const admin = await createAdmin(t);
    await linkTelegram(admin.accessToken);

    const login = await t
      .http()
      .post('/api/v1/auth/login')
      .send({ email: admin.email, password: admin.password })
      .expect(200);
    expect(login.body.data.twoFactorRequired).toBe(true);
    expect(login.body.data.accessToken).toBeUndefined();
    expect(refreshCookieFrom(login)).toBeUndefined();

    const message = sent.at(-1)!;
    expect(message.chat_id).toBe('555');
    const code = /(\d{6})/.exec(message.text)![1];
    const challengeId = login.body.data.challengeId as string;

    await t.http().post('/api/v1/auth/login/2fa').send({ challengeId, code: '000000' }).expect(401);
    const ok = await t
      .http()
      .post('/api/v1/auth/login/2fa')
      .send({ challengeId, code })
      .expect(200);
    expect(ok.body.data.accessToken).toEqual(expect.any(String));
    expect(refreshCookieFrom(ok)).toMatch(/^oku_refresh=.+/);

    // Код одноразовый
    await t.http().post('/api/v1/auth/login/2fa').send({ challengeId, code }).expect(401);
  });

  it('blocks a challenge after too many wrong codes', async () => {
    const admin = await createAdmin(t);
    await linkTelegram(admin.accessToken);
    const login = await t
      .http()
      .post('/api/v1/auth/login')
      .send({ email: admin.email, password: admin.password });
    const code = /(\d{6})/.exec(sent.at(-1)!.text)![1];
    const challengeId = login.body.data.challengeId as string;
    for (let i = 0; i < 5; i++) {
      await t
        .http()
        .post('/api/v1/auth/login/2fa')
        .send({ challengeId, code: '999999' })
        .expect(401);
    }
    await t.http().post('/api/v1/auth/login/2fa').send({ challengeId, code }).expect(401);
  });

  it('does not ask for a code while Telegram is not linked, and needs the password to unlink', async () => {
    const admin = await createAdmin(t);
    const plain = await t
      .http()
      .post('/api/v1/auth/login')
      .send({ email: admin.email, password: admin.password })
      .expect(200);
    expect(plain.body.data.accessToken).toEqual(expect.any(String));

    await linkTelegram(admin.accessToken);
    await t
      .http()
      .delete('/api/v1/auth/2fa/telegram')
      .set(bearer(admin.accessToken))
      .send({ password: 'wrong-password1' })
      .expect(401);
    await t
      .http()
      .delete('/api/v1/auth/2fa/telegram')
      .set(bearer(admin.accessToken))
      .send({ password: admin.password })
      .expect(204);
    const again = await t
      .http()
      .post('/api/v1/auth/login')
      .send({ email: admin.email, password: admin.password })
      .expect(200);
    expect(again.body.data.accessToken).toEqual(expect.any(String));
  });

  it('keeps 2FA endpoints for admins only', async () => {
    await t.http().get('/api/v1/auth/2fa/telegram').expect(401);
  });

  it('stores landing texts from the admin and serves them publicly', async () => {
    const admin = await createAdmin(t);
    await t
      .http()
      .put('/api/v1/admin/site-content')
      .set(bearer(admin.accessToken))
      .send({ entries: { 'password.hash': { ru: 'x' } } })
      .expect(400);
    await t
      .http()
      .put('/api/v1/admin/site-content')
      .set(bearer(admin.accessToken))
      .send({ entries: { 'hero.title': { ru: '  Новый заголовок ', ky: '' } } })
      .expect(200);
    const publicContent = await t.http().get('/api/v1/site-content').expect(200);
    expect(publicContent.body.data).toEqual({ 'hero.title': { ru: 'Новый заголовок', ky: null } });

    // Пустые оба языка — возврат к тексту по умолчанию
    await t
      .http()
      .put('/api/v1/admin/site-content')
      .set(bearer(admin.accessToken))
      .send({ entries: { 'hero.title': { ru: '', ky: '' } } })
      .expect(200);
    expect((await t.http().get('/api/v1/site-content')).body.data).toEqual({});
  });

  it('creates the starter categories once when the table is empty', async () => {
    const first = await t.http().get('/api/v1/categories').expect(200);
    expect(first.body.data.map((c: { slug: string }) => c.slug)).toEqual([
      'psychology',
      'self-development',
      'islamic-literature',
      'kids',
    ]);
    expect(await t.prisma.category.count()).toBe(4);
    await t.http().get('/api/v1/categories').expect(200);
    expect(await t.prisma.category.count()).toBe(4);
  });

  it('manages store reviews in the admin and shows only active ones publicly', async () => {
    const admin = await createAdmin(t);
    const created = await t
      .http()
      .post('/api/v1/admin/store-reviews')
      .set(bearer(admin.accessToken))
      .send({ authorName: 'Айгерим', text: 'Все можно найти', reviewedAt: '2026-09-20' })
      .expect(201);
    await t
      .http()
      .post('/api/v1/admin/store-reviews')
      .set(bearer(admin.accessToken))
      .send({ authorName: 'Скрытый', text: 'Нет', reviewedAt: '2026-01-01', isActive: false })
      .expect(201);
    await t.http().post('/api/v1/admin/store-reviews').send({}).expect(401);

    const list = (await t.http().get('/api/v1/store-reviews').expect(200)).body.data;
    expect(list).toEqual([
      expect.objectContaining({ authorName: 'Айгерим', text: 'Все можно найти' }),
    ]);

    await t
      .http()
      .delete(`/api/v1/admin/store-reviews/${created.body.data.id}`)
      .set(bearer(admin.accessToken))
      .expect(204);
    expect((await t.http().get('/api/v1/store-reviews')).body.data).toEqual([]);
  });

  it('stores site appearance settings and validates them', async () => {
    const admin = await createAdmin(t);
    const put = (settings: object) =>
      t.http().put('/api/v1/admin/site-settings').set(bearer(admin.accessToken)).send({ settings });

    await put({ primaryColor: 'red' }).expect(400);
    await put({ theme: 'halloween' }).expect(400);
    await put({ nope: 'x' }).expect(400);
    await t.http().put('/api/v1/admin/site-settings').send({ settings: {} }).expect(401);

    await put({ siteName: 'Мой магазин', primaryColor: '#1f4d3a', theme: 'newyear' }).expect(200);
    const publicSettings = (await t.http().get('/api/v1/site-settings').expect(200)).body.data;
    expect(publicSettings).toMatchObject({
      siteName: 'Мой магазин',
      primaryColor: '#1f4d3a',
      backgroundColor: '',
      theme: 'newyear',
      logoUrl: null,
    });

    // Пустое значение возвращает настройку по умолчанию
    await put({ primaryColor: '' }).expect(200);
    expect((await t.http().get('/api/v1/site-settings')).body.data.primaryColor).toBe('');
  });

  it('notifies admins in the panel and in Telegram about new users', async () => {
    const admin = await createAdmin(t);
    await linkTelegram(admin.accessToken);
    sent = [];

    const email = `newbie-${Date.now()}@test.local`;
    await t
      .http()
      .post('/api/v1/auth/register')
      .send({ email, password: 'Secret123', firstName: 'Айбек' })
      .expect(201);

    const list = (
      await t.http().get('/api/v1/admin/notifications').set(bearer(admin.accessToken)).expect(200)
    ).body.data;
    expect(list.unread).toBeGreaterThanOrEqual(1);
    expect(list.items[0]).toMatchObject({ type: 'user.registered', entityType: 'user' });
    expect(list.items[0].message).toContain(email);
    expect(sent.some((message) => message.chat_id === '555' && message.text.includes(email))).toBe(
      true,
    );

    await t
      .http()
      .post('/api/v1/admin/notifications/read-all')
      .set(bearer(admin.accessToken))
      .expect(204);
    const after = await t
      .http()
      .get('/api/v1/admin/notifications/unread-count')
      .set(bearer(admin.accessToken))
      .expect(200);
    expect(after.body.data.unread).toBe(0);
    await t.http().get('/api/v1/admin/notifications').expect(401);
  });

  it('reports the real storage answer from the server-side diagnose check', async () => {
    const admin = await createAdmin(t);
    await t.http().post('/api/v1/admin/uploads/diagnose').expect(401);
    const result = await t
      .http()
      .post('/api/v1/admin/uploads/diagnose')
      .set(bearer(admin.accessToken))
      .expect(200);
    // Тестовое хранилище отвечает произвольно; важно, что причина возвращается в понятном виде
    expect(result.body.data).toEqual({
      ok: expect.any(Boolean),
      status: expect.any(Number),
      code: result.body.data.code === null ? null : expect.any(String),
    });
  });
});
