import OSS from 'ali-oss';
import assert from 'node:assert';
import * as StreamConsumers from 'node:stream/consumers';
import { BlobCache } from './blob-cache.ts';
import * as Undici from 'undici';
import { randomUUID } from 'node:crypto';


export namespace AliyunBlobCache {
    export interface Options {
        oss: OSS;
        prefix?: string;
    }

    export function create({ oss, prefix }: Options): BlobCache {
        return async ({ stream, mimeType, signal }: BlobCache.Params) => {
            await using ads = new AsyncDisposableStack();
            const name = (prefix ?? '') + randomUUID();

            let size = 0;
            const measureStream = new TransformStream<Uint8Array, Uint8Array>({
                transform(chunk, controller) {
                    size += chunk.byteLength;
                    controller.enqueue(chunk);
                }
            });

            const putHeaders = new Undici.Headers();
            const contentType = mimeType?.toString();
            if (contentType !== undefined) putHeaders.set('Content-Type', contentType);
            const putUrl = await oss.signatureUrlV4('PUT', 60, { headers: Object.fromEntries(putHeaders) }, name);
            const putRequestInit: Undici.RequestInit = {
                method: 'PUT', duplex: 'half', signal, headers: putHeaders,
                body: stream.pipeThrough(measureStream),
            };
            const putRequest = new Undici.Request(putUrl, putRequestInit);
            const putResponse = ads.adopt(await Undici.fetch(putRequest), r => r.body?.cancel().catch(() => {}));
            assert(putResponse.ok);

            ads.defer(async () => {
                const deleteUrl = await oss.signatureUrlV4('DELETE', 60, {}, name);
                const deleteRequest = new Undici.Request(deleteUrl, { method: 'DELETE' });
                const deleteResponse = await Undici.fetch(deleteRequest);
                await deleteResponse.body?.cancel().catch(() => {});
                assert(deleteResponse.ok);
            });

            return new AliyunBlobCache.Image(ads, oss, name, size, mimeType?.toString());
        };
    }


    export class Image implements BlobCache.Image {
        protected ads: AsyncDisposableStack;

        public constructor(
            ads: AsyncDisposableStack,
            protected oss: OSS,
            protected name: string,
            protected size: number,
            protected contentType?: string,
        ) {
            this.ads = ads.move();
        }

        public async retrieve(): Promise<Blob> {
            return new AliyunBlobCache.Blob(this.oss, this.name, 0, this.size, this.contentType);
        }

        public async [Symbol.asyncDispose](): Promise<void> {
            await this.ads.disposeAsync();
        }

    }


    export class Blob extends globalThis.Blob {

        public constructor(
            protected oss: OSS,
            protected name: string,
            protected begin: number, protected end: number,
            contentType?: string,
        ) {
            super([], { type: contentType });
        }

        public override slice(begin = 0, end = this.size, contentType = this.type): AliyunBlobCache.Blob {
            if (begin < 0) begin = Math.max(this.size + begin, 0);
            if (begin > this.size) begin = this.size;
            if (end < 0) end = Math.max(this.size + end, 0);
            if (end > this.size) end = this.size;
            if (end < begin) end = begin;
            return new AliyunBlobCache.Blob(this.oss, this.name, this.begin + begin, this.begin + end, contentType);
        }

        public override get size(): number {
            return this.end - this.begin;
        }

        public override stream(): ReadableStream<Uint8Array<ArrayBuffer>> {
            if (this.size) {} else return new globalThis.Blob([]).stream();
            const transformStream = new TransformStream<Uint8Array, Uint8Array<ArrayBuffer>>();
            (async () => {
                await using ads = new AsyncDisposableStack();
                const headers = new Undici.Headers();
                headers.append('Range', `bytes=${this.begin}-${this.end-1}`);
                const getUrl = await this.oss.signatureUrlV4('GET', 60, {}, this.name);
                const getRequest = new Undici.Request(getUrl, { method: 'GET', headers });
                const getResponse = ads.adopt(await Undici.fetch(getRequest), r => r.body?.cancel().catch(() => {}));
                assert(getResponse.ok);
                assert(getResponse.body);
                await getResponse.body.pipeTo(transformStream.writable);
            })().catch(e => transformStream.writable.abort(e)).catch(() => {});
            return transformStream.readable;
        }

        public override async arrayBuffer(): Promise<ArrayBuffer> {
            return await StreamConsumers.arrayBuffer(this.stream());
        }

        public override async bytes(): Promise<Uint8Array<ArrayBuffer>> {
            return await StreamConsumers.bytes(this.stream());
        }

        public override async text(): Promise<string> {
            return await StreamConsumers.text(this.stream());
        }

        public override textStream(): ReadableStream<string> {
            const textDecoderStream = new TextDecoderStream();
            return this.stream().pipeThrough(textDecoderStream);
        }
    }

}
