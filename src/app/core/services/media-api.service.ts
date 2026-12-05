import { inject, Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { Api } from '../../api/api';
import { MediaAssetDto } from '../../api/models';
import { downloadFile } from '../../api/fn/media-assets/download-file';
import { getById4 } from '../../api/fn/media-assets/get-by-id-4';

@Injectable({ providedIn: 'root' })
export class MediaApiService {
  private readonly api = inject(Api);

  getMetadata(id: string): Observable<MediaAssetDto> {
    return this.api.invoke(getById4, { id });
  }

  download(id: string): Observable<Blob> {
    return this.api.invoke(downloadFile, { id }).pipe(map((blob) => blob as unknown as Blob));
  }
}
