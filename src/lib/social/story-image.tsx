import 'server-only';
import { ImageResponse } from 'next/og';
import sharp, { type OverlayOptions } from 'sharp';

/** The whole screen of a phone. The networks draw the profile on top and the reply box at the bottom. */
export const storySize = { width: 1080, height: 1920 } as const;
export type StoryText = { title: string; text?: string };
const clean = (value: string, max: number) => {
  // The image font has no emoji, and a missing one would leave an empty square.
  const text = value.replace(/[\p{Extended_Pictographic}\u200d\ufe0f\u{1f1e6}-\u{1f1ff}\u{1f3fb}-\u{1f3ff}]/gu, '').replace(/\s+/g, ' ').trim();
  return text.length > max ? `${text.slice(0, max - 1).replace(/\s\S*$/, '')}…` : text;
};

/** The photo inside a vertical frame, never cut: what is missing is filled with the photo itself, blurred. */
export async function storyImage(photo: Uint8Array, words?: StoryText): Promise<Buffer> {
  const { width, height } = storySize, input = await sharp(photo, { limitInputPixels: 40000000 }).rotate().toBuffer({ resolveWithObject: true });
  const ratio = input.info.width / input.info.height, vertical = Math.abs(ratio - width / height) < 0.02;
  const title = clean(words?.title ?? '', 70), text = clean(words?.text ?? '', 130);
  if (vertical && !title) return sharp(input.data).resize(width, height, { fit: 'cover' }).flatten({ background: '#101828' }).jpeg({ quality: 90 }).toBuffer();
  const background = await sharp(input.data).resize(width, height, { fit: 'cover' }).flatten({ background: '#101828' }).blur(45).modulate({ brightness: title ? 0.42 : 0.6 }).toBuffer();
  const area = title ? { top: 250, width: 920, height: 960 } : { top: 0, width, height };
  const inner = await sharp(input.data).resize(area.width, area.height, { fit: 'inside' }).toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = inner.info;
  const front = title ? await sharp(inner.data).ensureAlpha().composite([{ input: Buffer.from(`<svg width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="36" ry="36"/></svg>`), blend: 'dest-in' }]).png().toBuffer() : inner.data;
  const layers: OverlayOptions[] = [{ input: front, left: Math.round((width - w) / 2), top: Math.round(area.top + (area.height - h) / 2) }];
  if (title) layers.push({ input: await wordsLayer(title, text), left: 0, top: 1250 });
  return sharp(background).composite(layers).jpeg({ quality: 90 }).toBuffer();
}

async function wordsLayer(title: string, text: string): Promise<Buffer> {
  const image = new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '0 80px', color: '#FFFFFF', textAlign: 'center' }}>
      <div style={{ display: 'flex', justifyContent: 'center', fontSize: title.length > 40 ? 56 : 68, lineHeight: 1.15 }}>{title}</div>
      {text ? <div style={{ display: 'flex', justifyContent: 'center', marginTop: 26, fontSize: 40, lineHeight: 1.35, color: '#E4E7EC' }}>{text}</div> : null}
    </div>, { width: storySize.width, height: 380 });
  return Buffer.from(await image.arrayBuffer());
}
