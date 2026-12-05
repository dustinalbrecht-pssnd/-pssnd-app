export async function profileImageData(file, banner = false) {
  if (!file) return undefined;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) {
    throw Error('Bitte JPEG, PNG oder WebP mit höchstens 10 MB wählen.');
  }
  const image = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = banner ? 900 : 320;
  canvas.height = banner ? 300 : 320;
  const scale = Math.max(canvas.width / image.width, canvas.height / image.height);
  const width = image.width * scale;
  const height = image.height * scale;
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.fillStyle = '#09090d';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  try {
    ctx.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
    for (const quality of [0.85, 0.72, 0.59, 0.46, 0.33]) {
      const result = canvas.toDataURL('image/jpeg', quality);
      if (result.length <= 135_000) return result;
    }
  } finally { image.close(); }
  throw Error('Das Bild konnte nicht ausreichend komprimiert werden.');
}
