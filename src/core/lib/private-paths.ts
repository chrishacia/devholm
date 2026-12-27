/** Invitation links carry a sign-in token in the path, so analytics never records them. */
export function isInvitationPath(path: string): boolean {
  return /^\/+invite(?:[/?#]|$)/i.test(path.trim());
}

/**
 * Shortens private page addresses wherever one appears in a piece of text,
 * including encoded (%2F, %252F) and escaped (\/) slashes.
 */
export function hidePrivatePaths(text: string): string {
  return text.replace(
    /((?:(?<![\w-])|%(?:25)*2F)(?:invite|invitations)(?:(?:\\?\/|%(?:25)*2F)\.{0,2})+)[^\s/\\?#:()'"<>&]+/gi,
    '$1[hidden]'
  );
}
