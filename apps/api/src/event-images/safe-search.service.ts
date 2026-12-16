import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';
import type { Env } from '../config/env.js';

const ANNOTATE_URL = 'https://vision.googleapis.com/v1/images:annotate';

// UNKNOWN is left out on purpose: no verdict is an outage, not an approval.
const likelihood = z.enum([
  'VERY_UNLIKELY',
  'UNLIKELY',
  'POSSIBLE',
  'LIKELY',
  'VERY_LIKELY',
]);
const answerSchema = z.object({
  responses: z.tuple([
    z.object({
      safeSearchAnnotation: z.object({
        adult: likelihood,
        violence: likelihood,
      }),
    }),
  ]),
});

const REFUSED: string[] = ['LIKELY', 'VERY_LIKELY'];

/** Google Cloud Vision's SafeSearch. */
@Injectable()
export class SafeSearchService {
  private readonly logger = new Logger(SafeSearchService.name);

  constructor(private readonly config: ConfigService<Env, true>) {}

  /**
   * Whether the image is free of explicit sex and violence. "racy" doesn't count: party flyers
   * often show swimwear. Throws a 503 without a clear answer, so no image passes unchecked.
   */
  async isAppropriate(image: Buffer): Promise<boolean> {
    const { adult, violence } = await this.annotate(image).catch(
      (error: unknown) => {
        this.logger.error('SafeSearch gave no verdict', error);
        throw new ServiceUnavailableException(
          'Images cannot be checked right now',
          { errorCode: 'image_check_unavailable' },
        );
      },
    );
    return !REFUSED.includes(adult) && !REFUSED.includes(violence);
  }

  private async annotate(image: Buffer) {
    const response = await fetch(ANNOTATE_URL, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        // Not in the URL, which ends up in logs.
        'x-goog-api-key': this.config.get('GOOGLE_VISION_API_KEY', {
          infer: true,
        }),
      },
      body: JSON.stringify({
        requests: [
          {
            image: { content: image.toString('base64') },
            features: [{ type: 'SAFE_SEARCH_DETECTION' }],
          },
        ],
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const body = await response.text();
    if (!response.ok) {
      throw new Error(`Cloud Vision answered ${response.status}: ${body}`);
    }
    // An image it couldn't process comes back as a 200 without the annotation.
    const answer = answerSchema.safeParse(JSON.parse(body));
    if (!answer.success) {
      throw new Error(`Cloud Vision answered without a verdict: ${body}`);
    }
    return answer.data.responses[0].safeSearchAnnotation;
  }
}
