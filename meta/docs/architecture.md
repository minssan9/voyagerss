# Voyagerss 아키텍처

모노레포의 런타임 구성입니다. 화면은 `frontend/`, API는 `backend/`입니다. Python 패키지 `vision_cam/`(OpenCV 카메라)과 `vision_judge/`(Qwen3-VL 이미지 판단)는 별도 프로세스입니다. Nest `/api/vision`이 구성·테스트 콘솔용으로 두 프로세스에 프록시합니다.

관련 문서: [setup.md](setup.md), [multi_schema_guide.md](guides/multi_schema_guide.md), 모듈 PRD는 [prd/](prd/).

## 현재 런타임 그림

origin/main 기준입니다. 기존 경로 `meta/docs/architecture.md`에 그림을 붙였습니다.

![Voyagerss 런타임 아키텍처](architecture.png)

- 사용자: 방문자·컨설팅 고객, 로그인 사용자, 관리자, 위젯 방문자, iPhone 스캔 사용자, 현장 운영자
- 입구: Mac mini Caddy, DigitalOcean nginx 게이트웨이, 로컬 Vite
- 앱: Vue SPA, NestJS+Express API, vision_cam, vision_judge, scan_worker, airspace_edge
- 현장 장치: ESP32 팬/틸트, USB/CSI/RTSP 카메라, Pi 공역 마운트
- 저장소: MySQL, Redis, 스크래퍼 SQLite, vision_judge SQLite, 차트 파일, 스캔 폴더, AIPR 작업 클론
- 외부: Google/Kakao OAuth, Paddle, SMTP, Solapi, Slack, Linear, Let's Encrypt, FAA, 기상청, OpenStreetMap, 장례식장 사이트, GitHub, GitLab, Anthropic, S3 호환 스토리지, OpenDART, FRED, TWSE, 관세청 API, DNS 제공자

주요 화살표: 사용자는 입구에 HTTPS(로컬은 HTTP)로 붙고, 입구는 SPA와 API에 HTTP로 넘깁니다. SPA는 API에 HTTPS `/api`와 Socket.IO로 붙고, API는 MySQL에 SQL, Redis에 BullMQ, 파일 저장소에 파일을 씁니다. API는 vision 프로세스에 HTTP 프록시, 외부 서비스에는 HTTPS·SMTP·cron으로 붙습니다.

## 전체 구성

```mermaid
flowchart TB
  browser[브라우저]
  fe["Vue 3 / Quasar / Vite<br/>기본 포트 9003"]
  api["NestJS HTTP<br/>기본 포트 9002"]

  browser --> fe
  fe -->|"/api 프록시"| api

  subgraph boot [기동]
    env[".env.local<br/>DATABASE_URL, PORT, REDIS, VITE_*"]
    dbboot[bootstrapDatabase]
    cfg["workschd.system_config"]
    aiprcfg["aipr.system_config"]
  end

  api --> boot

  subgraph app [AppModule]
    prisma[PrismaModule]
    rbac[RbacModule]
    common[CommonModule]
    ws[WorkschdModule]
    av[AviationModule]
    vision[VisionModule]
  end

  api --> app
  api -->|"Express /api/aipr"| aipr[AIPR]
  api --> wss["WebSocket<br/>Workschd"]
  api --> scraper["Workschd 스크래퍼 스케줄러"]
  api --> workers["BullMQ plan / build"]
  api -->|"/api/vision"| vision_camNode
  api -->|"/api/vision"| vision_judgeNode

  mysql[(MySQL voyagers)]
  redis[(Redis)]
  prisma --> mysql
  aipr --> mysql
  workers --> redis

  subgraph py [별도 Python 프로세스]
    vision_camNode["vision_cam<br/>OpenCV"]
    vision_judgeNode["vision_judge<br/>FastAPI + Qwen3-VL"]
  end
```

로컬 개발은 저장소 루트에서 `pnpm dev`입니다. Nest, Vite, vision_cam, vision_judge가 함께 뜹니다. `pnpm dev:be`, `pnpm dev:fe`, `pnpm dev:vision`으로 나눠 띄울 수도 있습니다.

## 프론트엔드

| 항목 | 위치 |
|------|------|
| 엔트리 | `frontend/src/main.ts` |
| 라우터 | `frontend/src/router/routes.ts` |
| 권한 | `frontend/src/router/permission.ts`, `route-access.ts` |
| 모듈 화면 | `frontend/src/modules/{workschd,aviation,aipr,vision}` |
| 공통 화면 | `frontend/src/views/common`, `Landing.vue` |
| 상태 | Pinia |
| UI | Quasar |

```mermaid
flowchart LR
  routes[routes.ts]
  routes --> home["/ 랜딩"]
  routes --> auth["/login /signup /auth/callback"]
  routes --> workschd["/workschd"]
  routes --> aviation["/aviation"]
  routes --> aipr["/aipr"]
  routes --> vision["/vision"]
```

