import { ATTACHMENT_MAX_SIZE_BYTES, ATTACHMENT_NAME_MAX_LENGTH, ATTACHMENT_PROGRAM_EXTENSIONS, ATTACHMENT_VIDEO_EXTENSIONS, getFileExtension } from '@/shared/limits';

const PICTURE_MAX_SIZE = 4096;
const PICTURE_QUALITY = 0.8;

// These can move, and drawing one anew would keep only its first picture.
const KEPT_PICTURE_TYPES = ['image/gif', 'image/webp'];

type PreparedFile = { file: Blob; fileName: string; isPicture: boolean };
export type AttachmentRefusal = 'attachment-program-unsupported' | 'attachment-video-unsupported' | 'attachment-too-large' | 'attachment-limit-exceeded' | 'message:invalid-file';
type Refusal = { refusalKey: AttachmentRefusal };

// Drawn anew, a picture is smaller and no longer says where it was taken.
async function convertPicture(file: File): Promise<PreparedFile | null> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, PICTURE_MAX_SIZE / Math.max(bitmap.width, bitmap.height));
    const [width, height] = [Math.ceil(bitmap.width * scale), Math.ceil(bitmap.height * scale)];
    const canvas = new OffscreenCanvas(width, height);
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const picture = await canvas.convertToBlob({ type: 'image/webp', quality: PICTURE_QUALITY });

    // Safari cannot write WebP and gives a PNG instead.
    const extension = picture.type.replace('image/', '.');

    const name = file.name.replace(/\.[^.]*$/, '').slice(0, ATTACHMENT_NAME_MAX_LENGTH - extension.length);
    return { file: picture, fileName: name + extension, isPicture: true };
  } catch {
    // It is sent as it is, like any other file.
    return null;
  }
}

export async function prepareAttachment(file: File): Promise<PreparedFile | Refusal> {
  const extension = getFileExtension(file.name);
  if (ATTACHMENT_PROGRAM_EXTENSIONS.has(extension)) return { refusalKey: 'attachment-program-unsupported' };
  if (ATTACHMENT_VIDEO_EXTENSIONS.has(extension)) return { refusalKey: 'attachment-video-unsupported' };
  const isKeptPicture = KEPT_PICTURE_TYPES.includes(file.type);
  const picture = file.type.startsWith('image/') && !isKeptPicture ? await convertPicture(file) : null;
  const prepared = picture ?? { file, fileName: file.name, isPicture: isKeptPicture };
  if (prepared.file.size === 0) return { refusalKey: 'message:invalid-file' };
  if (prepared.file.size > ATTACHMENT_MAX_SIZE_BYTES) return { refusalKey: 'attachment-too-large' };
  return prepared;
}

// What is dropped or pasted. A copied text of an office program comes with a picture of itself.
export function getTransferredFiles({ types, items }: DataTransfer): File[] {
  if (types.includes('text/plain') && types.includes('text/html')) return [];

  return [...items]
    .filter((item) => item.kind === 'file' && !item.webkitGetAsEntry()?.isDirectory)
    .map((item) => item.getAsFile())
    .filter((file) => file !== null);
}

// A browser leaves the page for a file that is dropped where nothing takes it.
export function refuseDroppedFile(e: DragEvent): void {
  if (e.defaultPrevented || !e.dataTransfer?.types.includes('Files')) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = 'none';
}
