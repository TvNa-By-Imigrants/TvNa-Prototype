# Photo Uploads Implementation Plan (D16)

**Status:** Revised after `Photo_review.md` and user decisions; implementation not started.
**Track:** D16, separate from T4. T4 has been reviewed and merged into `main` (user-confirmed).
**Base:** Re-check the current `main` revision and working tree before implementation.

This plan covers secure browser-to-Cloudinary uploads, post photos, profile avatars, the shared `PhotoUpload` component, migration of existing Base64 records, and safe cleanup. It does not authorize implementation, production database changes, or production deployment by itself.

---

## 1. Confirmed requirements and decisions

| Topic | Confirmed direction |
|---|---|
| Upload transport | Signed direct upload: the browser sends image bytes to Cloudinary; the server issues signatures and never exposes the API secret. |
| New image source | Device file selection only. Remove the `PhotoUpload` pasted-URL option. New image writes must be verified Cloudinary uploads. |
| Post photos | Up to **10 images per post**. `post.image` remains the first photo URL (or empty); `post.photos` stores the URL list. |
| Profile avatar | One image per profile, stored in `user.image`. Replacing/removing an avatar is supported. |
| Formats | PNG, JPEG, and WebP only. Reject GIF, video, and other formats. |
| Per-file size | No application-defined maximum. Cloudinary/account limits remain the actual ceiling. A direct upload cannot be stopped by this server before Cloudinary receives its bytes. |
| Existing Base64 data | Do not disturb it while implementing the uploader. Migrate existing Base64 values to Cloudinary URLs before the production release; verify before replacing/clearing each old value. |
| Base64 compatibility | Do not add a compatibility path for old clients. New server write validation rejects `data:` URLs. Deploy the new client and server together; old clients that still send Base64 may fail. |
| Cleanup | Clean up abandoned and replaced Cloudinary assets, but only after verifying they are not referenced by any user or post. Use a 24-hour grace period and dry-run first. |

### Recommended implementation details

- Upload post files only during post submission and an avatar only during profile save. Track each selected file independently as pending, uploading, uploaded-but-unverified, verified, failed, or cancelled. On retry, keep known successful/verified uploads and retry only failed or ambiguous files; for an ambiguous upload, call the verify endpoint with the same receipt before requesting a new intent. Do not create the post until all selected uploads are verified. If the operation is cancelled, leave unreferenced assets for the reference-safe orphan sweep.
- Keep `PhotoUpload` presentation-focused: device selection, local preview, replace/remove, loading, and error state. It passes a `File` to its parent; the parent owns upload timing and the post/avatar purpose. It must not upload directly or choose a Cloudinary folder. Remove pasted-URL behavior.
- Do not add a custom file-size rejection. Client-side checks are bypassable and would contradict the approved no-app-cap decision. The server may inspect Cloudinary metadata after upload, but there is no app size threshold to compare it against. Use Cloudinary account limits, authenticated signatures, rate limits, and usage monitoring to control abuse and cost.
- Verify exact Cloudinary folder behavior, signed upload parameters, format restrictions, and account-level upload limits against the configured Cloudinary account and current official documentation. A preset does **not** provide a per-preset file-size limit. Do not describe a browser MIME check as server-side security.

---

## 2. Current implementation facts

Verified against the repository during plan review; re-check paths before implementation:

