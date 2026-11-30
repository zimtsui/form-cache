import * as Undici from 'undici';
import { type RequestRangeError, type RequestSyntaxError, type RequestTypeError } from '@zimtsui/form-stream';
import { type StreamSizeError } from '@zimtsui/form-stream/meter';
import { FormCache } from './form-cache.ts';



/**
 * @throws {@link StreamSizeError}
 * @throws {@link RequestRangeError}
 * @throws {@link RequestSyntaxError}
 * @throws {@link RequestTypeError}
 * @throws {@link TypeError}
 * @throws {@link SyntaxError}
 * @throws {@link FormCache.EntryCountError}
 */
export interface RequestFormCache {
    (request: Undici.Request): Promise<FormCache.Form>;
}
export namespace RequestFormCache {

    export function create(formCache: FormCache): RequestFormCache {
        return async (request: Undici.Request) => {
            const contentType = request.headers.get('content-type');
            if (contentType !== null) {} else throw new TypeError('`Content-Type` header is required.');
            if (request.body) {} else throw new TypeError('Request body is required.');
            if (request.bodyUsed) throw new TypeError('Request body is required not to be used.');
            return formCache({
                bodyReadableStream: request.body,
                contentType,
                signal: request.signal,
            });
        };
    }

}
