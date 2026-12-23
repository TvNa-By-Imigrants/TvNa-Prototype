export function redactRequestUrl(url: string): string {
  const redactedShare = url.replace(
    /(^|\/api\/v1\/plans\/shared\/)[^/?]+(?=\/|\?|$)/,
    (_match, prefix: string) => `${prefix}[REDACTED]`,
  );
  return redactedShare.replace(
    /([?&](?:uploadReceipt|upload_receipt|imageUploadReceipt|photoUploadReceipts|receipt|signature|api_key|apiKey)=)[^&#]*/gi,
    (_match, prefix: string) => `${prefix}[REDACTED]`,
  );
}

export function redactSensitiveText(value: string): string {
  return value.replace(
    /(["']?(?:uploadReceipt|upload_receipt|imageUploadReceipt|photoUploadReceipts|receipt|signature|api_key|apiKey)["']?\s*[=:]\s*["']?)([^"'\s&,;}]+)/gi,
    (_match, prefix: string) => `${prefix}[REDACTED]`,
  );
}
