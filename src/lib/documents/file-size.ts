// Shared between every file-accepting server action in the app (employee
// documents, the company document library, candidate/referral resumes)
// and their client-side upload dialogs. Keeping one source of truth means
// a client-side pre-check can never silently drift from what the server
// actually enforces -- and matches next.config.ts's serverActions
// bodySizeLimit, which is set with headroom above this so a file right at
// this limit still reaches the server action's own graceful check instead
// of tripping Next's raw request-body-too-large crash.
export const MAX_DOCUMENT_FILE_SIZE_BYTES = 10 * 1024 * 1024;
