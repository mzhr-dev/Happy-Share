import { PrefetchKind } from "next/dist/client/components/router-reducer/router-reducer-types";

type Router = { prefetch: (href: string, options?: { kind: PrefetchKind }) => void };

/**
 * Loads a whole page (with its data) ahead of time, so a swipe to it can switch
 * straight away instead of stopping half way while the page loads.
 */
export function prefetchFull(router: Router, href: string) {
  router.prefetch(href, { kind: PrefetchKind.FULL });
}
