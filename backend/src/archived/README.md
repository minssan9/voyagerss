# archived

빌드·테스트에서 제외된 보관 코드 (`tsconfig.json` exclude, `jest.config.js` testPathIgnorePatterns). 앱에 연결되어 있지 않다.

## asset (토스증권 계좌 모니터) — 2026-12-25 보관
- 사유: 토스 Open API 는 허용 IP 등록이 필요하고 CORS 를 허용하지 않아, 서버 IP 를 사용자마다 등록해야 하는 구조라 B2C 운영이 어렵다.
- 프론트: `frontend/src/archived/asset/` (views, api, locales, 사용자 가이드 html)
- Prisma 스키마: `backend/prisma/archived/asset.prisma`
- DB: `V11__asset_snapshot.sql` 은 운영에 적용된 이력이 있어 `db/migration/` 에 그대로 둔다.
- 복구: 폴더를 `src/modules/asset/` 로 되돌리고 `app.module.ts`(AssetModule), `main.ts`(startAssetScheduler), `package.json` generate, `seed-config.ts`(TOSS_*/ASSET_*), 프론트 `routes.ts`(/asset, /asset-admin) 와 locales 를 다시 연결한다.
