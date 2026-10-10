const KEY = "qaryz:last-group";

export function rememberGroup(groupId: string) {
  try {
    localStorage.setItem(KEY, groupId);
  } catch {}
}

export function lastGroup() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}
