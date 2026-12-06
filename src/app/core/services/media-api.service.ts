import { inject, Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { Api } from '../../api/api';
import { MediaAssetDto } from '../../api/models';
import { mediaControllerDownloadFile as downloadFile } from '../../api/fn/media-assets/media-controller-download-file';
import { mediaControllerGetById as getById4 } from '../../api/fn/media-assets/media-controller-get-by-id';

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
