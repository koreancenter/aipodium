import { sanitizeSvg, svgToSafeDataUrl } from './securitySanitizer';

export const ACCEPTED_IMAGE_FILE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg'] as const;
export const ACCEPTED_IMAGE_INPUT_ACCEPT = '.png,.jpg,.jpeg,.webp,.gif,.svg,image/png,image/jpeg,image/webp,image/gif,image/svg+xml';
export const MAX_IMAGE_UPLOAD_BYTES = 10 * 1024 * 1024; // 10MB

export interface ProcessedImageAsset {
  src: string;
  alt: string;
  isSvg: boolean;
  defaultWidth?: string | null;
}

export function isSupportedImageFile(file: File | null | undefined): boolean {
  if (!file) return false;
  const type = (file.type || '').toLowerCase();
  const name = (file.name || '').toLowerCase();
  if (
    type === 'image/png' ||
    type === 'image/jpeg' ||
    type === 'image/jpg' ||
    type === 'image/webp' ||
    type === 'image/gif' ||
    type === 'image/svg+xml'
  ) {
    return true;
  }
  return ACCEPTED_IMAGE_FILE_EXTENSIONS.some((ext) => name.endsWith(ext));
}

export function isSvgFile(file: File): boolean {
  const type = (file.type || '').toLowerCase();
  const name = (file.name || '').toLowerCase();
  return type === 'image/svg+xml' || name.endsWith('.svg');
}

export function stripFileExtension(filename: string): string {
  return filename.replace(/\.[^/.]+$/, '').trim() || '이미지';
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('이미지 데이터를 읽을 수 없습니다.'));
      }
    };
    reader.onerror = () => {
      reject(reader.error || new Error('이미지 파일을 불러오지 못했습니다.'));
    };
    reader.readAsDataURL(file);
  });
}

export async function processImageOrSvgFile(file: File): Promise<ProcessedImageAsset> {
  if (!isSupportedImageFile(file)) {
    throw new Error('PNG, JPG, WEBP, SVG 형식의 이미지 파일만 삽입할 수 있습니다.');
  }
  if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
    throw new Error('이미지 파일 크기는 10MB 이하만 삽입할 수 있습니다.');
  }

  const alt = stripFileExtension(file.name || '이미지');

  if (isSvgFile(file)) {
    const rawText = typeof file.text === 'function' ? await file.text() : await readFileTextFallback(file);
    const safeSvg = sanitizeSvg(rawText);
    const dataUrl = safeSvg ? svgToSafeDataUrl(safeSvg) : null;
    if (!dataUrl) {
      throw new Error('유효하고 안전한 SVG 파일만 삽입할 수 있습니다.');
    }
    const hasExplicitWidth = /\bwidth\s*=\s*["']\s*\d+/i.test(safeSvg);
    return {
      src: dataUrl,
      alt,
      isSvg: true,
      defaultWidth: hasExplicitWidth ? null : '320px',
    };
  }

  const dataUrl = await readFileAsDataUrl(file);
  if (!/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,/i.test(dataUrl)) {
    throw new Error('지원되지 않는 이미지 데이터 형식입니다.');
  }

  return {
    src: dataUrl,
    alt,
    isSvg: false,
    defaultWidth: null,
  };
}

function readFileTextFallback(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(reader.error || new Error('SVG 파일을 읽을 수 없습니다.'));
    reader.readAsText(file, 'utf-8');
  });
}

export function processRawSvgMarkup(rawMarkup: string, alt = 'SVG 그래픽'): ProcessedImageAsset | null {
  const safeSvg = sanitizeSvg(rawMarkup);
  if (!safeSvg) return null;
  const dataUrl = svgToSafeDataUrl(safeSvg);
  if (!dataUrl) return null;
  const hasExplicitWidth = /\bwidth\s*=\s*["']\s*\d+/i.test(safeSvg);
  return {
    src: dataUrl,
    alt,
    isSvg: true,
    defaultWidth: hasExplicitWidth ? null : '320px',
  };
}
