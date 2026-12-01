import type { MIMEType } from 'node:util';


export interface BlobCache {
    (params: BlobCache.Params): Promise<BlobCache.Image>;
}

export namespace BlobCache {
    export interface Params {
        stream: ReadableStream<Uint8Array<ArrayBuffer>>;
        mimeType?: MIMEType;
        signal?: AbortSignal;
    }

    export interface Image extends AsyncDisposable {
        retrieve(): Promise<Blob>;
    }

}
