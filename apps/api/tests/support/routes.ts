import type { Router } from 'express'

// Phần nội bộ của Express mà test cần đọc: layer có `route` là route, có `handle.stack` là router con
interface Layer {
  route?: { path: string; methods: Record<string, boolean | undefined> }
  handle?: { stack?: Layer[] }
}

export interface RouteInfo {
  method: 'get' | 'post' | 'put' | 'patch' | 'delete'
  path: string
}

/** Mọi route của router, kể cả router con gắn bằng `use()` không có path. */
export function listRoutes(router: Router): RouteInfo[] {
  const walk = (stack: Layer[]): RouteInfo[] =>
    stack.flatMap((layer) => {
      if (layer.route !== undefined) {
        const { path, methods } = layer.route
        return Object.keys(methods)
          .filter((method) => methods[method] === true)
          .map((method) => ({ method: method as RouteInfo['method'], path }))
      }
      return layer.handle?.stack === undefined ? [] : walk(layer.handle.stack)
    })
  return walk((router as unknown as { stack: Layer[] }).stack)
}