| Area | Current behavior |
|---|---|
| Post file handling | `apps/client/src/components/page/create-post/photos.ts` creates object-URL previews and converts selected files to Base64 in `uploadPhotos`. `PHOTO_LIMIT` is 4; accepted types are PNG/JPEG/WebP; the UI limits files to 5 MB each. |
| Post submit | `apps/client/src/components/page/create-post/create-post-dialog.tsx` sends `photos` and duplicates the first photo in `image` to `POST /api/v1/posts`. |
| Post contract/storage | `packages/contracts/src/posts.ts` currently caps `photos` at 4 and accepts arbitrary strings. `apps/server/src/modules/posts/posts.service.ts` writes `image` and `photos` into the existing `post` table. `apps/server/src/db/schema.ts` defines `image` as `text` and `photos` as `text[]`. |
| Avatar | `apps/client/src/components/page/profile/edit-profile-dialog.tsx` converts PNG/JPEG to Base64 and sends it to `PUT /api/v1/users/me`. It has no client file-size check. The server validates updates in `apps/server/src/modules/users/users.schemas.ts` and stores `image` in the existing `user.image` text column. |
| Shared picker | `apps/client/src/components/molecules/form/photo-upload.tsx` converts files to Base64, allows PNG/JPEG/WebP/GIF, defaults to 5 MB, and accepts pasted URLs. `apps/client/src/components/ui/form/photo-upload-field.tsx` wraps it. No live callsite was found during review. |
| Body size | `apps/server/src/app.module.ts` configures a 2 MB JSON body limit. Base64 expansion makes the current 5 MB client limits unsuitable for JSON uploads, especially multiple photos. Direct upload avoids sending image bytes through this API. |
| Cloudinary config | `.env.example` contains placeholders for `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`. No server code currently uses Cloudinary, and `docker-compose.prod.yml` does not pass Cloudinary settings to the server. `CLOUDINARY_URL` may be supported by the official SDK; verify before documenting/configuring it. |
| Existing image URLs | Existing static and seeded Cloudinary URLs must continue to render. Migration targets only Base64 `data:` values; it must not rewrite other existing URLs. |

No database column change is required merely to replace a Base64 value with a URL. Cleanup must use Cloudinary asset metadata and exact URL-reference checks; do not rely on an unverified URL-to-public-ID parser or add parallel ID arrays without a reviewed need.

---

## 3. Architecture and security requirements

1. Add the official `cloudinary` Node SDK to `apps/server` only. The browser uploads with `fetch`/`FormData`; it must never receive `CLOUDINARY_API_SECRET` or `CLOUDINARY_URL`.
2. Keep Cloudinary I/O in an effectful server module/service, following `docs/adr/0001-effect-ts-adoption.md`. Controllers adapt services with `runEffect`; do not add provider I/O to the pure domain layer.
3. Use server-issued signatures for authenticated requests. The client may request only a fixed purpose (`post` or `avatar`). The server chooses the Cloudinary cloud, image resource type, allowed formats, folder, and unique public ID. Do not accept client-chosen folders or public IDs. Set overwrite behavior to prevent reusing a signed request to replace an existing asset where supported.
4. Signature responses may contain the public API key, cloud name, timestamp, signature, and the exact server-approved upload parameters. They must never contain the API secret. Scope signatures to an authenticated user and an intended purpose; rate-limit signature issuance.
5. Configure the provider to accept image resources only, and restrict formats to PNG/JPEG/WebP. Cloudinary treats GIF as an image resource, so `resource_type=image` alone does not reject GIF; the format allowlist must also exclude it. Verify the signed parameters/preset cannot be overridden by client-supplied values.
6. After upload, verify the Cloudinary resource on the server before persisting its URL: authenticated owner/purpose folder, actual resource type, actual format, and canonical secure URL must match. Reject external URLs, fabricated URLs, `data:` URLs, GIF, and video in new writes. This metadata verification is post-upload and cannot prevent upload transfer or provider charges.
7. Map provider/validation errors to stable codes in `@repo/contracts` and the existing REST error envelope. Do not return or log provider secrets, signed request details beyond what the client needs, raw credentials, or unfiltered provider errors.
8. Use existing `user.image`, `post.image`, and `post.photos` for stored secure URLs unless implementation review demonstrates a required schema change. Keep API output/read paths compatible so existing static and seeded URLs still render.
9. Cleanup must be reference-safe. For a candidate asset, obtain its trusted `public_id` and canonical `secure_url` from Cloudinary, check that URL against `user.image`, `post.image`, and every element in `post.photos`, and delete only when unreferenced and older than 24 hours. Never trust a client-supplied public ID as sufficient authorization to delete.

### Proposed API shape

