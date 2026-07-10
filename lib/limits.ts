// Maximum accepted label image size. Kept modest so requests stay within
// serverless body limits and Claude's per-image limit; enforced server-side and
// surfaced as a friendly message instead of a cryptic upstream failure.
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_IMAGE_LABEL = "5 MB";

// Safety cap on a single batch. Comfortably above the stated peak-season load
// (~200–300 labels) while preventing an accidental multi-thousand-file batch
// from running up cost and rate limits. Tunable.
export const MAX_BATCH_FILES = 500;
