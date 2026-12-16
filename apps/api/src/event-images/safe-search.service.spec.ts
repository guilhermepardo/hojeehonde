import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SafeSearchService } from './safe-search.service.js';

describe('SafeSearchService', () => {
  const fetchMock = vi.fn<typeof fetch>();
  const service = new SafeSearchService(
    new ConfigService({ GOOGLE_VISION_API_KEY: 'vision-key' }),
  );
  const image = Buffer.from('image');
  const answer = (verdict: object) =>
    fetchMock.mockResolvedValue(
      Response.json({
        responses: [
          {
            safeSearchAnnotation: {
              adult: 'VERY_UNLIKELY',
              violence: 'VERY_UNLIKELY',
              racy: 'VERY_UNLIKELY',
              ...verdict,
            },
          },
        ],
      }),
    );

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('asks for SafeSearch alone, with the key out of the URL', async () => {
    answer({});
    await service.isAppropriate(image);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://vision.googleapis.com/v1/images:annotate');
    expect(init?.headers).toMatchObject({ 'x-goog-api-key': 'vision-key' });
    expect(JSON.parse(init?.body as string)).toEqual({
      requests: [
        {
          image: { content: image.toString('base64') },
          features: [{ type: 'SAFE_SEARCH_DETECTION' }],
        },
      ],
    });
  });

  it.each([
    [{ adult: 'POSSIBLE' }, true],
    [{ adult: 'LIKELY' }, false],
    [{ adult: 'VERY_LIKELY' }, false],
    [{ violence: 'POSSIBLE' }, true],
    [{ violence: 'LIKELY' }, false],
    [{ racy: 'VERY_LIKELY' }, true],
  ])('%o is appropriate: %s', async (verdict, appropriate) => {
    answer(verdict);
    expect(await service.isAppropriate(image)).toBe(appropriate);
  });

  it.each([
    ['an error', () => new Response('denied', { status: 403 })],
    [
      'no verdict',
      () => Response.json({ responses: [{ error: { code: 3 } }] }),
    ],
    ['something else', () => new Response('<html>')],
  ])('approves nothing when the answer is %s', async (_, response) => {
    fetchMock.mockResolvedValue(response());
    await expect(service.isAppropriate(image)).rejects.toMatchObject({
      status: 503,
    });
  });

  it('approves nothing on an unknown likelihood or a network failure', async () => {
    answer({ adult: 'UNKNOWN' });
    await expect(service.isAppropriate(image)).rejects.toMatchObject({
      status: 503,
    });
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));
    await expect(service.isAppropriate(image)).rejects.toMatchObject({
      status: 503,
    });
  });
});