- `POST /api/v1/uploads/signature`: authenticated; accepts only `purpose: "post" | "avatar"`. The server generates a unique public ID and purpose/user-scoped folder. It returns the signed Cloudinary parameters, public ID, and a server-authenticated upload receipt. The client cannot provide or override the folder, public ID, allowed formats, or resource type.
- `POST /api/v1/uploads/verify`: authenticated; accepts an upload receipt and looks up the corresponding asset using Cloudinary Admin API. If it exists and is valid, return its canonical secure URL. If it is not present yet, return a stable not-ready response so the client can retry or obtain a new intent. This resolves the ambiguous case where Cloudinary received a file but the browser did not receive the upload response.
- Upload receipt: a signed token bound to the current user, purpose, generated public ID/folder, exact approved upload parameters, and expiry no more than 24 hours after issue. Encode versioned claims as base64url JSON and append an HMAC-SHA256 MAC. Derive a purpose-specific key from server-only `BETTER_AUTH_SECRET` (for example, HMAC it with the context string `tvna-cloudinary-upload-receipt-v1`); do not return the key or use the Cloudinary API secret for this separate token. The receipt is a bearer proof: accept it only on the matching authenticated write, redact it from logs, and never expose it in post/profile responses. No new database table is required solely for receipts.
- **Receipt reuse policy:** Upload receipts are stateless and reusable by the same authenticated user for the same purpose until expiry. A receipt authorizes referencing one specific verified Cloudinary asset; it does not authorize modifying, replacing, or overwriting that asset. Every write independently validates the receipt MAC, expiry, authenticated user, purpose, public ID, canonical URL, and current Cloudinary resource metadata. Receipts are not consumed after successful writes, and no receipt-consumption table is required. This supports retries after ambiguous responses and allows the same uploaded image to be referenced by multiple records. Reference-safe cleanup must retain an asset while any user or post record references it.
- Client upload result: retain `{ secureUrl, uploadReceipt }` for each successful file. `POST /api/v1/posts` receives `photos` and an equally sized `photoUploadReceipts` array in matching order; `image` must equal the first photo URL (or be empty when there are no photos). `PUT /api/v1/users/me` receives `image` and `imageUploadReceipt` together for a replacement; `image: null` removes the avatar and requires no receipt. Ordinary profile edits omit both image fields.
- Before any write, the server verifies the receipt MAC using constant-time comparison, expiry, authenticated user, purpose, generated public ID/folder, exact signed parameters, and URL. It then fetches the resource through Cloudinary Admin API using the receipt's public ID and checks ownership namespace, canonical `secure_url`, `resource_type=image`, and actual PNG/JPEG/WebP format. Only verified secure URLs are persisted. Reject a receipt presented by another user, for another purpose, or with a different URL.
- Keep the stored/read API image representation as URLs. Add only the request fields needed for receipts to `packages/contracts`; do not store receipt tokens in the database or expose them in post/profile responses.
- Do not add a client-facing destroy endpoint in the initial patch. Failed, cancelled, or removed uploads are cleaned by the server-side orphan sweep after the grace period. Avatar replacement/removal queues the previous asset for the same safe sweep; cleanup failure must not undo the profile change.

This protocol proves that the application issued an upload intent for the authenticated user and purpose, then independently verifies that the asset exists in Cloudinary and matches that intent. Use constant-time HMAC comparison and the official SDK for provider signatures/API calls. Tests must cover receipt tampering, expiry, cross-user/purpose use, mismatched URL/public ID, not-yet-uploaded assets, and invalid provider metadata.

### Asset lifecycle

1. **Intent issued:** the authenticated server returns Cloudinary parameters and an expiring upload receipt.
2. **Uploaded:** Cloudinary has received the file; the client retains its secure URL and receipt. If a response is ambiguous, verify the existing receipt/resource before issuing another intent where possible; otherwise let any unreferenced duplicate be handled by the sweep.
3. **Verified and referenced:** the server verifies the receipt and Cloudinary metadata, then persists the URL with the post/avatar update.
4. **Unreferenced candidate:** the upload exists but is not present in any `user.image`, `post.image`, or `post.photos` value. This includes cancelled drafts, failed writes, and replaced images.
5. **Deleted:** after at least 24 hours and after any upload receipt has expired, a dry-run-reviewed server cleanup rechecks all references and removes only safe candidates.

