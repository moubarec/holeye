import { describe, expect, it } from 'vitest';
import { ConfirmService } from './confirm.service';

describe('ConfirmService', () => {
  it('resolves true when accepted and closes the dialog', async () => {
    const service = new ConfirmService();
    const answer = service.confirm('Enregistrer ?');
    expect(service.current()?.message).toBe('Enregistrer ?');
    service.accept();
    await expect(answer).resolves.toBe(true);
    expect(service.current()).toBeNull();
  });

  it('resolves false when cancelled', async () => {
    const service = new ConfirmService();
    const answer = service.confirm('Supprimer ce produit ?');
    service.cancel();
    await expect(answer).resolves.toBe(false);
  });

  it('uses the danger tone for destructive messages and primary otherwise', () => {
    const service = new ConfirmService();
    void service.confirm('Supprimer cette adresse ?');
    expect(service.current()?.tone).toBe('danger');
    void service.confirm('Envoyer ce devis au client par e-mail ?');
    expect(service.current()?.tone).toBe('primary');
    void service.confirm({ message: 'Envoyer ?', tone: 'danger' });
    expect(service.current()?.tone).toBe('danger');
  });

  it('answers "no" to a question replaced by a new one', async () => {
    const service = new ConfirmService();
    const first = service.confirm('Première ?');
    void service.confirm('Seconde ?');
    await expect(first).resolves.toBe(false);
    expect(service.current()?.message).toBe('Seconde ?');
  });
});
