import { resolveVisibleClips } from '../timeline/resolver';
import type { Clip, Timeline } from '../project/types';

export type FrameDescriptorFrame = {
  clipId: string;
  assetId: string;
  sourceTime: number;
};

export type FrameDescriptor = {
  frames: FrameDescriptorFrame[];
  captions: Clip[];
};

export type Canvas2DRenderInput = {
  canvas: HTMLCanvasElement;
  time: number;
  frames: Array<{ clip: Clip; image: CanvasImageSource }>;
  captions: Clip[];
  background?: string;
};

export const buildFrameDescriptor = (timeline: Timeline, time: number): FrameDescriptor => {
  const visible = resolveVisibleClips(timeline, time);

  return {
    frames: [...visible.video, ...visible.overlays]
      .filter(({ clip }) => Boolean(clip.assetId))
      .map(({ clip, sourceTime }) => ({
        clipId: clip.id,
        assetId: clip.assetId as string,
        sourceTime
      })),
    captions: visible.captions
  };
};

export const renderCaptions = (ctx: CanvasRenderingContext2D, captions: Clip[], width: number, height: number): void => {
  for (const caption of captions) {
    const style = caption.style ?? {};
    const fontSize = typeof style.fontSize === 'number' ? style.fontSize : Math.max(28, Math.round(width / 28));
    const text = caption.text ?? '';
    const paddingX = 24;
    const paddingY = 14;
    const y = typeof style.y === 'number' ? style.y : height - fontSize * 2.2;

    ctx.save();
    ctx.font = `700 ${fontSize}px Inter, ui-sans-serif, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const measured = ctx.measureText(text);
    const boxWidth = Math.min(width - 32, measured.width + paddingX * 2);
    const boxHeight = fontSize + paddingY * 2;
    const x = width / 2 - boxWidth / 2;

    ctx.fillStyle = 'rgba(6, 10, 14, 0.72)';
    roundRect(ctx, x, y - boxHeight / 2, boxWidth, boxHeight, 8);
    ctx.fill();

    ctx.fillStyle = typeof style.color === 'string' ? style.color : '#ffffff';
    ctx.fillText(text, width / 2, y);
    ctx.restore();
  }
};

export const renderCanvas2DFrame = ({ canvas, frames, captions, background = '#05070a' }: Canvas2DRenderInput): void => {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const width = canvas.width;
  const height = canvas.height;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);

  if (frames.length > 0) {
    frames.forEach(({ clip, image }) => {
      drawContain(ctx, image, width, height, clip.transform);
    });
  } else {
    ctx.fillStyle = '#101820';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#90a4b8';
    ctx.font = '600 18px Inter, ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Import a video or scrub the timeline', width / 2, height / 2);
  }

  renderCaptions(ctx, captions, width, height);
};

export class Canvas2DCompositor {
  readonly kind = 'canvas2d' as const;

  render(input: Canvas2DRenderInput): void {
    renderCanvas2DFrame(input);
  }
}

export const canvas2DCompositor = new Canvas2DCompositor();

const drawContain = (
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource,
  width: number,
  height: number,
  transform: Clip['transform'] = {}
): void => {
  const sourceWidth =
    'videoWidth' in image
      ? image.videoWidth
      : 'naturalWidth' in image
        ? image.naturalWidth
        : 'width' in image
          ? Number(image.width)
          : width;
  const sourceHeight =
    'videoHeight' in image
      ? image.videoHeight
      : 'naturalHeight' in image
        ? image.naturalHeight
        : 'height' in image
          ? Number(image.height)
          : height;
  const scale = Math.min(width / sourceWidth, height / sourceHeight);
  const clipScale = transform.scale ?? 1;
  const targetWidth = (transform.width ?? sourceWidth * scale) * clipScale;
  const targetHeight = (transform.height ?? sourceHeight * scale) * clipScale;
  const x =
    transform.width || transform.height ? width / 2 + (transform.x ?? 0) : (width - targetWidth) / 2 + (transform.x ?? 0) + targetWidth / 2;
  const y =
    transform.width || transform.height
      ? height / 2 + (transform.y ?? 0)
      : (height - targetHeight) / 2 + (transform.y ?? 0) + targetHeight / 2;
  const rotateRadians = ((transform.rotate ?? 0) * Math.PI) / 180;

  ctx.save();
  ctx.globalAlpha = transform.opacity ?? 1;
  ctx.translate(x, y);
  if (rotateRadians) ctx.rotate(rotateRadians);
  ctx.drawImage(image, -targetWidth / 2, -targetHeight / 2, targetWidth, targetHeight);
  ctx.restore();
};

const roundRect = (ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number): void => {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
};
