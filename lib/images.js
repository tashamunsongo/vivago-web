import { supabase } from './supabase';

export const STORE_BUCKET = 'store-images';

function loadBitmap(file) {
  if (typeof createImageBitmap === 'function') return createImageBitmap(file);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not read that picture.'));
    img.src = URL.createObjectURL(file);
  });
}

// Shrinks a photo in the browser before uploading, so pages load fast on mobile data
// and storage stays small.
export async function resizeImage(file, maxSize = 1000, quality = 0.82) {
  const bitmap = await loadBitmap(file);
  const width = bitmap.width || bitmap.naturalWidth;
  const height = bitmap.height || bitmap.naturalHeight;
  const scale = Math.min(1, maxSize / Math.max(width, height));
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff'; // transparent PNGs get a white background
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
  if (!blob) throw new Error('Could not process that picture.');
  return blob;
}

// Uploads into the store's own folder and returns the public address of the picture.
const PICTURE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export async function uploadStoreImage(restaurantId, file, kind = 'item') {
  if (!PICTURE_TYPES.includes(file.type)) throw new Error('Please choose a JPG, PNG or WEBP picture.');
  if (file.size > 10 * 1024 * 1024) throw new Error('That picture is over 10 MB.');
  const blob = await resizeImage(file, kind === 'logo' ? 500 : 1000);
  const path = `${restaurantId}/${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const { error } = await supabase.storage
    .from(STORE_BUCKET)
    .upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
  if (error) throw new Error(error.message);
  const { data } = supabase.storage.from(STORE_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

// Best effort: deletes an old picture so storage does not fill up with unused files.
export async function removeStoreImage(url) {
  if (!url) return;
  const marker = `/${STORE_BUCKET}/`;
  const i = url.indexOf(marker);
  if (i === -1) return;
  const path = url.slice(i + marker.length).split('?')[0];
  try {
    await supabase.storage.from(STORE_BUCKET).remove([path]);
  } catch {}
}
