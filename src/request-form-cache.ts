import { type FormRangeError, type FormSyntaxError, type FormTypeError } from '@zimtsui/form-stream';
import { FormCache } from './form-cache.ts';



/**
 * @throws {@link FormRangeError}
 * @throws {@link FormSyntaxError}
 * @throws {@link FormTypeError}
 * @throws {@link FormCache.EntryCountError}
 * @throws {@link FormCache.TextEntryTotalSizeError}
 * @throws {@link FormCache.TextEntryCharsetError}
 */
export interface RequestFormCache {
    (request: Request): Promise<FormCache.Form>;
}
export namespace RequestFormCache {

    export function create(formCache: FormCache): RequestFormCache {
        return async (request: Request) => {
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
