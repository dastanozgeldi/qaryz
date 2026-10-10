export function inviteUrl(inviteCode: string) {
  return `${window.location.origin}/join/${inviteCode}`;
}

/** Accepts a full invite link ("https://qaryz.com/join/abc") or just the code. */
export function parseInviteCode(input: string) {
  const value = input.trim();
  const fromLink = value.match(/\/join\/([a-z0-9]+)/i);
  if (fromLink) {
    return fromLink[1].toLowerCase();
  }
  return /^[a-z0-9]{6,16}$/i.test(value) ? value.toLowerCase() : null;
}
