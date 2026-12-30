import { tr } from '../i18n/translation.service';

/** Same limits as the API (TicketAttachmentService). The API stays the authority: it checks the file content. */
export const ATTACHMENT_MAX_BYTES = 5 * 1024 * 1024;
export const ATTACHMENT_MAX_FILES = 5;
export const ATTACHMENT_ACCEPT = '.pdf,.png,.jpg,.jpeg,.gif,.webp,application/pdf,image/png,image/jpeg,image/gif,image/webp';

const ALLOWED_EXTENSIONS = ['pdf', 'png', 'jpg', 'jpeg', 'gif', 'webp'];

export interface AttachmentSelection {
  files: File[];
  errors: string[];
}

/** Adds the new files to the current list. A file that breaks a rule is left out and gets an error message. */
export function selectAttachments(current: readonly File[], incoming: readonly File[]): AttachmentSelection {
  const files = [...current];
  const errors: string[] = [];
  for (const file of incoming) {
    const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (files.length >= ATTACHMENT_MAX_FILES) {
      errors.push(tr('5 fichiers au maximum par message.'));
      break;
    }
    if (!ALLOWED_EXTENSIONS.includes(extension)) {
      errors.push(`${file.name} : ${tr('type non autorisé (PDF, PNG, JPEG, GIF ou WebP).')}`);
    } else if (file.size === 0) {
      errors.push(`${file.name} : ${tr('fichier vide.')}`);
    } else if (file.size > ATTACHMENT_MAX_BYTES) {
      errors.push(`${file.name} : ${tr('fichier de plus de 5 Mo.')}`);
    } else {
      files.push(file);
    }
  }
  return { files, errors };
}

export function formatFileSize(bytes: number | undefined | null): string {
  if (bytes == null || bytes < 0) return '';
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} Mo`;
}
