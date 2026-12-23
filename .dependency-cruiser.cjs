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
    // Worker (ADR-0011): worker.ts lắp jobs/ vào queues/, giống app.ts lắp routes/.
    {
      name: 'queue-libraries-via-adapters',
      severity: 'error',
      comment:
        'BullMQ và ioredis chỉ nằm ở queues/, utils/redis.ts và worker.ts; đổi hàng đợi thì chỉ sửa ở đó.',
      from: { path: API, pathNot: `${API}(queues/|utils/redis\\.ts|worker\\.ts)` },
      to: { path: '(^|/)node_modules/(bullmq|ioredis)/' },
    },
    {
      name: 'only-worker-imports-jobs',
      severity: 'error',
      comment: 'Bộ xử lý job chỉ được lắp trong worker.ts.',
      from: { path: API, pathNot: `${API}(worker\\.ts|jobs/)` },
      to: { path: `${API}jobs/` },
    },
    {
      name: 'jobs-are-thin',
      severity: 'error',
      comment:
        'jobs/ giống controller: đọc dữ liệu job, gọi service. Không biết HTTP, không chạm database.',
      from: { path: `${API}jobs/` },
      to: { path: `${API}(routes|controllers|middlewares|utils/prisma)` },
    },
    {
      name: 'queues-are-adapters',
      severity: 'error',
      comment: 'queues/ chỉ bọc BullMQ: không gọi service, repository hay HTTP.',
      from: { path: `${API}queues/` },
      to: { path: `${API}(routes|controllers|middlewares|services|repositories|jobs)/` },
    },
    {
      name: 'only-services-use-queues',
      severity: 'error',
      comment:
        'Đẩy job là một bước nghiệp vụ nên đi qua service; worker.ts dùng queues/ để lắp Worker.',
      from: { path: API, pathNot: `${API}(services/|queues/|worker\\.ts)` },
      to: { path: `${API}queues/` },
    },
    {
      name: 'mail-library-via-mailer',
      severity: 'error',
      comment: 'nodemailer chỉ nằm ở utils/mailer.ts; đổi cách gửi email thì chỉ sửa ở đó.',
      from: { path: API, pathNot: `${API}utils/mailer\\.ts` },
      to: { path: '(^|/)node_modules/nodemailer/' },
    },
    {
      name: 'api-never-reaches-redis-or-smtp',
      severity: 'error',
      comment:
        'FR-NTF-04: API không chạm Redis hay SMTP, kể cả gián tiếp, nên chúng hỏng thì đặt hàng vẫn chạy (ADR-0011).',
      from: { path: `${API}(app|server)\\.ts$` },
      to: { path: `${API}(queues/|utils/(redis|mailer)\\.ts)`, reachable: true },
    },
    // Web chia theo tính năng (ADR-0009): app/ lắp ráp, features/<x>/ là nghiệp vụ, shared/ dùng chung.
    {
      name: 'web-shared-is-leaf',
      severity: 'error',
      comment:
        'shared/ dùng được cho mọi tính năng nên không được biết tới tính năng nào hay khung app/.',
      from: { path: `${WEB}shared/` },
      to: { path: `${WEB}(features|app)/` },
    },
    {
      name: 'web-only-entry-imports-app',
      severity: 'error',
      comment: 'app/ lắp các tính năng lại; tính năng hay shared/ import app/ là phụ thuộc ngược.',
      from: { path: `${WEB}(features|shared)/` },
      to: { path: `${WEB}app/` },
    },
    {
      name: 'web-features-through-index',
      severity: 'error',
      comment:
        'Tính năng khác chỉ được dùng qua index.ts của nó, để phần bên trong đổi tự do mà không làm vỡ chỗ khác.',
      from: { path: `${WEB}features/([^/]+)/` },
      to: {
        path: `${WEB}features/[^/]+/`,
        pathNot: [`${WEB}features/$1/`, `${WEB}features/[^/]+/index\\.ts$`],
      },
    },
    {
      name: 'web-app-features-through-index',
      severity: 'error',
      comment:
        'app/ cũng chỉ dùng tính năng qua index.ts; riêng router.tsx import thẳng các trang để tải riêng trang quản trị (lazy).',
      from: { path: `${WEB}app/`, pathNot: `${WEB}app/router\\.tsx$` },
      to: {
        path: `${WEB}features/[^/]+/`,
        pathNot: `${WEB}features/[^/]+/index\\.ts$`,
      },
    },
    {
      name: 'web-components-no-pages',
      severity: 'error',
      comment: 'Component dùng lại được ở nhiều trang, nên không được phụ thuộc vào một trang.',
      from: { path: `${WEB}(features|shared)/.+\\.tsx$`, pathNot: '(-page|\\.test)\\.tsx$' },
      to: { path: '-page\\.tsx$' },
    },
    {
      name: 'web-data-no-ui',
      severity: 'error',
      comment:
        'Gọi API (*-api.ts), hook (use-*.ts) và câu báo lỗi (*-errors.ts) không phụ thuộc component hay trang.',
      from: { path: `${WEB}(features|shared)/.*(-api|-errors|/use-[^/]+)\\.ts$` },
      to: { path: '\\.tsx$' },
    },
    {
      name: 'web-api-no-hooks',
      severity: 'error',
      comment: 'Lớp gọi API nằm dưới hook: *-api.ts không import use-*.ts hay *-errors.ts.',
      from: { path: `${WEB}(features|shared)/.*-api\\.ts$` },
      to: { path: '(/use-[^/]+|-errors)\\.ts$' },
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