This lifecycle uses Cloudinary metadata and database reference checks; it does not require a separate asset table. A failed or cancelled upload is not deleted immediately because the application may not know whether a concurrent write committed.

---

## 4. Ordered implementation phases

Keep D16 separate from unrelated T4/refactor work. Rebase/check against the then-current `main`; do not assume the old `215ac93` baseline is current. Each phase should be reviewed and tested before the next begins.

### Phase 0 — Baseline and Cloudinary account preflight

1. Confirm the repository is clean and record the current `main` revision and baseline test counts.
2. Inspect Cloudinary account configuration without printing secrets: cloud name, folder mode, allowed signed-upload settings, format allowlist support, account upload ceilings, current usage, and Admin API access.
3. Confirm `CLOUDINARY_URL` SDK support and define a single configuration rule: either the URL or the three individual variables, with deterministic precedence and startup validation. Ensure local/test runs do not require production secrets; production must not silently enable uploads with missing credentials.
4. Confirm the credential has not been exposed; rotate it before production use if necessary. Keep credentials in server-only environment configuration.
5. Characterize existing post, avatar, and `PhotoUpload` behavior; identify all localization strings and tests that assert Base64 or the 4-photo limit.
6. Verify that the configured Cloudinary account has no unsigned upload path that bypasses the intended format/folder restrictions. Record the chosen folder mode and the exact signed parameters used by the receipt protocol.

**Acceptance:** baseline is recorded; Cloudinary restrictions and effective account limits are documented; secrets are not printed; client timing/purpose is explicit; no application or database changes have been made.

### Phase 1 — Server Cloudinary configuration and signed upload service

