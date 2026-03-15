/**
 * Process logo image: crop to center square, resize, compress to target size (KB), return data URL.
 * @param {File} file - Image file
 * @param {Object} options - { maxSizePx: number, maxSizeKb: number, jpegQuality: number }
 * @returns {Promise<string>} - data:image/jpeg;base64,... (suitable for img src and Firestore)
 */
export function processLogoToDataUrl(file, options = {}) {
  const maxSizePx = options.maxSizePx ?? 256;
  const maxSizeKb = options.maxSizeKb ?? 50;
  const initialQuality = options.jpegQuality ?? 0.8;

  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      try {
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        if (!w || !h) {
          reject(new Error('Invalid image dimensions'));
          return;
        }
        const size = Math.min(w, h);
        const sx = (w - size) / 2;
        const sy = (h - size) / 2;
        const outSize = Math.min(size, maxSizePx);
        if (outSize < 1) {
          reject(new Error('Image too small'));
          return;
        }

        const canvas = document.createElement('canvas');
        canvas.width = outSize;
        canvas.height = outSize;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas not supported'));
          return;
        }
        ctx.drawImage(img, sx, sy, size, size, 0, 0, outSize, outSize);

        const tryQuality = (quality) => {
          return new Promise((res) => {
            if (typeof canvas.toBlob !== 'function') {
              const dataUrl = canvas.toDataURL('image/jpeg', quality);
              const sizeKb = (dataUrl.length * 3) / 4 / 1024;
              res({ dataUrl, sizeKb });
              return;
            }
            canvas.toBlob(
              (blob) => {
                if (!blob) {
                  const dataUrl = canvas.toDataURL('image/jpeg', quality);
                  const sizeKb = (dataUrl.length * 3) / 4 / 1024;
                  res({ dataUrl, sizeKb });
                  return;
                }
                res({ blob, sizeKb: blob.size / 1024 });
              },
              'image/jpeg',
              quality
            );
          });
        };

        const attempt = (quality) => {
          tryQuality(quality).then((out) => {
            const sizeKb = out.sizeKb;
            const acceptSize = sizeKb <= maxSizeKb || quality <= 0.2;
            if (out.dataUrl) {
              if (acceptSize) resolve(out.dataUrl);
              else attempt(Math.max(0.2, quality - 0.15));
              return;
            }
            if (!out.blob) {
              reject(new Error('Failed to compress image. Try a different image format.'));
              return;
            }
            if (acceptSize) {
              const reader = new FileReader();
              reader.onloadend = () => {
                const result = reader.result;
                if (result && typeof result === 'string') resolve(result);
                else reject(new Error('Failed to read image data'));
              };
              reader.onerror = () => reject(new Error('Failed to read image'));
              reader.readAsDataURL(out.blob);
              return;
            }
            attempt(Math.max(0.2, quality - 0.15));
          }).catch(reject);
        };

        attempt(initialQuality);
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to load image. Try a different file (e.g. JPEG or PNG).'));
    };
    img.src = url;
  });
}
