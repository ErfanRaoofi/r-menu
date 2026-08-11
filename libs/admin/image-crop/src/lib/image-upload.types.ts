export type ImageUploadPreset = 'logo' | 'cover' | 'square' | 'wide';

export interface ImageUploadFieldConfig {
  /** Crop frame aspect ratio (width / height). Null = freeform square default. */
  aspectRatio: number;
  maxDimension: number;
  /** Prefer PNG for logos with transparency; otherwise WebP. */
  mimeType?: 'image/webp' | 'image/jpeg' | 'image/png';
}

export const IMAGE_UPLOAD_PRESETS: Record<ImageUploadPreset, ImageUploadFieldConfig> = {
  logo: { aspectRatio: 1, maxDimension: 512, mimeType: 'image/webp' },
  cover: { aspectRatio: 16 / 9, maxDimension: 1920, mimeType: 'image/webp' },
  square: { aspectRatio: 1, maxDimension: 1200, mimeType: 'image/webp' },
  wide: { aspectRatio: 4 / 3, maxDimension: 1400, mimeType: 'image/webp' },
};
