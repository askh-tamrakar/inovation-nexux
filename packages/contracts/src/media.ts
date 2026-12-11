export type Photo = { key: string; alt: string };
export type MediaRecord = {
  image?: string;
  imageAlt?: string;
  gallery?: Photo[];
};
export function photos(data: MediaRecord): Photo[] {
  return [
    ...(data.image ? [{ key: data.image, alt: data.imageAlt ?? "" }] : []),
    ...(data.gallery ?? []),
  ];
}
export const galleryLimit = 12;
