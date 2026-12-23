/** Stops the command with a message for the user, without a stack trace. */
export class StopError extends Error {}

/** Tells the user first that a failure of the disk changed nothing. */
export const NOTHING_WRITTEN = "Nothing was written, because the disk reported an error.";
