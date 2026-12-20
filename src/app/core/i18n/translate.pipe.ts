import { Pipe, inject } from '@angular/core';
import { TranslationService } from './translation.service';

@Pipe({ name: 'translate', standalone: true, pure: false })
export class TranslatePipe {
  private readonly translation = inject(TranslationService);

  transform(key: string, params?: Record<string, string | number | null | undefined>): string {
    return this.translation.translate(key, params);
  }
}