모듈 라우트는 각 `modules/*/router/routes.ts`에서 모여 `MainLayout` 아래 `RouteView`로 렌더됩니다. 문서 제목은 라우트 `meta`에서 설정합니다.

`frontend/public/aipr/embed.js`가 있어, 개발 서버에서 `/aipr` 문서 요청은 정적 디렉터리와 경로가 겹칩니다. `/aipr/issues` 같은 하위 경로는 SPA로 열립니다.

## 백엔드 기동

`backend/src/main.ts` 순서입니다.

1. `bootstrapDatabase`: workschd Prisma migrate, investand 테이블 제거 SQL 패치, AIPR SQL 패치, system_config 시드
2. Nest `AppModule` 생성
3. `configService`, `aiprConfigService`로 DB 설정 캐시
4. CORS, Helmet, ValidationPipe
5. `GET /health`
6. Express 라우터를 `/api/aipr`에 마운트
7. Nest 전역 prefix `api`
8. Workschd WebSocket, 스크래퍼 스케줄러, AIPR BullMQ 워커
9. `BACKEND_PORT`(로컬 기본 9002)에서 listen

부트 전에 필요한 값은 `.env.local`입니다. JWT, OAuth, API 키, CORS 허용 출처는 DB `system_config`입니다. 자세한 구분은 [setup.md](setup.md)의 Boot env vs DB config를 봅니다.

## 데이터

하나의 MySQL 데이터베이스에 Prisma 클라이언트 네 개가 붙습니다. `PrismaModule`은 `@Global()`이라 Nest 모듈에서 주입할 수 있습니다.

| 클라이언트 | 스키마 파일 | 사용처 |
|------------|-------------|--------|
| `@prisma/client-workschd` | `backend/prisma/workschd.prisma` | Workschd, 공유 system_config |
| `@prisma/client-aviation` | `backend/prisma/aviation.prisma` | Aviation 기능의 MySQL 저장소 |
| `@prisma/client-aipr` | `backend/prisma/aipr.prisma` | AIPR |
| `@prisma/client-rbac` | `backend/prisma/rbac.prisma` | 권한 동기화, RBAC 관리 API |

AIPR 워커 큐는 Redis(BullMQ)를 사용합니다. 기본 호스트는 `REDIS_HOST` / `REDIS_PORT`입니다.

## Workschd

장례식장 근무 일정, 팀, 알림, 빈소 스크래퍼입니다. Nest `WorkschdModule`입니다.

```mermaid
flowchart LR
  ui["/workschd"] --> api["/api/workschd/*"]

  subgraph controllers [Nest 컨트롤러]
    auth[auth]
    account[account]
    team[team]
    task[task]
    shop[shop]
    noti[notifications]
    stat[statistics]
    scrape[scraper]
    cfg[admin/config]
    pub[config/public]
    fb["/api/v2/feedback"]
  end

  api --> controllers
  controllers --> services["Account, Task, Team, Notification,<br/>Shop, AccountSchedule, Statistics,<br/>SystemConfig, Feedback"]
  services --> guards["TaskOwnerGuard, TeamOwnerGuard, RBAC"]
  services --> db[(workschd Prisma)]
  scrape --> sites[장례식장 사이트 스크래퍼]
  auth --> oauth["Google / Kakao"]
  api --> ws[WebSocket]
```

화면: 홈, 팀 가입/관리, 업무 관리(데스크톱·모바일), 빈소 현황, 관리자 대시보드, RBAC(역할, 권한, 역할-권한, 주체).

## Aviation

Nest에는 `AviationNestController`와 `AviationService`만 있습니다. 서비스가 `ApplicationFactory`로 기존 JS 기능을 띄웁니다.

```mermaid
flowchart LR
  ui["/aviation"] --> ctl["/api/aviation"]
  ctl --> svc[AviationService]
  svc --> factory[ApplicationFactory]

  factory --> topic[topicService]
  factory --> weather[weatherService]
  factory --> sched[schedulingService]
  svc --> abbr[AviationAbbreviationService]

  topic --> mysql[(aviation Prisma / MySQL)]
  weather --> kma[기상청 이미지]
```

`features/` 아래에는 퀴즈, 공항 내비게이션, 날씨, 스케줄, 사용자, 메시징이 있습니다. HTTP로 노출되는 범위는 컨트롤러 기준입니다. 지식/토픽, 날씨 수집, 약어 조회·방송입니다.

화면: 대시보드, 토픽, 날씨, 백업.

## AIPR

이슈를 가져와 계획과 빌드를 돌리고 PR로 잇는 모듈입니다. Nest `AppModule`에 없고, `main.ts`가 Express 라우터를 `/api/aipr`에 붙입니다. 워커는 같은 프로세스에서 `initWorkers()`로 시작합니다.

