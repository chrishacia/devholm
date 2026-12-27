/** Invitation links carry a sign-in token in the path, so analytics never records them. */
export function isInvitationPath(path: string): boolean {
  return /^\/+invite(?:[/?#]|$)/i.test(path.trim());
}
