const loaders = {
  learn: () => import('../pages/Learn'),
  workspace: () => import('../pages/Workspace'),
  examples: () => import('../pages/Examples'),
  about: () => import('../pages/About'),
  privacy: () => import('../pages/Privacy'),
}

const requested = new Set<keyof typeof loaders>()

/** Warm a route chunk on intent (hover or focus). Failed loads retry on click. */
export function prefetch(page: keyof typeof loaders) {
  if (requested.has(page)) return
  requested.add(page)
  loaders[page]().catch(() => requested.delete(page))
}
