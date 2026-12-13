export interface CompressedImage {
  blob: Blob;
  mimeType: 'image/webp' | 'image/jpeg';
  sizeBytes: number;
  width: number;
  height: number;
}

export interface ImageCompressionOptions {
  maxDimension?: number;
  maxBytes?: number;
}

export interface IImageCompressor {
  compress(
    file: Blob,
    options?: ImageCompressionOptions,
  ): Promise<CompressedImage>;
}
