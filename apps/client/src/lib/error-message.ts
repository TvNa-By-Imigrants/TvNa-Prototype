import { ERROR_CODES, type ErrorCode } from "@repo/contracts"

import type { TranslationKey } from "@/i18n"
import { ApiRequestError } from "@/lib/api"

// Exhaustive on purpose: a new contract code fails typecheck until mapped.
const ERROR_MESSAGE_KEYS: Record<ErrorCode, TranslationKey> = {
  VALIDATION_ERROR: "errors.invalidRequest",
  BAD_REQUEST: "errors.invalidRequest",
  UNAUTHORIZED: "errors.signInRequired",
  SESSION_REVOKED: "errors.signInRequired",
  FORBIDDEN: "errors.forbidden",
  NOT_FOUND: "errors.notFound",
  POST_NOT_FOUND: "errors.notFound",
  COMMENT_NOT_FOUND: "errors.notFound",
  PLACE_NOT_FOUND: "errors.placeUnavailable",
  CONFLICT: "errors.conflict",
  RATE_LIMITED: "errors.rateLimited",
  UPSTREAM_UNAVAILABLE: "errors.unavailable",
  UPSTREAM_INVALID_RESPONSE: "errors.unavailable",
  UPLOAD_RECEIPT_INVALID: "errors.uploadFailed",
  UPLOAD_INVALID_FORMAT: "errors.uploadInvalidFormat",
  UPLOAD_INVALID_ASSET: "errors.uploadFailed",
  UPLOAD_NOT_CONFIGURED: "errors.unavailable",
  INTERNAL_SERVER_ERROR: "errors.generic",
  FIELD_NOT_EDITABLE: "errors.generic",
  EMAIL_TAKEN: "errors.generic",
  UNKNOWN_ROLE: "errors.generic",
  USER_NOT_FOUND: "errors.generic",
  NO_DATA: "errors.generic",
}

function isErrorCode(code: string): code is ErrorCode {
  return Object.hasOwn(ERROR_CODES, code)
}

/**
 * Translation key for an API error, chosen by its contract `code`.
 * Returns null for unknown codes and non-API errors; pass your own fallback.
 */
export function errorMessageKey(error: unknown): TranslationKey | null {
  if (!(error instanceof ApiRequestError) || !error.code) return null
  return isErrorCode(error.code) ? ERROR_MESSAGE_KEYS[error.code] : null
}
