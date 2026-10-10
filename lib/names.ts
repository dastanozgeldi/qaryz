/** "Aibek Nurlanov" -> "Aibek". */
export function firstName(name: string) {
  return name.trim().split(/\s+/)[0] || name;
}

/** "Aibek Nurlanov" -> "AN". */
export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? [parts[0], parts[parts.length - 1]] : parts;
  return letters.map((part) => part[0]?.toUpperCase() ?? "").join("") || "?";
}
