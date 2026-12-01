import { BlobCache } from './blob-cache.ts';


export interface FileCache {
    (params: FileCache.Params): Promise<FileCache.Image>;
}

export namespace FileCache {
    export interface Params extends BlobCache.Params {
        fileName: string;
    }

    export interface Image extends BlobCache.Image, AsyncDisposable {
        retrieve(): Promise<File>;
    }

}
