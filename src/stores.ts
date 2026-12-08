/** Show chains by their brand only: "KMall09 Bankstown" -> "KMall09". */
export function storeName(s: string): string {
  if (/^kmall\s*09/i.test(s)) return 'KMall09';
  if (/^komart/i.test(s)) return 'Komart';
  if (/^gong grocer/i.test(s)) return 'Gong Grocer';
  if (/^tong li/i.test(s)) return 'Tong Li';
  return s;
}
