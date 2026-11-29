import type { FileCache } from './file-cache.ts';
import { BlobCache } from './blob-cache.ts';
import { LocalBlobCache } from './local-blob-cache.ts';



export namespace LocalFileCache {

    export function create(tempDirPath: string): FileCache {
        const localBlobCache = LocalBlobCache.create(tempDirPath);

        return async ({
            stream,
            fileName,
            mimeType,
            signal,
        }: FileCache.Params) => {
            const image = await localBlobCache({ stream, mimeType, signal });
            return new LocalFileCache.Image(image, fileName);
        };
    }

    export class Image implements FileCache.Image {

        /**
         * @param blobImage Ownership transferred
         */
        public constructor(
            protected blobImage: BlobCache.Image,
            protected fileName: string,
        ) {}

        public async retrieve(): Promise<File> {
            const blob = await this.blobImage.retrieve();
            return new File([blob], this.fileName, { type: blob.type });
        }

        public async [Symbol.asyncDispose](): Promise<void> {
            await this.blobImage[Symbol.asyncDispose]();
        }
    }

}
