/** True when the browser sends Do Not Track or Global Privacy Control. */
export function visitorOptedOut(): boolean {
  if (typeof navigator === 'undefined') return false;
  const { doNotTrack, globalPrivacyControl } = navigator as Navigator & {
    globalPrivacyControl?: boolean;
  };
  return globalPrivacyControl === true || doNotTrack === '1' || doNotTrack === 'yes';
}
