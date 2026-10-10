/** Only allow same-site paths, so `?next=` can't send people to another site. */
export function safeNext(next: string | string[] | undefined, fallback = "/app") {
  const value = Array.isArray(next) ? next[0] : next;
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return fallback;
  }
  return value;
}
