/**
 * Quy tắc phụ thuộc giữa các tầng: docs/03-architecture.md mục 3.1.
 * Chạy bằng `pnpm boundaries`. Muốn nới một quy tắc thì sửa tài liệu trong cùng PR.
 * @type {import('dependency-cruiser').IConfiguration}
 */
const API = '^apps/api/src/'
const WEB = '^apps/web/src/'

module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      comment: 'Import vòng làm thứ tự khởi tạo khó đoán và tầng không còn một chiều.',
      // Prisma Client sinh ra tự có import vòng; không phải code của mình.
      from: { pathNot: `${API}generated/` },
      to: { circular: true },
    },
    {
      name: 'routes-only-wire',
      severity: 'error',
      comment: 'routes/ chỉ nối URL với middleware và controller; không gọi service hay database.',
      from: { path: `${API}routes/` },
      to: { path: `${API}(services|repositories|models|utils/prisma|generated)/?` },
    },
    {
      name: 'controllers-no-database',
      severity: 'error',
      comment:
        'Controller mỏng: đọc req, gọi service, trả res. Truy vấn database thuộc về repositories/.',
      from: { path: `${API}controllers/` },
      to: { path: `${API}(utils/prisma|generated/|routes/)` },
    },
    {
      name: 'services-no-http',
      severity: 'error',
      comment: 'Service không biết HTTP, để test và tái dùng được (ADR-0002).',
      from: { path: `${API}services/` },
      to: {
        path: [
          `${API}(routes|controllers|middlewares)/`,
          '(^|/)node_modules/(express|pino-http|helmet)/',
        ],
        dependencyTypesNot: ['type-only'],
      },
    },
    {
      name: 'services-no-database',
      severity: 'error',
      comment:
        'Service điều phối và giữ luật nghiệp vụ; truy vấn database nằm ở repositories/ (ADR-0008).',
      from: { path: `${API}services/` },
      to: { path: `${API}(utils/prisma|generated/)` },
    },
    {
      name: 'only-services-use-repositories',
      severity: 'error',
      comment: 'Chỉ service gọi repository; controller và route đi qua service.',
      from: { path: API, pathNot: `${API}(services|repositories)/` },
      to: { path: `${API}repositories/` },
    },
    {
      name: 'repositories-data-only',
      severity: 'error',
      comment:
        'Repository chỉ đọc ghi dữ liệu: không gọi service, không biết HTTP, không có luật nghiệp vụ.',
      from: { path: `${API}repositories/` },
      to: {
        path: [
          `${API}(routes|controllers|middlewares|services|validators)/`,
          '(^|/)node_modules/(@types/)?(express|pino-http|helmet)/',
        ],
      },
    },
    {
      name: 'services-no-express-types',
      severity: 'error',
      comment: 'Kể cả import kiểu: service không nhận Request, Response.',
      from: { path: `${API}services/` },
      to: { path: '(^|/)node_modules/(@types/)?express(-serve-static-core)?/' },
    },
    {
      name: 'models-are-pure',
      severity: 'error',
      comment: 'models/ là hàm thuần: không import tầng nào khác, không database, không HTTP.',
      from: { path: `${API}models/` },
      to: {
        pathNot: [`${API}models/`, '(^|/)node_modules/zod/'],
        dependencyTypesNot: ['core'],
      },
    },
    {
      name: 'generated-client-via-utils',
      severity: 'error',
      comment: 'Prisma Client chỉ được tạo ở utils/prisma.ts và chỉ repositories/ dùng nó.',
      from: { path: API, pathNot: `${API}(utils/prisma\\.ts|repositories/|generated/)` },
      to: { path: `${API}generated/` },
    },
    {
      name: 'only-app-imports-routes',
      severity: 'error',
      comment: 'Router chỉ được lắp trong app.ts.',
      from: { path: API, pathNot: `${API}(app\\.ts|routes/)` },
      to: { path: `${API}routes/` },
    },
    {
      name: 'web-components-no-pages',
      severity: 'error',
      comment: 'Component dùng lại được ở nhiều trang, nên không được phụ thuộc vào một trang.',
      from: { path: `${WEB}components/` },
      to: { path: `${WEB}pages/` },
    },
    {
      name: 'web-lib-is-leaf',
      severity: 'error',
      comment: 'lib/ là hàm tiện ích thuần, không phụ thuộc giao diện hay API.',
      from: { path: `${WEB}lib/` },
      to: { path: `${WEB}(components|pages|hooks|api|messages)/` },
    },
    {
      name: 'web-hooks-no-ui',
      severity: 'error',
      comment:
        'hooks/ nối API với giao diện qua TanStack Query; không phụ thuộc component hay trang.',
      from: { path: `${WEB}hooks/` },
      to: { path: `${WEB}(components|pages)/` },
    },
    {
      name: 'web-api-no-ui',
      severity: 'error',
      comment:
        'api/ chỉ gọi server và mô tả dữ liệu; câu chữ hiển thị nằm ở messages/, giao diện ở components/.',
      from: { path: `${WEB}api/` },
      to: { path: `${WEB}(components|pages|hooks|messages)/` },
    },
    {
      name: 'web-messages-no-ui',
      severity: 'error',
      comment:
        'messages/ đổi lỗi API thành câu báo; chỉ dùng api/ (ApiError) và lib/, không phụ thuộc giao diện.',
      from: { path: `${WEB}messages/` },
      to: { path: `${WEB}(components|pages|hooks)/` },
    },
    {
      name: 'not-to-unresolvable',
      severity: 'error',
      comment: 'Import trỏ tới file hoặc package không tồn tại.',
      from: {},
      to: { couldNotResolve: true },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: ['/dist/', '/coverage/'] },
    tsPreCompilationDeps: true,
    combinedDependencies: true,
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
      mainFields: ['module', 'main', 'types', 'typings'],
    },
  },
}
