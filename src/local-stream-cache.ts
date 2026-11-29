import { StreamCache } from './stream-cache.ts';
import { BlobCache } from './blob-cache.ts';



export namespace LocalStreamCache {

    export function create(blobCache: BlobCache): StreamCache {
        return async (stream, signal) => {
            const blobImage = await blobCache({ stream, signal });
            return new LocalStreamCache.Image(blobImage);
        };
    }

    export class Image implements StreamCache.Image {

        /**
         * @param blobImage Ownership transferred
         */
        public constructor(
            protected blobImage: BlobCache.Image,
        ) {}

        public async retrieve(): Promise<ReadableStream<Uint8Array>> {
            const blob = await this.blobImage.retrieve();
            return blob.stream();
        }

        public async [Symbol.asyncDispose](): Promise<void> {
            await this.blobImage[Symbol.asyncDispose]();
        }
    }

}