1. Add the `cloudinary` dependency to `apps/server/package.json` only.
2. Add server configuration for `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, and optional SDK-supported `CLOUDINARY_URL`. Pass the variables only to the `server` service in `docker-compose.prod.yml`; update `.env.example` with placeholders and comments. Never use `VITE_` variables for secrets.
3. Add `apps/server/src/modules/uploads/` and register it in `apps/server/src/app.module.ts`. Keep provider operations in an Effect-based service.
4. Implement the authenticated signature endpoint. The server fixes purpose-specific folder/public ID, generates the upload receipt, signs only approved image parameters/formats, and returns no secret. Confirm folder/public-ID semantics against the account's Cloudinary folder mode.
5. Implement a reusable receipt/resource verifier using the Cloudinary SDK Admin API. It verifies receipt HMAC/expiry/user/purpose, the expected public ID and folder, resource type `image`, allowed format PNG/JPEG/WebP, exact canonical `secure_url`, and provider metadata before post/avatar writes.
6. Add rate limiting for signature issuance and stable error codes in `packages/contracts` as required. Ensure logs redact secrets and do not include signatures or credentials.
7. Tests at the REST boundary: unauthenticated/invalid-purpose requests fail; user cannot select folder/public ID; signature output contains no secret; verify returns a canonical URL for a valid uploaded asset and a stable not-ready response for an asset not yet uploaded; tampered/expired/cross-user/cross-purpose receipts fail; invalid provider metadata, GIF, video, foreign-folder assets, mismatched URLs, and provider failures are rejected; provider failures map to stable errors.

**Acceptance:** authenticated users receive signatures scoped to their own fixed purpose; secret values remain server-only; service verifies metadata; production Compose passes config to the server; server tests pass.

### Phase 2 — Shared browser upload helper and component behavior

1. Add a client helper such as `apps/client/src/lib/cloudinary-upload.ts`. It requests a signature/receipt from the application API, sends the file directly to Cloudinary using `FormData`, and returns `{ secureUrl, uploadReceipt }`.
2. Use `resource_type=image`; do not send a Cloudinary secret from the browser. Restrict format selection to PNG/JPEG/WebP. Do not impose an application file-size cap. Explain that account/provider limits still apply and can reject a large file.
3. Add `AbortSignal`, progress/loading state where practical, and clear handling of cancellation, Cloudinary errors, and signature/API errors. Do not turn aborts into misleading upload failures.
4. Make `PhotoUpload` a selector/preview component: emit the selected `File` to its parent, revoke local object URLs, and expose remove/loading/error behavior. It does not call Cloudinary or accept pasted URLs; the parent supplies the upload purpose and starts upload on save/submit.
5. Tests: mock app signature and Cloudinary upload requests; success returns the canonical URL/receipt; unsupported formats and GIF/video fail without upload; cancellation/error states render correctly; no Base64 reader, pasted-URL path, or API secret is used. Do not test a client-side file-size limit because none is part of the requirements.

**Acceptance:** helper returns `{ secureUrl, uploadReceipt }`; picker only selects/previews device images and delegates purpose/timing to its parent; formats are PNG/JPEG/WebP; abort/error behavior is covered.

### Phase 3 — Post photos

1. In `apps/client/src/components/page/create-post/photos.ts`, change `PHOTO_LIMIT` to 10, retain object-URL previews and cleanup, and replace Base64 conversion with Cloudinary upload results. Update the input/drop validation, error copy, and tests for 10/11 files.
2. In `create-post-dialog.tsx`, upload selected files as part of submit, preserve preview order, and submit verified secure URLs with matching receipts. Keep `image` equal to the first photo URL, or `''` when there are no photos. Abort active transfers if the dialog is cancelled/unmounted.
3. Track each file independently through pending/uploading/uploaded-but-unverified/verified/failed/cancelled. Use bounded upload concurrency (start at 3); retain known successful results if another file fails, and retry only failed/ambiguous files. For an ambiguous response, call `/api/v1/uploads/verify` using the existing receipt before requesting a new intent. Do not call `createPost` until all ten-or-fewer selected images have verified URLs/receipts. If the user removes a successfully uploaded photo or cancels the draft, it becomes eligible for the safe 24-hour sweep.
4. Update `packages/contracts/src/posts.ts` and server write validation to allow up to 10 verified image references, reject `data:` and external URLs, and preserve the existing empty-image/text-only behavior. Require one valid `photoUploadReceipts` entry per `photos` URL, in matching order, for the caller's `post` purpose.
5. Verify the post service writes the same URLs into `post.photos` and the correct leading image into `post.image`. No Base64 data is persisted for new posts.
6. Tests: one and multiple uploads; exactly 10 accepted and 11 rejected; image remains first photo; URL/receipt order preserved; invalid/external/Base64/GIF/video/expired receipt rejected; partial failure retries only failed files; cancel/remove/post-create failure leaves no referenced asset eligible for deletion; existing feed invalidation/toast/close behavior remains.

**Acceptance:** a post with up to 10 device images persists Cloudinary HTTPS URLs in both fields as applicable; API and UI reject Base64 and pasted URLs; no migration of old rows occurs in this phase.

### Phase 4 — Profile avatar and shared `PhotoUpload`

1. In `edit-profile-dialog.tsx`, upload a selected avatar during save, send one verified Cloudinary URL and its `imageUploadReceipt` to `PUT /api/v1/users/me`, and preserve remove-avatar behavior (`image: null`, no receipt). No more than one avatar is stored per user.
2. Update `apps/server/src/modules/users/users.schemas.ts` and client API types/contracts so an image replacement requires a matching verified Cloudinary receipt; omitting `image` still leaves it unchanged and `null` removes it.
3. Keep `PhotoUpload` presentation-only as defined in Phase 2. There are no current callsites; test the component/wrapper without inventing unrelated consumers.
4. After a successful avatar replacement/removal, queue the previous Cloudinary asset for cleanup. The sweeper must wait until it is at least 24 hours old and verify that no post or user still references its URL. Cleanup failure must not undo the profile update.
5. Tests: avatar upload sends a verified URL/receipt; remove sends null; ordinary profile edits omit image and receipt; invalid formats and upload failures do not update the profile; replacing an avatar does not delete a URL referenced elsewhere; `PhotoUpload` has no pasted-URL behavior.

**Acceptance:** profile images are one Cloudinary URL or null; no new Base64 writes; existing seeded/static image URLs continue to display; update behavior and profile refresh remain intact.

### Phase 5 — Existing Base64 migration (required before production release)

Do not run against production until implementation has passed staging/copy tests and a verified production backup exists.

1. Add a dry-run command that reports counts, total decoded bytes, malformed data URLs, and formats for `user.image`, `post.image`, and every `post.photos` element. It performs no writes and never prints Base64 contents or secrets.
2. Estimate Cloudinary storage/usage from the dry-run report; confirm account capacity and any account-level upload limits. Invalid/malformed or unsupported images (including legacy GIF) are reported and block the migration until an explicit handling decision is made. Do not silently skip them or leave Base64 behind while claiming migration is complete.
3. Implement an idempotent migration with deterministic public IDs and restart/resume behavior. For each value, decode Base64 safely, upload as an image under the migration folder, verify Cloudinary Admin API metadata and canonical URL, then replace only that database value. Preserve empty values and all existing non-`data:` static/Cloudinary URLs. Update `post.image` and `post.photos` consistently, preserving order and the `image === photos[0]` convention where applicable.
4. If any row fails upload or verification, stop and retain its original Base64. Log only row identifiers, field/index, and safe error codes. A rerun must reuse/verify the deterministic Cloudinary asset rather than create duplicates.
5. Test against a copy of production data. Compare before/after counts and representative rendering; verify all URLs resolve as images and all rows remain associated with the same users/posts.
6. Before production migration, take and verify a restorable backup of the `user` and `post` tables (or database-wide backup including those tables). Pause writes that can create/update affected image fields during the migration and deployment window.
7. Run dry-run in production, review the report, then run the approved migration. Do not clear an old value until its replacement has been uploaded and verified. Confirm zero `data:` values remain in the three target locations and verify row counts and post ordering before resuming writes.
8. Retain the verified backup according to the agreed retention policy. Do not delete the backup as part of this feature.

**Acceptance:** all supported legacy Base64 values have verified Cloudinary replacements; no Base64 remains in `user.image`, `post.image`, or `post.photos`; existing non-Base64 URLs and records are unchanged; migration is restartable; backup is retained.

### Phase 6 — Reference-safe cleanup

1. Implement cleanup in the server using Cloudinary Admin API metadata, not client-supplied URLs/public IDs alone. Check candidate `secure_url` against `user.image`, `post.image`, and all values in `post.photos` before deletion.
2. Failed/cancelled uploads become sweep candidates after the 24-hour grace period. Replaced/removed avatar assets become candidates only after the profile database update succeeds. Before deleting any candidate, recheck all database references; if cleanup fails, leave the asset and report a safe diagnostic. Never fail an already-successful post/profile update because cleanup failed.
3. Add a one-shot orphan-sweep command scoped only to this application's upload/migration folders. It lists provider resources with pagination, considers only assets at least 24 hours old, cross-checks every candidate against the database, and defaults to dry-run. Deleting requires an explicit `--delete` flag. Do not add a client-facing destroy endpoint for this patch.
4. Add an automated cleanup schedule only after identifying the production scheduler/operational owner. Do not introduce a permanent in-process Nest timer. Run a production dry-run, review candidates, then enable deletion.
5. Tests: referenced image never deleted (including one referenced by multiple rows); unreferenced image younger than 24 hours retained; older orphan reported in dry-run and deleted only with explicit flag; foreign folders and provider failures are handled safely; migration assets still referenced by posts/users are retained.

**Acceptance:** no referenced asset can be deleted by the cleanup runner; cancellations/replacements are cleaned safely; 24-hour grace and dry-run default are enforced; production deletion is not enabled without a reviewed dry-run and scheduler.

### Phase 7 — Release, production configuration, and final review

1. Validate production variables are provided only to the server. `CLOUDINARY_URL` may be used only if supported by the installed official SDK; otherwise use the individual credentials. Resolve configuration precedence and reject incomplete/conflicting configuration safely.
2. Validate Compose without printing expanded secret values, for example `docker compose --env-file .env.production -f docker-compose.prod.yml config --quiet` where supported. Inspect the server environment mapping without dumping secrets.
3. Production release is coordinated: migrate data under the approved maintenance/write-pause window, deploy the new server and client together, then restore writes. The new server intentionally rejects Base64 and external URL writes; stale clients are not supported.
4. Manually verify in staging with the real Cloudinary account: create a post with multiple images (including 10), upload/replace/remove an avatar, reject GIF/video, confirm Cloudinary URLs are stored, and confirm legacy migrated content renders. Record manual checks separately from automated tests.
5. Run `npm run typecheck`, `npm run lint`, and `npm run test`; review the final diff and ensure no unrelated changes or secret values are included.

**Acceptance:** production Compose validates; client/server receive no Cloudinary secret in browser output; 10-photo post and single avatar flows work; new writes contain only verified Cloudinary URLs; legacy migration and cleanup checks pass; all required checks pass.

---

## 5. Open implementation gates

The following operational item remains open; do not silently infer it:

1. **Production scheduler:** identify the operator/platform that will run the orphan sweep before enabling automatic deletion. Until then, keep it as a tested one-shot dry-run/manual command. This does not block implementing or manually running the cleanup command.

Credential variable support/precedence and exact signed parameters are engineering preflight checks, not user-facing policy decisions. Resolve them in Phase 0 without copying secrets into this document.

---

## 6. Verification checklist

Automated:

```bash
npm run typecheck
npm run lint
npm run test
```

Also run focused contract, server REST-boundary, client upload-helper, post-dialog, profile-dialog, shared `PhotoUpload`, migration, and cleanup tests. Mock Cloudinary in automated tests; never make real provider uploads from the unit suite.

Database acceptance queries/checks must establish:

- no `data:` values in `user.image`, `post.image`, or any `post.photos` element after migration;
- `post.image` matches the first `post.photos` URL when photos are present;
- stored new URLs are canonical verified Cloudinary secure URLs;
- existing non-Base64 static/seeded URLs were not modified;
- no cleanup candidate still appears in any user/post image field.

Manual staging verification must use the real Cloudinary account and cover 10 post images, one avatar replacement/removal, GIF/video rejection, provider failure, migration rendering, and cleanup dry-run. Record it separately from automated test results.

---

## 7. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Direct upload cannot be size-checked by the application before transfer. | This is an accepted consequence of direct upload and no app-level size cap. Verify account limits, rate-limit signatures, monitor usage, and validate metadata before saving references. Do not claim a browser check is secure. |
| User uploads video/GIF or spoofs browser MIME type. | Sign image-only, server-approved parameters; enforce PNG/JPEG/WebP via Cloudinary configuration and verify actual provider metadata before saving. |
| Cloudinary API secret leaks. | Server-only config, no `VITE_` variables, redact logs, rotate if exposed, never return secret. |
| Post or profile write fails after upload. | Server-side cleanup checks references before deleting; 24-hour orphan sweep catches crashes and failed cleanup. |
| Cleanup deletes a live asset. | Resolve candidate metadata from Cloudinary, compare canonical URL across all references, enforce grace period, dry-run by default, and test shared references. |
| Migration is partial or loses source data. | Verified backup; dry-run; deterministic IDs; upload/verify before replacing; preserve failed Base64 values; restartable batches; zero-Base64 and row-count checks. |
| Cloudinary quota or billing is exceeded. | Measure migration volume, check account limits, throttle migration, rate-limit signature issuance, and monitor Cloudinary usage. There is intentionally no app per-file size cap. |
| Old browser clients still send Base64. | No compatibility path by decision. Coordinate client/server deployment and accept that stale clients may receive validation errors. |
| Static/seeded image URLs break. | Do not rewrite non-Base64 records or alter read/render behavior; only new device uploads and migrated Base64 values are constrained. |
| Scope expands into unrelated refactors. | Keep changes to upload flows, contracts, Cloudinary config, migration, cleanup, and required tests/docs. T4 is separate and complete. |
