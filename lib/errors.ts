import { ConvexError } from "convex/values";

/** The message to show for a failed mutation. Convex errors carry a user-facing message. */
export function errorMessage(error: unknown) {
  if (error instanceof ConvexError && typeof error.data === "string") {
    return error.data;
  }
  return "Something went wrong. Check your connection and try again.";
}
