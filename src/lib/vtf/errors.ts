export type VtfErrorCode =
  | 'invalid-header'
  | 'invalid-signature'
  | 'invalid-dimensions'
  | 'invalid-mipmap-count'
  | 'invalid-resource-table'
  | 'missing-image-resource'
  | 'truncated-data'
  | 'unsupported-format'
  | 'unsupported-version'
  | 'canceled'
  | 'internal';

export class VtfError extends Error {
  readonly code: VtfErrorCode;

  constructor(code: VtfErrorCode, message: string) {
    super(message);
    this.name = 'VtfError';
    this.code = code;
  }
}
