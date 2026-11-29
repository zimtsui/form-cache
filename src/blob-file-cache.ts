import type { FileCache } from './file-cache.ts';
import { BlobCache } from './blob-cache.ts';



export namespace BlobFileCache {

    export function create(blobCache: BlobCache): FileCache {
        return async ({
            stream,
            fileName,
            mimeType,
            signal,
        }: FileCache.Params) => {
            const image = await blobCache({ stream, mimeType, signal });
            return new BlobFileCache.Image(image, fileName);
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
