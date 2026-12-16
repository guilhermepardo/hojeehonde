import {
  UnprocessableEntityException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { detectContentType } from '@nestjs/storage';
import sharp from 'sharp';

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
/** A small file can decode to a huge image: refused before its pixels are read. */
const MAX_PIXELS = 50_000_000;

export interface ProcessedImage {
  large: Buffer;
  small: Buffer;
  /** Size in pixels of `large`. */
  width: number;
  height: number;
}

/**
 * Upright WebP versions at most 1600 and 400 pixels wide or tall. Sharp leaves metadata out,
 * GPS position included, and reads only the first frame of an animation.
 */
export async function processImage(original: Buffer): Promise<ProcessedImage> {
  // From the bytes: the type the client declares proves nothing.
  const type = detectContentType(original);
  if (!type || !ACCEPTED_TYPES.includes(type)) {
    throw new UnsupportedMediaTypeException(
      'The image must be a JPEG, PNG or WebP',
      { errorCode: 'image_type' },
    );
  }

  const upright = sharp(original, {
    limitInputPixels: MAX_PIXELS,
    failOn: 'error',
  })
    .autoOrient()
    // No see-through pixels, whose look would depend on the page behind them.
    .flatten({ background: '#fff' });
  const fitting = (size: number) =>
    upright
      .clone()
      .resize({
        width: size,
        height: size,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp()
      .toBuffer({ resolveWithObject: true });

  try {
    const [large, small] = await Promise.all([fitting(1600), fitting(400)]);
    const { width, height } = large.info;
    return { large: large.data, small: small.data, width, height };
  } catch (cause) {
    throw new UnprocessableEntityException('The image could not be read', {
      errorCode: 'image_unreadable',
      cause,
    });
  }
}
