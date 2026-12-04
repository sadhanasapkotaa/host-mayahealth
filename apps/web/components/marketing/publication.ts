const pendingLegalReview = new Set(["/privacy", "/terms", "/consent-and-data", "/pricing-promise", "/maya-points"]);
export const editorialPreview = process.env.NODE_ENV === "development";

export function canShowPage(href: string) {
  const path = href.split(/[?#]/)[0];
  return editorialPreview || !pendingLegalReview.has(path);
}

export function needsLegalReview(path: string) {
  return pendingLegalReview.has(path);
}

