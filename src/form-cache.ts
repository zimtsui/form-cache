import * as StreamConsumers from 'node:stream/consumers';
import { FormSyntaxError, parse, type FormRangeError, type FormTypeError } from '@zimtsui/form-stream';
import { meter } from '@zimtsui/form-stream/meter';
import { FileCache } from './file-cache.ts';
import { MIMEType, TextDecoder } from 'node:util';



/**
 * @throws {@link FormRangeError}
 * @throws {@link FormSyntaxError}
 * @throws {@link FormTypeError}
 * @throws {@link FormCache.EntryCountError}
 * @throws {@link FormCache.TextEntryTotalSizeError}
 * @throws {@link FormCache.TextEntryCharsetError}
 */
export interface FormCache {
    (params: FormCache.Params): Promise<FormCache.Form>;
}
export namespace FormCache {
    export interface Options {
        maxTextEntryTotalSizeByte?: number;
        maxEntryTotalCount?: number;
        fileCache: FileCache;
    }

    export class EntryCountError extends RangeError {}
    export class TextEntryTotalSizeError extends RangeError {}
    export class TextEntryCharsetError extends TypeError {}

    export function create({
        fileCache,
        maxTextEntryTotalSizeByte = 1024 * 1024,
        maxEntryTotalCount = 100,
    }: FormCache.Options): FormCache {
        return async ({
            bodyReadableStream,
            contentType,
            signal,
        }: FormCache.Params) => {
            await using ads = new AsyncDisposableStack();
            const entries: [string, File | string][] = [];
            const entryStream = (() => {
                try {
                    return parse(new MIMEType(contentType), bodyReadableStream, { signal });
                } catch (e) {
                    if (e instanceof TypeError)
                        throw new FormSyntaxError(`Invalid form content type: ${contentType}.`, { cause: e });
                    else throw e;
                }
            })();
            let textEntryTotalSize = 0;
            let entryCount = 0;
            for await (const { name, filename, contentType: entryType, chunks } of entryStream) {
                if (++entryCount <= maxEntryTotalCount) {} else
                    throw new EntryCountError(`Entry count is required to be at most ${maxEntryTotalCount}.`);
                if (filename !== undefined) {
                    const fileImage = ads.use(await fileCache({
                        stream: chunks,
                        fileName: filename,
                        mimeType: entryType ?? new MIMEType('text/plain'),
                        signal,
                    }));
                    const file = await fileImage.retrieve();
                    entries.push([name, file]);
                } else {
                    const charset = entryType?.params.get('charset') ?? 'utf-8';
                    const decoder = (() => {
                        try {
                            return new TextDecoder(charset, { ignoreBOM: true });
                        } catch (error) {
                            if (error instanceof RangeError)
                                throw new TextEntryCharsetError(`Unsupported charset for form field ${name}.`, { cause: error });
                            else throw error;
                        }
                    })();
                    const limit = maxTextEntryTotalSizeByte - textEntryTotalSize;
                    const bytes = await StreamConsumers.arrayBuffer(chunks.pipeThrough(meter(limit, { StreamSizeError: TextEntryTotalSizeError })));
                    textEntryTotalSize += bytes.byteLength;
                    entries.push([name, decoder.decode(bytes)]);
                }
            }
            return new FormCache.Form(ads, entries);
        };
    }

    export interface Params {
        bodyReadableStream: ReadableStream<Uint8Array<ArrayBuffer>>;
        contentType: string;
        signal?: AbortSignal;
    }

    export class Form extends FormData implements AsyncDisposable {
        protected ads: AsyncDisposableStack;

        public constructor(
            ads: AsyncDisposableStack,
            entries: [string, File | string][],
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
