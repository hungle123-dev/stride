/**
 * Quy tắc phụ thuộc giữa module và giữa các tầng: docs/03-architecture.md mục 3.1.
 * Chạy bằng `pnpm boundaries`. Muốn nới một quy tắc thì sửa tài liệu trong cùng PR.
 * @type {import('dependency-cruiser').IConfiguration}
 */
const API = '^apps/api/src/'
const WEB = '^apps/web/src/'
// Một module, hay shared/: hai nơi có cùng bộ thư mục con theo tầng
const LAYER = `${API}(?:modules/[^/]+|shared)/`
const MODULE = `${API}modules/([^/]+)/`
const INDEX = `${API}modules/[^/]+/index\\.ts$`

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
    // Trong một module và trong shared/, thư mục nói tầng: http/ (routes, controller, schema),
    // services/, repositories/, models/, jobs/, queues/, infra/ (ADR-0019).
    {
      name: 'module-only-through-index',
      severity: 'error',
      comment: 'Module khác chỉ được dùng qua index.ts của nó, để phần bên trong đổi tự do.',
      from: { path: `${MODULE}` },
      to: { path: `${API}modules/`, pathNot: [`${API}modules/$1/`, INDEX] },
    },
    {
      name: 'root-modules-through-index',
      severity: 'error',
      comment: 'app.ts, routes.ts, worker.ts… cũng chỉ lắp module qua index.ts.',
      from: { path: `${API}[^/]+\\.ts$` },
      to: { path: `${API}modules/`, pathNot: INDEX },
    },
    {
      name: 'shared-imports-no-module',
      severity: 'error',
      comment: 'shared/ là phần mọi module dùng chung nên không được biết module nào.',
      from: { path: `${API}shared/` },
      to: { path: `${API}modules/` },
    },
    {
      name: 'index-no-repositories',
      severity: 'error',
      comment:
        'Dữ liệu module chia cho bên ngoài phải do một service công bố, để chỉ service chạm repository.',
      from: { path: INDEX },
      to: { path: `${LAYER}repositories/` },
    },
    {
      name: 'routes-only-wire',
      severity: 'error',
      comment: 'routes chỉ nối URL với middleware và controller; không gọi service hay database.',
      from: { path: `${LAYER}http/[^/]+\\.routes\\.ts$` },
      to: {
        path: [`${LAYER}(services|repositories|models|jobs|queues|infra)/`, `${API}generated/`],
      },
    },
    {
      name: 'http-no-database',
      severity: 'error',
      comment:
        'Controller mỏng: đọc req, gọi service, trả res. Truy vấn database thuộc về repositories/.',
      from: { path: `${LAYER}http/` },
      to: { path: `${API}(shared/infra/prisma\\.ts|generated/)|${LAYER}repositories/` },
    },
    {
      name: 'services-no-http',
      severity: 'error',
      comment:
        'Service không biết HTTP, để test và tái dùng được (ADR-0002). Chỉ được lấy kiểu từ *.schema.ts.',
      from: { path: `${LAYER}services/` },
      to: { path: `${LAYER}http/(?![^/]+\\.schema\\.ts$)` },
    },
    {
      name: 'services-schema-types-only',
      severity: 'error',
      comment: 'Service chỉ import kiểu của schema; kiểm đầu vào là việc của controller.',
      from: { path: `${LAYER}services/` },
      to: { path: `${LAYER}http/[^/]+\\.schema\\.ts$`, dependencyTypesNot: ['type-only'] },
    },
    {
      name: 'services-no-express',
      severity: 'error',
      comment: 'Kể cả import kiểu: service không nhận Request, Response.',
      from: { path: `${LAYER}services/` },
      to: {
        path: [
          '(^|/)node_modules/(@types/)?express(-serve-static-core)?/',
          '(^|/)node_modules/(pino-http|helmet)/',
        ],
      },
    },
    {
      name: 'services-no-database',
      severity: 'error',
      comment:
        'Service điều phối và giữ luật nghiệp vụ; truy vấn database nằm ở repositories/ (ADR-0008).',
      from: { path: `${LAYER}services/` },
      to: { path: `${API}(shared/infra/prisma\\.ts|generated/)` },
    },
    {
      name: 'only-services-use-repositories',
      severity: 'error',
      comment: 'Chỉ service gọi repository; controller và route đi qua service.',
      from: { path: API, pathNot: `${LAYER}(services|repositories)/` },
      to: { path: `${LAYER}repositories/` },
    },
    {
      name: 'repositories-data-only',
      severity: 'error',
      comment:
        'Repository chỉ đọc ghi dữ liệu: không gọi service, không biết HTTP, không có luật nghiệp vụ.',
      from: { path: `${LAYER}repositories/` },
      to: {
        path: [
          `${LAYER}(http|services|jobs|queues)/`,
          '(^|/)node_modules/(@types/)?(express|pino-http|helmet)/',
        ],
      },
    },
    {
      name: 'models-are-pure',
      severity: 'error',
      comment:
        'models/ là hàm thuần: chỉ import models cùng module hay shared/models; của module khác thì chỉ lấy kiểu.',
      from: { path: `${LAYER}models/` },
      to: {
        pathNot: [`${LAYER}models/`, INDEX, '(^|/)node_modules/zod/'],
        dependencyTypesNot: ['core'],
      },
    },
    {
      name: 'models-other-modules-types-only',
      severity: 'error',
      comment: 'Qua index.ts, models chỉ được lấy kiểu: lấy hàm sẽ kéo cả module vào.',
      from: { path: `${LAYER}models/` },
      to: { path: INDEX, dependencyTypesNot: ['type-only'] },
    },
    {
      name: 'generated-client-via-prisma',
      severity: 'error',
      comment: 'Prisma Client chỉ được tạo ở shared/infra/prisma.ts và chỉ repositories/ dùng nó.',
      from: {
        path: API,
        pathNot: [`${API}shared/infra/prisma\\.ts`, `${LAYER}repositories/`, `${API}generated/`],
      },
      to: { path: `${API}generated/` },
    },
    {
      name: 'only-composition-imports-routes',
      severity: 'error',
      comment: 'Router của module chỉ được công bố ở index.ts rồi lắp ở routes.ts hay app.ts.',
      from: { path: API, pathNot: INDEX },
      to: { path: `${LAYER}http/[^/]+\\.routes\\.ts$` },
    },
    // Worker (ADR-0011): worker.ts lắp jobs/ vào queues/, giống routes.ts lắp router.
    {
      name: 'queue-libraries-via-adapters',
      severity: 'error',
      comment:
        'BullMQ và ioredis chỉ nằm ở queues/, shared/infra/redis.ts và worker.ts; đổi hàng đợi thì chỉ sửa ở đó.',
      from: {
        path: API,
        pathNot: [`${LAYER}queues/`, `${API}shared/infra/redis\\.ts`, `${API}worker\\.ts`],
      },
      to: { path: '(^|/)node_modules/(bullmq|ioredis)/' },
    },
    {
      name: 'only-worker-imports-jobs',
      severity: 'error',
      comment: 'Bộ xử lý job chỉ được công bố ở index.ts rồi lắp trong worker.ts.',
      from: { path: API, pathNot: [`${API}worker\\.ts`, INDEX, `${LAYER}jobs/`] },
      to: { path: `${LAYER}jobs/` },
    },
    {
      name: 'jobs-are-thin',
      severity: 'error',
      comment:
        'jobs/ giống controller: đọc dữ liệu job, gọi service. Không biết HTTP, không chạm database.',
      from: { path: `${LAYER}jobs/` },
      to: { path: [`${LAYER}(http|repositories)/`, `${API}shared/infra/prisma\\.ts`] },
    },
    {
      name: 'queues-are-adapters',
      severity: 'error',
      comment: 'queues/ chỉ bọc BullMQ: không gọi service, repository hay HTTP.',
      from: { path: `${LAYER}queues/` },
      to: { path: `${LAYER}(http|services|repositories|jobs)/` },
    },
    {
      name: 'only-services-use-queues',
      severity: 'error',
      comment:
        'Đẩy job là một bước nghiệp vụ nên đi qua service; index.ts công bố hàng đợi cho worker.ts.',
      from: { path: API, pathNot: [`${LAYER}(services|queues)/`, INDEX, `${API}worker\\.ts`] },
      to: { path: `${LAYER}queues/` },
    },
    {
      name: 'mail-library-via-mailer',
      severity: 'error',
      comment:
        'nodemailer chỉ nằm ở notification/infra/mailer.ts; đổi cách gửi email thì chỉ sửa ở đó.',
      from: { path: API, pathNot: `${API}modules/notification/infra/mailer\\.ts` },
      to: { path: '(^|/)node_modules/nodemailer/' },
    },
    {
      name: 'api-never-reaches-queue-or-smtp',
      severity: 'error',
      comment:
        'FR-NTF-04: API không chạm hàng đợi hay SMTP, kể cả gián tiếp, nên chúng hỏng thì đặt hàng vẫn chạy (ADR-0011). Redis chỉ dùng cho bộ đếm, có dự phòng trong bộ nhớ (ADR-0021).',
      from: { path: `${API}(app|server|routes)\\.ts$` },
      to: { path: `${LAYER}(queues/|infra/mailer\\.ts)`, reachable: true },
    },
    // Web theo Bulletproof React (ADR-0016): phụ thuộc một chiều, phần dùng chung → features/ → app/.
    {
      name: 'web-shared-is-leaf',
      severity: 'error',
      comment:
        'components/, hooks/, lib/, utils/ dùng được cho mọi tính năng nên không được biết tới tính năng nào hay app/.',
      from: { path: `${WEB}(components|hooks|lib|utils)/` },
      to: { path: `${WEB}(features|app|testing)/` },
    },
    {
      name: 'web-features-no-app',
      severity: 'error',
      comment: 'app/ lắp các tính năng thành trang; tính năng import app/ là phụ thuộc ngược.',
      from: { path: `${WEB}features/` },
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
        'Trang và khung trang ở app/ cũng chỉ dùng tính năng qua index.ts; test được lấy kiểu dữ liệu bên trong để dựng dữ liệu giả.',
      from: { path: `${WEB}app/`, pathNot: '\\.test\\.tsx?$' },
      to: {
        path: `${WEB}features/[^/]+/`,
        pathNot: `${WEB}features/[^/]+/index\\.ts$`,
      },
    },
    {
      name: 'web-testing-only-in-tests',
      severity: 'error',
      comment: 'testing/ (render, dữ liệu giả) chỉ dành cho test, không lọt vào bundle.',
      from: { path: WEB, pathNot: [`${WEB}testing/`, '\\.test\\.tsx?$'] },
      to: { path: `${WEB}testing/` },
    },
    {
      name: 'web-data-no-ui',
      severity: 'error',
      comment:
        'Gọi API, hook dữ liệu, store và tiện ích (api/, stores/, utils/, hooks/, lib/) không phụ thuộc component hay trang. Import chỉ lấy kiểu (tên biểu tượng) thì được, vì không kéo component vào lúc chạy.',
      from: {
        path: `${WEB}(features/[^/]+/(api|stores|utils)|hooks|lib|utils)/`,
        pathNot: '\\.test\\.tsx?$',
      },
      to: { path: '\\.tsx$', dependencyTypesNot: ['type-only'] },
    },
    {
      name: 'web-api-no-hooks',
      severity: 'error',
      comment: 'Lớp gọi API nằm dưới hook: *-api.ts không import use-*.ts hay *-errors.ts.',
      from: { path: `${WEB}.*-api\\.ts$` },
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
    // Để hiểu `@/` của web (ADR-0016); import tương đối của api không bị ảnh hưởng
    tsConfig: { fileName: 'apps/web/tsconfig.app.json' },
    combinedDependencies: true,
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
      mainFields: ['module', 'main', 'types', 'typings'],
    },
  },
}