```mermaid
flowchart TB
  ui["/aipr"] --> router["Express /api/aipr"]

  subgraph public [인증 없이]
    fb[feedback]
    login[auth/login, refresh]
    gh[webhooks/github]
    gl[webhooks/gitlab]
  end

  subgraph admin [aiprAuthMiddleware]
    issues[admin/issues]
    providers[admin/providers]
    repos[repositories / auto-pilot / runner-mode]
    gitissues[remote issues import]
    config[admin/config]
    logs["issues/:id/logs SSE"]
  end

  router --> public
  router --> admin

  gh --> queues
  gl --> queues
  issues --> queues

  subgraph queues [BullMQ]
    plan[plan worker]
    build[build worker]
  end

  plan --> runner[claude-runner / provider-client]
  build --> runner
  runner --> agents[claude_cli]
  runner --> git["GitHub / GitLab"]
  admin --> db[(aipr Prisma)]
  queues --> redis[(Redis)]
```

에이전트 구현은 `backend/src/modules/aipr/agent/`입니다. 제공자는 `claude_cli`입니다.

`AgentController` 클래스는 있으나 `routes.ts`에 등록되어 있지 않습니다. 계획/빌드 진입은 워커입니다.

화면: 홈, 이슈, 이슈 상세, 저장소, 저장소별 이슈, 프로바이더, 설정, 위젯. 이슈 등 보호 라우트는 로그인 전 401로 갑니다.

## vision_cam

`vision_cam/`은 맥에서 개발하고 라즈베리파이로 옮기는 OpenCV 실시간 카메라 모듈입니다. 파이프라인은 CLI로 기동하고, Vue `/vision/cam`은 Nest가 `GET /status`와 MJPEG `/stream.mjpg`를 프록시한 화면입니다. 분석기·ROI·decision 규칙은 프로세스 시작 시에만 바뀝니다.

```mermaid
flowchart LR
  src["카메라 / 파일 / RTSP<br/>sources.py"] --> pipe[pipeline.py]
  roi[roi.py] --> pipe

  pipe --> motion[motion MOG2]
  pipe --> face[face Haar]
  pipe --> object["object MobileNet-SSD"]
  pipe --> bright[brightness]

  motion --> decision[decision.py]
  face --> decision
  object --> decision
  bright --> decision

  decision --> out["오버레이 또는 MJPEG stream.py"]
```

패키지 경로는 `vision_cam/vision_cam/`입니다. 판단과 출력값이 분리되어 있습니다. `STOP`은 속도와 조향을 즉시 0으로 둡니다. `SLOW`와 `GO`는 프레임마다 `accel_step`, `decel_step`, `steer_step`만큼만 목표로 이동합니다. 진입점은 `python -m vision_cam`입니다. 설명은 [vision_cam/README.md](../../vision_cam/README.md)에 있습니다.

## vision_judge

`vision_judge/`는 Qwen3-VL logit으로 이미지를 판단하는 FastAPI 서버입니다. 텍스트를 생성하지 않고 선택지 토큰 확률만 계산합니다. 이력은 SQLite, 업로드 이미지는 로컬 디렉터리에 둡니다. Vue `/vision/judge`는 Nest를 통해 health, bool/choice, JSON 이력, 이미지를 테스트합니다.

```mermaid
flowchart LR
  vue["Vite /vision/judge"] --> nest["Nest /api/vision/judge"]
  client["POST /judge/bool<br/>POST /judge/choice"] --> router[judge_router]
  recordsApi["GET /health<br/>GET /api/records"] --> web[web_router]
  nest --> client
  nest --> recordsApi

  router --> svc[JudgeService]
  web --> repo
  svc --> vlm["VlmCore<br/>Qwen3-VL"]
  svc --> repo[JudgeRecordRepository]
  svc --> images[ImageRepository]

  repo --> sqlite[("SQLite<br/>vision_judge.db")]
  images --> files["data/ 이미지"]
```

앱 진입은 `vision_judge.main`입니다. 모델은 프로세스 시작 시 한 번 로드되고, device는 cuda, mps, cpu 순으로 고릅니다. 기본 포트는 8000입니다. 설명은 [vision_judge/README.md](../../vision_judge/README.md)에 있습니다.

## 공통 모듈

| 모듈 | 역할 |
|------|------|
| `AppConfigModule` | DB 설정 서비스, 시드, 암호화 키 |
| `CommonModule` | `/api/common` (예: `sys-i18n`) |
| `RbacModule` | 선언된 권한 동기화, `/api/rbac` 관리 API |
| Workschd WebSocket | Nest HTTP 서버에 붙는 실시간 채널 |
| Workschd scraper scheduler | 프로세스 기동 시 빈소 수집 스케줄 |

## 로컬 포트

| 프로세스 | 기본 포트 | 설정 |
|----------|-----------|------|
| Backend | 9002 | `BACKEND_PORT` |
| Frontend | 9003 | `FRONTEND_PORT` |
| vision_cam MJPEG | 실행 시 지정 | `python -m vision_cam --stream` |
| vision_judge | 8000 | `PORT`, `./run.sh` |
| Redis | 6379 | `REDIS_PORT` |
| MySQL | 3306 | `DATABASE_URL` |
