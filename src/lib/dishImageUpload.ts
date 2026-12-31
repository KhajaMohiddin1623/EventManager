import { getSupabaseClient } from './supabase';

/**
 * Compresses any uploaded File or base64 data URL to a compact JPEG blob + data URL
 * so uploads stay fast on mobile and fallback cleanly if Storage isn't provisioned yet.
 */
async function compressToJpeg(
  source: File | string,
  maxWidth = 900,
  quality = 0.82
): Promise<{ blob: Blob; dataUrl: string }> {
  const objectUrl = typeof source === 'string' ? source : URL.createObjectURL(source);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read image file.'));
      el.src = objectUrl;
    });

    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable.');
    ctx.drawImage(img, 0, 0, width, height);

    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Image compression failed.'))),
        'image/jpeg',
        quality
      );
    });
    return { blob, dataUrl };
  } finally {
    if (typeof source !== 'string') {
      URL.revokeObjectURL(objectUrl);
    }
  }
}

/**
 * Compresses and saves a dish image to Supabase Storage ('dish-images').
 * Falls back cleanly to a compact JPEG data URL if the bucket hasn't been created yet.
 */
export async function saveDishImage(
  source: File | string,
  dishName: string
): Promise<{ url: string; storage: 'bucket' | 'inline' }> {
  const { blob, dataUrl } = await compressToJpeg(source);
  const slug =
    dishName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40) || 'dish';
  const filePath = `${slug}-${Date.now()}.jpg`;

  try {
    const sb = getSupabaseClient();
    const { error } = await sb.storage
      .from('dish-images')
      .upload(filePath, blob, { contentType: 'image/jpeg', upsert: false });
    if (!error) {
      const { data } = sb.storage.from('dish-images').getPublicUrl(filePath);
      if (data?.publicUrl) {
        return { url: data.publicUrl, storage: 'bucket' };
      }
    }
  } catch {
    // Graceful inline compressed fallback
  }

  return { url: dataUrl, storage: 'inline' };
}
