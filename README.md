# form-cache

[![NPM Version](https://img.shields.io/npm/v/@zimtsui/form-cache?style=flat-square)](https://www.npmjs.com/package/@zimtsui/form-cache)

## Interfaces

-   `BlobCache` saves a `ReadableStream` into cache, and opens it as a `Blob`.
-   `FileCache` saves a `ReadableStream` into cache, and opens it as a `File`.
-   `StreamCache` saves a `ReadableStream` into cache, and opens it as a `ReadableStream`.

## Implementations

-   `FormCache` saves all file entries of a `multipart/form-data` into `FileCache` and saves all text entries into memory, and opens them as a `globalThis.FormData`.
-   `RequestFormCache` saves a `globalThis.Request` of `multipart/form-data` into `FormCache`, and opens it as a `globalThis.FormData`.
-   `LocalBlobCache` is an implementation of `BlobCache` which saves a `ReadableStream` into file system.
-   `BlobFileCache` is an implementation of `FileCache` which saves a `ReadableStream` into `BlobCache`.
-   `BlobStreamCache` is an implementation of `StreamCache` which saves a `ReadableStream` into `BlobCache`.

## Requirements

-   GNU Core Utilities

## Compromises

Only ASCII is supported for `multipart/form-data` form charset. Refer to [`@zimtsui/form-stream`](https://github.com/zimtsui/form-stream) for all compromises about `multipart/form-data` parsing.
