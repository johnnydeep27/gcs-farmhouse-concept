import { getImage } from 'astro:assets';
import { getEntry } from 'astro:content';
import type { ImageMetadata } from 'astro';
import details from './asset-usage.json';

export type AssetId = keyof typeof details;
const raw = import.meta.glob<ImageMetadata>(
  [
    '/.review/photography/originals/*.png',
    '!/.review/photography/originals/A01-farmhouse-arrival.png',
    '!/.review/photography/originals/A07-shared-dining.png',
  ], { import: 'default' },
);

export async function rendition(id: AssetId, widths: number[], priority = false) {
  const record = await getEntry('assets', id);
  if (!record) throw new Error('Unknown asset ' + id);
  const file = raw['/.review/photography/originals/' + record.data.filename];
  if (!file) throw new Error('Missing reviewed original for ' + id);
  const src = await file();
  if (src.width !== record.data.width || src.height !== record.data.height) {
    throw new Error('Image properties differ from the manifest for ' + id);
  }
  const variants = [...new Set(widths.map((width) => Math.min(width, src.width)))];
  const formats = priority ? ['webp', 'jpeg', 'avif'] as const : ['webp', 'jpeg'] as const;
  const sources = await Promise.all(formats.map(async (format) => {
    const images = await Promise.all(variants.map((width) => getImage({
      src, width, format, quality: format === 'avif' ? 45 : format === 'webp' ? 76 : id === 'A01' ? 69 : 78,
    })));
    return {
      url: images.at(-1)!.src,
      medium: images[Math.floor(images.length / 2)].src,
      srcset: images.map((image, index) => image.src + ' ' + variants[index] + 'w').join(', '),
    };
  }));
  const width = variants[Math.floor(variants.length / 2)];
  const height = Math.round(src.height * width / src.width);
  return {
    webp: sources[0], jpeg: sources[1], avif: sources[2], width, height,
    caption: record.data.caption, alt: details[id][1],
  };
}
