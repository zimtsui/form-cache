import * as StreamConsumers from 'node:stream/consumers';
import * as Undici from 'undici';
import { parse, type RequestRangeError, type RequestSyntaxError, type RequestTypeError } from '@zimtsui/form-stream';
import { meter, type StreamSizeError } from '@zimtsui/form-stream/meter';
import { FileCache } from './file-cache.ts';
import { MIMEType, TextDecoder } from 'node:util';



/**
 * @throws {@link StreamSizeError}
 * @throws {@link RequestRangeError}
 * @throws {@link RequestSyntaxError}
 * @throws {@link RequestTypeError}
 * @throws {@link TypeError}
 * @throws {@link SyntaxError}
 * @throws {@link FormCache.EntryCountError}
 */
export interface FormCache {
    (params: FormCache.Params): Promise<FormCache.Form>;
}
export namespace FormCache {
    export interface Options {
        maxTextEntrySizeByte?: number;
        maxTextEntryCount?: number;
        maxFileEntrySizeByte?: number;
        maxFileEntryCount?: number;
        fileCache: FileCache;
    }

    export class EntryCountError extends RangeError {}

    export function create({
        fileCache,
        maxTextEntrySizeByte = 1024 * 1024,
        maxTextEntryCount = 100,
        maxFileEntrySizeByte = 1024 * 1024 * 1024,
        maxFileEntryCount = 100,
    }: FormCache.Options): FormCache {
        return async ({
            bodyReadableStream,
            contentType,
            signal,
        }: FormCache.Params) => {
            await using ads = new AsyncDisposableStack();
            const entries: [string, Undici.FormDataEntryValue][] = [];
            const entryStream = parse(new MIMEType(contentType), bodyReadableStream, { signal });
            let textEntryCount = 0;
            let fileEntryCount = 0;
            for await (const { name, filename, contentType: entryType, chunks } of entryStream) {
                if (filename !== undefined) {
                    if (++fileEntryCount <= maxFileEntryCount) {} else
                        throw new EntryCountError(`File entry count is required to be at most ${maxFileEntryCount}.`);
                    const fileImage = ads.use(await fileCache({
                        stream: chunks.pipeThrough(meter(maxFileEntrySizeByte)),
                        fileName: filename,
                        mimeType: entryType ?? new MIMEType('text/plain'),
                        signal,
                    }));
                    const file = await fileImage.retrieve();
                    entries.push([name, file]);
                } else {
                    if (++textEntryCount <= maxTextEntryCount) {} else
                        throw new EntryCountError(`Text entry count is required to be at most ${maxTextEntryCount}.`);
                    const charset = entryType?.params.get('charset') ?? 'utf-8';
                    const decoder = (() => {
                        try {
                            return new TextDecoder(charset, { ignoreBOM: true });
                        } catch (error) {
                            if (error instanceof RangeError)
                                throw new SyntaxError(`Unsupported charset for multipart field ${name}.`, { cause: error });
                            else throw error;
                        }
                    })();
                    const bytes = await StreamConsumers.arrayBuffer(chunks.pipeThrough(meter(maxTextEntrySizeByte)));
                    entries.push([name, decoder.decode(bytes)]);
                }
            }
            return new FormCache.Form(ads, entries);
        };
    }

    export interface Params {
        bodyReadableStream: ReadableStream<Uint8Array>;
        contentType: string;
        signal?: AbortSignal;
    }

    export class Form extends Undici.FormData implements AsyncDisposable {
        protected ads: AsyncDisposableStack;

        public constructor(
            ads: AsyncDisposableStack,
            entries: [string, Undici.FormDataEntryValue][],
        ) {
            super();
            for (const [name, value] of entries) this.append(name, value);
            this.ads = ads.move();
        }

        public async [Symbol.asyncDispose]() {
            await this.ads.disposeAsync();
        }
    }
}
