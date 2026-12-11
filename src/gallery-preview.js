// Crop previews only. The source media and full-size viewers stay intact.
export const PREVIEW_RATIO = 16 / 9;

function videoBounds(image) {
  const sample = document.createElement('canvas');
  sample.width = 192;
  sample.height = Math.max(1, Math.round(sample.width * image.height / image.width));
  const ctx = sample.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, sample.width, sample.height);
  const { data } = ctx.getImageData(0, 0, sample.width, sample.height);
  const black = (x, y) => {
    const i = (y * sample.width + x) * 4;
    return Math.max(data[i], data[i + 1], data[i + 2]) < 18;
  };
  const column = x => {
    let count = 0;
    for (let y = 0; y < sample.height; y++) if (black(x, y)) count++;
    return count / sample.height > .98;
  };
  const row = y => {
    let count = 0;
    for (let x = 0; x < sample.width; x++) if (black(x, y)) count++;
    return count / sample.width > .98;
  };
  let left = 0, right = 0, top = 0, bottom = 0;
  while (left < sample.width * .35 && column(left)) left++;
  while (right < sample.width * .35 && column(sample.width - right - 1)) right++;
  while (top < sample.height * .35 && row(top)) top++;
  while (bottom < sample.height * .35 && row(sample.height - bottom - 1)) bottom++;
  // Only paired, nearly symmetric black borders count as letterboxing.
  if (Math.min(left, right) < 2 || Math.abs(left - right) > sample.width * .04) left = right = 0;
  if (Math.min(top, bottom) < 2 || Math.abs(top - bottom) > sample.height * .04) top = bottom = 0;
  return { x: left / sample.width * image.width, y: top / sample.height * image.height,
    width: (sample.width - left - right) / sample.width * image.width,
    height: (sample.height - top - bottom) / sample.height * image.height };
}

export function createGalleryPreview(image, trimVideoBorders = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 432;
  const ctx = canvas.getContext('2d');
  let bounds = { x: 0, y: 0, width: image.width, height: image.height };
  if (trimVideoBorders) {
    try { bounds = videoBounds(image); } catch { /* Cover still works if pixel access is unavailable. */ }
  }
  const scale = Math.max(canvas.width / bounds.width, canvas.height / bounds.height);
  ctx.drawImage(image, bounds.x, bounds.y, bounds.width, bounds.height,
    (canvas.width - bounds.width * scale) / 2, (canvas.height - bounds.height * scale) / 2,
    bounds.width * scale, bounds.height * scale);
  return canvas;
}
