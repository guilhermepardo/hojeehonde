import sharp from 'sharp';
import { processImage } from './process-image.js';

const picture = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: '#c33' } });

describe('processImage', () => {
  it('makes upright WebP versions without metadata', async () => {
    const original = await picture(2000, 1000)
      .withExif({ IFD0: { Make: 'Phone' } })
      .withMetadata({ orientation: 6 }) // taken with the phone on its side
      .jpeg()
      .toBuffer();

    const { large, small } = await processImage(original);

    const metadata = await sharp(large).metadata();
    expect(metadata).toMatchObject({
      format: 'webp',
      width: 800,
      height: 1600,
    });
    expect(metadata.exif).toBeUndefined();
    expect(metadata.orientation).toBeUndefined();
    expect(await sharp(small).metadata()).toMatchObject({
      width: 200,
      height: 400,
    });
  });

  it('never enlarges', async () => {
    const { large } = await processImage(
      await picture(300, 200).png().toBuffer(),
    );
    expect(await sharp(large).metadata()).toMatchObject({
      width: 300,
      height: 200,
    });
  });

  it('refuses other types, whatever they are called', async () => {
    await expect(
      processImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')),
    ).rejects.toMatchObject({ status: 415 });
  });

  it('refuses a damaged image', async () => {
    const png = await picture(300, 200).png().toBuffer();
    await expect(processImage(png.subarray(0, 60))).rejects.toMatchObject({
      status: 422,
    });
  });

  it('refuses an image with too many pixels', async () => {
    const bomb = await picture(10_000, 6_000).png().toBuffer();
    await expect(processImage(bomb)).rejects.toMatchObject({ status: 422 });
  });
});
