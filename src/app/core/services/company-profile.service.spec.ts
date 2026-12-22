import '@angular/compiler';
import { Injector, runInInjectionContext } from '@angular/core';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { Api } from '../../api/api';
import { CompanyProfileService } from './company-profile.service';

function setup(bulkResponse: unknown) {
  const api = {
    invoke: vi.fn((fn: any) => (fn.PATH.endsWith('/bulk') ? of(bulkResponse) : of([])))
  };
  const injector = Injector.create({ providers: [{ provide: Api, useValue: api }] });
  const service = runInInjectionContext(injector, () => new CompanyProfileService());
  return { service, api };
}

describe('CompanyProfileService.bulkAddressOps', () => {
  it('reloads addresses when every operation succeeds', () => {
    const { service, api } = setup({ createdIds: [], deletedIds: [], updatedIds: ['a-1'], errors: [] });
    const next = vi.fn();
    service.bulkAddressOps([{ type: 'UPDATE', id: 'a-1' }]).subscribe({ next });
    expect(next).toHaveBeenCalled();
    expect(api.invoke).toHaveBeenCalledTimes(2);
  });

  it('turns partial failures reported with HTTP 200 into an error', () => {
    const { service } = setup({ createdIds: [], deletedIds: [], updatedIds: [], errors: ['Adresse introuvable'] });
    const error = vi.fn();
    service.bulkAddressOps([{ type: 'UPDATE', id: 'a-1' }]).subscribe({ error });
    expect(error).toHaveBeenCalledTimes(1);
    expect((error.mock.calls[0][0] as Error).message).toContain('Adresse introuvable');
  });
});
