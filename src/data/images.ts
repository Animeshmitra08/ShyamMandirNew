/* Bundled images (extracted from the original app recording). Replace the files in
   assets/images with high-resolution originals for production. */
import { getImageSource } from '../Services/Api';

export const LOCAL_IMAGES = {
  deity: require('../../assets/images/deity.jpg'),
  hero: require('../../assets/images/hero.jpg'),
  logo: require('../../assets/images/logo.png'),
  /** Cream mandala — login and registration background. */
  loginBg: require('../../assets/loginbg1.jpg'),
  post1: require('../../assets/images/post1.jpg'),
  post2: require('../../assets/images/post2.jpg'),
  sevaPushpa: require('../../assets/images/seva_pushpa.jpg'),
  sevaSnan: require('../../assets/images/seva_snan.jpg'),
  sevaTulsi: require('../../assets/images/seva_tulsi.jpg'),
  sevaSatsang: require('../../assets/images/seva_satsang.jpg'),
  templeSilhouette: require('../../assets/images/temple_silhouette.png'),
} as const;

export type LocalImageKey = keyof typeof LOCAL_IMAGES;

/**
 * Image source for `<Image>`:
 * - `asset:<key>` → bundled image
 * - full URIs (file:, http:, data:…) → passed through
 * - bare filenames from the API → /FileUpload/GetImage/<name> with the Bearer token
 */
export function img(src?: string | null): number | { uri: string; headers?: Record<string, string> } | undefined {
  if (!src) return undefined;
  if (src.startsWith('asset:')) return LOCAL_IMAGES[src.slice(6) as LocalImageKey];
  return getImageSource(src);
}
