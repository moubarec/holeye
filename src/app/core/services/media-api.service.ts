import { tr } from '../i18n/translation.service';
import { inject, Injectable } from '@angular/core';
import { Observable, map } from "rxjs";
import { Api } from '../../api/api';
import { MediaAssetDto } from '../../api/models';
import { filenameFromContentDisposition } from '../utils/format';
import { mediaControllerDownloadFile as downloadFile } from '../../api/fn/media-assets/media-controller-download-file';
import { mediaControllerGetById as getById4 } from '../../api/fn/media-assets/media-controller-get-by-id';
import { mediaControllerGetByType as getByType } from '../../api/fn/media-assets/media-controller-get-by-type';

@Injectable({ providedIn: "root" })
export class MediaApiService {
  private readonly api = inject(Api);

  getMetadata(id: string): Observable<MediaAssetDto> {
    return this.api.invoke(getById4, { id });
  }

  listByType(type: MediaAssetDto["fileType"]): Observable<MediaAssetDto[]> {
    return this.api.invoke(getByType, { type });
  }

  download(id: string): Observable<Blob> {
    return this.api.invoke(downloadFile, { id }).pipe(map((blob) => blob as unknown as Blob));
  }

  /** Download body plus the backend filename when "Content-Disposition" is present. */
  downloadNamed(id: string, fallbackFilename: string): Observable<{ blob: Blob; filename: string }> {
    return this.api.invoke$Response(downloadFile, { id }).pipe(
      map((response) => ({
        blob: response.body as unknown as Blob,
        filename: filenameFromContentDisposition(response.headers.get('content-disposition')) || fallbackFilename
      }))
    );
  }
}
