export const LAB_ORIGIN: string;
export interface Social {
  title: string; description: string; url: string; ogTitle: string; ogDescription: string;
  image: string; imageAlt: string; siteName: string;
}
export const LAB_HOME: Social;
export const LAB_PRIMES: Social;
export const esc: (s: string) => string;
export function socialHead(s: Social, opts?: { iconBase?: string }): string;
export function retargetSocial(html: string, next: Social): string;
