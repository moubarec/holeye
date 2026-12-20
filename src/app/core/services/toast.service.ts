import { tr } from '../i18n/translation.service';
import { Injectable, signal } from '@angular/core';
import { ToastMessage } from '../models/ui.models';

@Injectable({ providedIn: "root" })
export class ToastService {
  private readonly counter = { value: 0 };
  readonly messages = signal<ToastMessage[]>([]);

  success(title: string, message?: string): void {
    this.push("success", title, message);
  }

  error(title: string, message?: string): void {
    this.push("error", title, message);
  }

  info(title: string, message?: string): void {
    this.push("info", title, message);
  }

  warning(title: string, message?: string): void {
    this.push("warning", title, message);
  }

  dismiss(id: number): void {
    this.messages.update((messages) => messages.filter((message) => message.id !== id));
  }

  clear(): void {
    this.messages.set([]);
  }

  private push(type: ToastMessage["type"], title: string, message?: string): void {
    const id = ++this.counter.value;
    this.messages.update((messages) => [...messages, { id, type, title, message }]);
    setTimeout(() => this.dismiss(id), type === "error" ? 8000 : 5000);
  }
}
