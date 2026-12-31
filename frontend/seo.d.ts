export interface PageSeo { found: boolean; index: boolean; title: string; description: string; url: string }
export const SITE: string;
export const PAGES: Record<string, [string, string, number]>;
export function seoFor(pathname: string): PageSeo;
export function withSeo(html: string, pathname: string): string;
export function sitemap(): string;
