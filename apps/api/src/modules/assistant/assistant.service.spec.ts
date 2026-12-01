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

describe('AssistantService with an xAI (Grok) key', () => {
  afterEach(() => jest.restoreAllMocks());

  it('calls the xAI chat completions API with a Bearer key', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: 'Читайте «Джамиля».\nSLUGS: book:jamila' } }],
        }),
        { status: 200 },
      ),
    );
    const assistant = service({ XAI_API_KEY: 'xai-test' });
    const result = await assistant.chat({
      locale: 'ru',
      messages: [{ role: 'user', content: 'привет' }],
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe('https://api.x.ai/v1/chat/completions');
    expect((init?.headers as Record<string, string>).authorization).toBe('Bearer xai-test');
    const body = JSON.parse(String(init?.body));
    expect(body.model).toBe('grok-3-mini');
    expect(body.messages[0].role).toBe('system');
    expect(body.messages[1]).toEqual({ role: 'user', content: 'привет' });
    expect(result.products).toHaveLength(1);
  });

  it('reports missing credits as billing', async () => {
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(
        new Response(JSON.stringify({ error: 'Your team has no credits' }), { status: 403 }),
      );
    const assistant = service({ XAI_API_KEY: 'xai-test' });
    await expect(
      assistant.chat({ locale: 'ru', messages: [{ role: 'user', content: 'x' }] }),
    ).rejects.toMatchObject({ response: { details: { reason: 'billing', provider: 'xai' } } });
  });
});

describe('AssistantService with a Groq key', () => {
  afterEach(() => jest.restoreAllMocks());

  it('calls the Groq OpenAI-compatible API', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ choices: [{ message: { content: 'Привет!' } }] }), {
        status: 200,
      }),
    );
    const result = await service({ GROQ_API_KEY: 'gsk_test' }).chat({
      locale: 'ru',
      messages: [{ role: 'user', content: 'привет' }],
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe('https://api.groq.com/openai/v1/chat/completions');
    expect((init?.headers as Record<string, string>).authorization).toBe('Bearer gsk_test');
    expect(JSON.parse(String(init?.body)).model).toBe('llama-3.3-70b-versatile');
    expect(result.text).toBe('Привет!');
  });
});

describe('AssistantService model fallback', () => {
  afterEach(() => jest.restoreAllMocks());

  it('ignores a foreign configured model and falls back when a model is unknown', async () => {
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { message: 'The model does not exist' } }), {
          status: 404,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ choices: [{ message: { content: 'Готово' } }] }), {
          status: 200,
        }),
      );
    const result = await service({
      GROQ_API_KEY: 'gsk_test',
      ASSISTANT_MODEL: 'claude-haiku-5-5',
    }).chat({
      locale: 'ru',
      messages: [{ role: 'user', content: 'x' }],
    });
    expect(result.text).toBe('Готово');
    const models = fetchMock.mock.calls.map((call) => JSON.parse(String(call[1]?.body)).model);
    expect(models).toEqual(['llama-3.3-70b-versatile', 'llama-3.1-8b-instant']);
  });
});

describe('AssistantService output cleanup', () => {
  afterEach(() => jest.restoreAllMocks());

  it('removes links invented by the model', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: 'Откройте https://example.kg/catalog сейчас' } }],
        }),
        { status: 200 },
      ),
    );
    const result = await service({ GROQ_API_KEY: 'gsk_test' }).chat({
      locale: 'ru',
      messages: [{ role: 'user', content: 'x' }],
    });
    expect(result.text).not.toContain('http');
  });
});
