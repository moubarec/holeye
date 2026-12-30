import { describe, expect, it } from 'vitest';
import { ATTACHMENT_MAX_BYTES, formatFileSize, selectAttachments } from './ticket-attachments';

const file = (name: string, size = 10) => new File([new Uint8Array(size)], name);

describe('selectAttachments', () => {
  it('keeps allowed files', () => {
    const result = selectAttachments([], [file('a.pdf'), file('b.PNG')]);
    expect(result.files.map((f) => f.name)).toEqual(['a.pdf', 'b.PNG']);
    expect(result.errors).toEqual([]);
  });

  it('refuses a type that is not allowed, an empty file and a big file', () => {
    const result = selectAttachments([], [file('virus.exe'), file('empty.pdf', 0), new File([new Uint8Array(ATTACHMENT_MAX_BYTES + 1)], 'big.pdf')]);
    expect(result.files).toEqual([]);
    expect(result.errors.length).toBe(3);
  });

  it('stops at 5 files', () => {
    const current = ['1', '2', '3', '4'].map((n) => file(`${n}.pdf`));
    const result = selectAttachments(current, [file('5.pdf'), file('6.pdf')]);
    expect(result.files.length).toBe(5);
    expect(result.errors.length).toBe(1);
  });
});

describe('formatFileSize', () => {
  it('formats bytes, kilobytes and megabytes', () => {
    expect(formatFileSize(500)).toBe('500 o');
    expect(formatFileSize(2048)).toBe('2 Ko');
    expect(formatFileSize(1572864)).toBe('1,5 Mo');
    expect(formatFileSize(undefined)).toBe('');
  });
});
