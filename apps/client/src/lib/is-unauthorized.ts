import { ApiRequestError } from "./api"

/** True when the server says there is no usable session. */
export function isUnauthorizedError(error: unknown): boolean {
  return (
    error instanceof ApiRequestError &&
    (error.statusCode === 401 ||
      error.code === "UNAUTHORIZED" ||
      error.code === "SESSION_REVOKED")
  )
}
