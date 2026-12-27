/** Invitation links carry a sign-in token in the path, so analytics never records them. */
export function isInvitationPath(path: string): boolean {
  return /^\/+invite(?:[/?#]|$)/i.test(path.trim());
}

/** Shortens private page addresses wherever one appears in a piece of text. */
export function hidePrivatePaths(text: string): string {
  return text.replace(
    /((?:\/|%2F)(?:invite|invitations)(?:\/|%2F)+)[^\s/?#:()'"<>&]+/gi,
    '$1[hidden]'
  );
}
