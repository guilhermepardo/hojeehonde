import { Mailer, MailModule } from '@nestjs/mail';
import { Test } from '@nestjs/testing';
import { MailgunTransport } from './mailgun.transport.js';

describe('MailgunTransport', () => {
  const fetchMock = vi.fn<typeof fetch>();
  let mailer: Mailer;

  beforeEach(async () => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    const moduleRef = await Test.createTestingModule({
      imports: [
        MailModule.forRoot({
          transport: new MailgunTransport({
            domain: 'mg.test.io',
            apiKey: 'secret',
            endpoint: 'api.eu.mailgun.net',
          }),
          from: 'App <app@mg.test.io>',
          retry: false,
        }),
      ],
    }).compile();
    mailer = moduleRef.get(Mailer);
  });

  afterEach(() => vi.unstubAllGlobals());

  const send = () =>
    mailer.send({ to: 'ada@test.io', subject: 'Hi', text: 'Hello' });

  it("posts the message to the domain's endpoint with the API key", async () => {
    fetchMock.mockResolvedValue(Response.json({ id: '<1@mg.test.io>' }));

    await send();

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.eu.mailgun.net/v3/mg.test.io/messages.mime');
    expect(init?.headers).toEqual({
      authorization: `Basic ${btoa('api:secret')}`,
    });
    const form = init?.body as FormData;
    expect(form.get('to')).toBe('ada@test.io');
    expect(await (form.get('message') as File).text()).toContain('Subject: Hi');
  });

  it.each([
    [401, true],
    [503, false],
  ])('reports a %i answer as permanent: %s', async (status, permanent) => {
    fetchMock.mockResolvedValue(new Response('nope', { status }));
    await expect(send()).rejects.toMatchObject({ code: status, permanent });
  });
});
