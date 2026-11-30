import { AssistantService } from './assistant.module';

function service(env: Record<string, string>) {
  const prisma = {
    book: {
      findMany: jest.fn().mockResolvedValue([
        {
          slug: 'jamila',
          title: 'Джамиля',
          author: 'Айтматов',
          price: 75000,
          description: null,
          bookCategories: [],
        },
      ]),
    },
    audiobook: { findMany: jest.fn().mockResolvedValue([]) },
  };
  const config = { get: (name: string) => env[name] };
  return new AssistantService(prisma as never, config as never);
}

describe('AssistantService with a Google (Gemini) key', () => {
  afterEach(() => jest.restoreAllMocks());

  it('detects the provider by the key and calls the Gemini API', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            { content: { parts: [{ text: 'Читайте «Джамиля».\nSLUGS: book:jamila' }] } },
          ],
        }),
        { status: 200 },
      ),
    );
    const assistant = service({ GEMINI_API_KEY: 'AIzaTestKey' });
    expect(assistant.enabled).toBe(true);

    const result = await assistant.chat({
      locale: 'ru',
      messages: [{ role: 'user', content: 'привет' }],
    });

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain('generativelanguage.googleapis.com');
    expect(String(url)).toContain('gemini-2.5-flash');
    expect((init?.headers as Record<string, string>)['x-goog-api-key']).toBe('AIzaTestKey');
    const body = JSON.parse(String(init?.body));
    expect(body.contents).toEqual([{ role: 'user', parts: [{ text: 'привет' }] }]);
    expect(body.systemInstruction.parts[0].text).toContain('[book:jamila]');
    expect(result.text).toBe('Читайте «Джамиля».');
    expect(result.products).toHaveLength(1);
  });

  it('maps an invalid key to a safe reason', async () => {
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(
        new Response(
          JSON.stringify({ error: { status: 'INVALID_ARGUMENT', message: 'API key not valid.' } }),
          { status: 400 },
        ),
      );
    const assistant = service({ GEMINI_API_KEY: 'AIzaBad' });
    await expect(
      assistant.chat({ locale: 'ru', messages: [{ role: 'user', content: 'x' }] }),
    ).rejects.toMatchObject({ response: { details: { reason: 'invalid_key' } } });
  });
});
