import { StreamCache } from './stream-cache.ts';
import { BlobCache } from './blob-cache.ts';



export namespace BlobStreamCache {

    export function create(blobCache: BlobCache): StreamCache {
        return async (stream, signal) => {
            const blobImage = await blobCache({ stream, signal });
            return new BlobStreamCache.Image(blobImage);
        };
    }

    export class Image implements StreamCache.Image {

        /**
         * @param blobImage Ownership transferred
         */
        public constructor(
            protected blobImage: BlobCache.Image,
        ) {}

        public async retrieve(): Promise<ReadableStream<Uint8Array<ArrayBuffer>>> {
            const blob = await this.blobImage.retrieve();
            return blob.stream();
        }

        public async [Symbol.asyncDispose](): Promise<void> {
            await this.blobImage[Symbol.asyncDispose]();
        }
    }

}
