/** A first suggestion for the main currency, from where the device is. */
export function guessCurrency(): string {
  const place = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (/Kath?mandu/.test(place)) return 'NPR';
  if (/Calcutta|Kolkata/.test(place)) return 'INR';
  return 'USD';
}
