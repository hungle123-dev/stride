// OpenAPI sinh từ router và schema Zod: route lấy từ Express, đầu vào lấy từ khai báo của module.
// Phản hồi là kiểu TypeScript, chưa có schema, nên tài liệu chỉ mô tả đầu vào.
import type { Router } from 'express'
import { z } from 'zod'
import { authenticate } from './authenticate.ts'

/** Schema đầu vào của một route; route không nhận gì khai `{}`. */
export interface RouteInput {
  params?: z.ZodType
  query?: z.ZodType
  headers?: z.ZodType
  body?: z.ZodType
}

/** Khoá là `<method> <path>` đúng như khai ở file `.routes.ts`. */
export type RouteDocs = Record<string, RouteInput>

export interface RouteInfo {
  method: 'get' | 'post' | 'put' | 'patch' | 'delete'
  path: string
  signedIn: boolean
}

// Phần nội bộ của Express cần đọc: layer có `route` là route, có `handle.stack` là router con
interface Layer {
  route?: {
    path: string
    methods: Record<string, boolean | undefined>
    stack: { handle: unknown }[]
  }
  handle?: { stack?: Layer[] }
}

/** Mọi route của router, kể cả router con gắn bằng `use()` không có path. */
export function listRoutes(router: Router): RouteInfo[] {
  const walk = (stack: Layer[]): RouteInfo[] =>
    stack.flatMap((layer) => {
      if (layer.route === undefined)
        return layer.handle?.stack === undefined ? [] : walk(layer.handle.stack)
      const { path, methods, stack: handlers } = layer.route
      // /admin chặn đăng nhập ở routes.ts, trước mọi route của module
      const signedIn = path.startsWith('/admin') || handlers.some((h) => h.handle === authenticate)
      return Object.keys(methods)
        .filter((method) => methods[method] === true)
        .map((method) => ({ method: method as RouteInfo['method'], path, signedIn }))
    })
  return walk((router as unknown as { stack: Layer[] }).stack)
}

// `io: 'input'`: mô tả thứ client gửi, trước khi Zod đổi kiểu
const jsonSchema = (schema: z.ZodType) =>
  z.toJSONSchema(schema, { io: 'input', target: 'openapi-3.0', unrepresentable: 'any' })

function parameters(input: RouteInput) {
  const places = { path: input.params, query: input.query, header: input.headers }
  return Object.entries(places).flatMap(([place, schema]) => {
    if (schema === undefined) return []
    const { properties = {} } = jsonSchema(schema)
    // Hỏi thẳng schema xem bỏ trống có được không: `preprocess` làm JSON Schema tưởng là bắt buộc
    const { shape = {} } = schema as { shape?: Record<string, z.ZodType> }
    return Object.entries(properties).map(([name, value]) => ({
      name,
      in: place,
      required: place === 'path' || shape[name]?.safeParse(undefined).success === false,
      schema: value,
    }))
  })
}

function operation(route: RouteInfo, input: RouteInput) {
  const list = parameters(input)
  return {
    ...(route.signedIn && { security: [{ accessToken: [] }] }),
    ...(list.length > 0 && { parameters: list }),
    ...(input.body !== undefined && {
      requestBody: { content: { 'application/json': { schema: jsonSchema(input.body) } } },
    }),
    responses: {
      '2XX': { description: 'Thành công' },
      default: { description: 'Lỗi `application/problem+json` (docs/05-api.md mục 3)' },
    },
  }
}

export function buildOpenApi(groups: { server: string; routes: RouteInfo[] }[], docs: RouteDocs) {
  const paths: Record<string, Record<string, unknown>> = {}
  for (const { server, routes } of groups) {
    for (const route of routes) {
      const path = route.path.replace(/:(\w+)/g, '{$1}')
      paths[path] ??= { servers: [{ url: server }] }
      paths[path][route.method] = operation(route, docs[`${route.method} ${route.path}`] ?? {})
    }
  }
  return {
    openapi: '3.0.3',
    info: { title: 'Stride API', version: '1' },
    components: { securitySchemes: { accessToken: { type: 'http', scheme: 'bearer' } } },
    paths: Object.fromEntries(Object.entries(paths).toSorted(([a], [b]) => a.localeCompare(b))),
  }
}
