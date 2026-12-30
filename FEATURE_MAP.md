<!-- manual -->
<!-- /manual -->

# voyagerss

## 홈
- Route: `/`
- Page: `frontend/src/views/ConsultingLanding.vue`

## 플랫폼 랜딩
- Route: `/platform`
- Page: `frontend/src/views/Landing.vue`

## 포트폴리오
- Route: `/portfolio`
- Page: `frontend/src/views/ConsultingPortfolio.vue`

## 컨설팅 문서 안내
- Route: `/consulting/documents`
- Page: `frontend/src/views/ConsultingDocuments.vue`

## 컨설팅 약관
- Route: `/legal/terms`
- Page: `frontend/src/views/ConsultingLegal.vue` (doc=terms)

## 컨설팅 환불 정책
- Route: `/legal/refund`
- Page: `frontend/src/views/ConsultingLegal.vue` (doc=refund)

## 컨설팅 개인정보
- Route: `/legal/privacy`
- Page: `frontend/src/views/ConsultingLegal.vue` (doc=privacy)

## 도움말
- Route: `/help`
- Page: `frontend/src/views/help/HelpView.vue`
- Selectors: [data-testid=help-page]

## 도움말 — 메뉴별
- Route: `/help/:section` (`aviation-charts` | `consulting` | `billing` | `consulting-admin` | `appearance`)
- Page: `frontend/src/views/help/HelpView.vue`
- Selectors: [data-testid=help-topic-aviation-charts], [data-testid=help-topic-consulting], [data-testid=help-topic-billing], [data-testid=help-topic-consulting-admin], [data-testid=help-topic-appearance]

## 소개
- Route: `/about`
- Page: `frontend/src/modules/workschd/views/main/About.vue`

## 장례 보드 소개 (FuneralHub 랜딩)
- Route: `/funeralhub`
- Page: `frontend/src/modules/workschd/views/main/ServiceLanding.vue` (product=funeralHub)
- Selectors: [data-testid=service-landing-funeralHub]

## 상조 근무 소개 (도우미 배치 랜딩)
- Route: `/sangjo`
- Page: `frontend/src/modules/workschd/views/main/ServiceLanding.vue` (product=sangjo)
- Selectors: [data-testid=service-landing-sangjo]

## 구독
- Route: `/subscription`
- Page: `frontend/src/modules/workschd/views/main/Subscription.vue`

## 개인정보 처리방침
- Route: `/privacy-policy`
- Page: `frontend/src/modules/workschd/views/main/PrivacyPolicy.vue`

## 이용약관
- Route: `/terms`
- Page: `frontend/src/modules/workschd/views/main/Terms.vue`

## 대시보드
- Route: `/dashboard`
- Page: `frontend/src/modules/workschd/views/main/Dashboard.vue`

## 피드백 관리
- Route: `/feedback-admin`
- Page: `frontend/src/views/admin/FeedbackAdminView.vue`

## 컨설팅 결제 관리
- Route: `/consulting-admin/payments`
- Page: `frontend/src/views/admin/ConsultingPaymentsAdminView.vue`

## 컨설팅 사이트 문구
- Route: `/consulting-admin/content`
- Page: `frontend/src/views/admin/ConsultingContentAdminView.vue`

## 로그인
- Route: `/login`
- Page: `frontend/src/views/common/auth/Login.vue`

## 로그인 리다이렉트
- Route: `/redirect`
- Page: `frontend/src/views/common/auth/redirect.vue`

## 가입
- Route: `/signup`
- Page: `frontend/src/views/common/auth/Signup.vue`

## 계정 프로필
- Route: `/account/profile`
- Page: `frontend/src/views/common/account/AccountProfile.vue`
- Selectors: [data-testid=notify-channel-email], [data-testid=notify-channel-slack], [data-testid=notify-channel-telegram]

## 계정 결제 관리
- Route: `/account/billing`
- Page: `frontend/src/views/common/account/AccountBilling.vue`

## 계정 일정
- Route: `/account/schedule`
- Page: `frontend/src/views/common/account/AccountSchedule.vue`

## 워크스케줄 로그인 별칭
- Route: `/workschd/login`
- Page: redirect → `/login?service=workschd`

## 워크스케줄 가입
- Route: `/workschd/signup`
- Page: `frontend/src/modules/workschd/views/WorkschdSignup.vue`

## 인증 콜백
- Route: `/auth/callback`
- Page: `frontend/src/views/common/auth/AuthCallback.vue`

## FAA 차트 (KLGC 주변 공항)
- Route: `/aviation/charts`
- Page: `frontend/src/modules/aviation/views/ChartBrowser.vue`

## FAA 차트 — 공항별 d-TPP
- Route: `/aviation/charts/:ident`
- Page: `frontend/src/modules/aviation/views/ChartAirport.vue`

## FAA 차트 — 지도 오버레이
- Route: `/aviation/charts/:ident/overlay?pdf=&cycle=&code=&name=`
- Page: `frontend/src/modules/aviation/views/ChartOverlay.vue`
- Map: `frontend/src/modules/aviation/components/ChartMapViewer.vue`
- Entry: layers icon on each chart row in `ChartAirport.vue`

## 401
- Route: `/401`
- Page: `frontend/src/views/common/error/401.vue`

## 403
- Route: `/403`
- Page: `frontend/src/views/common/error/403.vue`

## 404
- Route: `/:pathMatch(.*)*`
- Page: `frontend/src/views/common/error/404.vue`

## 항공 대시보드
- Route: `/aviation`
- Page: `frontend/src/modules/aviation/views/Dashboard.vue`

## 항공 토픽
- Route: `/aviation/topics`
- Page: `frontend/src/modules/aviation/views/TopicsManagement.vue`

## 항공 기상
- Route: `/aviation/weather`
- Page: `frontend/src/modules/aviation/views/WeatherManagement.vue`

## 항공 백업
- Route: `/aviation/backups`
- Page: `frontend/src/modules/aviation/views/BackupsManagement.vue`

## 항공 설정
- Route: `/aviation/settings`
- Page: `frontend/src/modules/aviation/views/AviationSettings.vue`
- Selectors: [data-testid=aviation-settings]

## 워크스케줄 홈
- Route: `/workschd`
- Page: `frontend/src/modules/workschd/views/main/Home.vue`

## 팀 참여
- Route: `/workschd/team/join/:token`
- Page: `frontend/src/modules/workschd/views/team/TeamJoin.vue`
- Selectors: [data-testid=team-join-loading], [data-testid=team-join-error], [data-testid=team-join-pending], [data-testid=team-join-already-member], [data-testid=team-join-success], [data-testid=team-join-page]

## 팀 관리
- Route: `/workschd/admin/team`
- Page: `frontend/src/modules/workschd/views/admin/TeamManage.vue`
- Components: `frontend/src/modules/workschd/components/dialog/TeamApproveDialog.vue`, `frontend/src/modules/workschd/components/team/TeamManageScheduleConfig.vue`, `frontend/src/modules/workschd/components/team/TeamManageShop.vue`
- Selectors: [data-testid=team-manage-page], [data-testid=team-approve-dialog], [data-testid=approve-join-request], [data-testid=reject-join-request], [data-testid=no-pending-requests], [data-testid=team-schedule-config], [data-testid=team-shop-management]

## 과제 관리
- Route: `/workschd/admin/tasks`
- Page: `frontend/src/modules/workschd/views/admin/TaskManage.vue`

## 과제 관리 모바일
- Route: `/workschd/admin/tasks/mobile`
- Page: `frontend/src/modules/workschd/views/admin/TaskManageMobile.vue`
- Selectors: button "Cancel", button "Save", button "Delete"

## 내 과제
- Route: `/workschd/m/tasks`
- Page: `frontend/src/modules/workschd/views/worker/TaskListMobile.vue`

## 주간 정산
- Route: `/workschd/settlement`
- Page: `frontend/src/modules/workschd/views/Settlement.vue`
- Selectors: [data-testid=settlement-page], [data-testid=settlement-week-nav], [data-testid=settlement-edit-time], [data-testid=settlement-copy-proof]

## 장례 보드
- Route: `/workschd/m/board`
- Page: `frontend/src/modules/workschd/views/worker/FuneralBoardView.vue`
- Selectors: [data-testid=funeral-board]

## 관리자 대시보드
- Route: `/workschd/admin/dashboard`
- Page: `frontend/src/modules/workschd/views/admin/AdminDashboard.vue`
- Selectors: [data-testid=admin-dashboard]

## 근무 설정
- Route: `/workschd/admin/settings`
- Page: `frontend/src/modules/workschd/views/admin/WorkschdSettings.vue`
- Selectors: [data-testid=workschd-settings], [data-testid=workschd-settings-save], [data-testid=config-kakao-notifications]

## 사용자 관리
- Route: `/admin/users`
- Page: `frontend/src/views/admin/AdminUsersView.vue`
- Components: `frontend/src/components/admin/AdminCrudTable.vue`
- Selectors: [data-testid=admin-users], [data-testid=admin-crud-add], [data-testid=admin-crud-save]

## 모듈 데이터
- Route: `/admin/records`
- Page: `frontend/src/views/admin/AdminRecordsView.vue`
- Components: `frontend/src/components/admin/AdminCrudTable.vue`
- Selectors: [data-testid=admin-records], [data-testid=admin-records-select], [data-testid=admin-records-note], [data-testid=admin-crud-add], [data-testid=admin-crud-save]

## 외부 연동 키
- Route: `/admin/integrations`
- Page: `frontend/src/views/admin/IntegrationsAdminPage.vue`
- Selectors: [data-testid=admin-integrations], [data-testid=admin-integrations-tab-global], [data-testid=admin-integrations-tab-aipr], [data-testid=admin-integrations-tab-vision], [data-testid=admin-integrations-tab-collection], [data-testid=admin-integrations-save-global], [data-testid=admin-integrations-test-all], [data-testid=admin-integration-test-smtp], [data-testid=admin-integration-result-smtp]
- UX: per-service cards (fields + Test + inline result); tab switch does not reload config; batch value load via `GET .../batch-values`

## 시스템 설정
- Route: `/admin/config`
- Page: `frontend/src/views/admin/SystemConfigAdminPage.vue`
- Selectors: [data-testid=admin-system-config], [data-testid=admin-config-tab-all], [data-testid=admin-config-tab-collection], [data-testid=admin-config-tab-site], [data-testid=admin-config-tab-security]

## 시스템 설정 별칭
- Route: `/workschd/admin/config`
- Page: redirect → `/admin/config`

## 권한 진입
- Route: `/admin/rbac`
- Page: redirect → `RbacRoles`

## 권한 진입 별칭
- Route: `/workschd/admin/rbac`
- Page: redirect → `/admin/rbac/roles`

## 역할
- Route: `/admin/rbac/roles`
- Page: `frontend/src/views/admin/rbac/RoleManagePage.vue`
- Components: `frontend/src/views/admin/rbac/RbacAdminLayout.vue`

## 권한
- Route: `/admin/rbac/permissions`
- Page: `frontend/src/views/admin/rbac/PermissionManagePage.vue`
- Components: `frontend/src/views/admin/rbac/RbacAdminLayout.vue`

## 역할 권한
- Route: `/admin/rbac/role-permissions`
- Page: `frontend/src/views/admin/rbac/RolePermissionPage.vue`
- Components: `frontend/src/views/admin/rbac/RbacAdminLayout.vue`

## 주체 역할
- Route: `/admin/rbac/subjects`
- Page: `frontend/src/views/admin/rbac/SubjectRolePage.vue`
- Components: `frontend/src/views/admin/rbac/RbacAdminLayout.vue`
- Behavior: subject rows show user name/email (not raw subject ID); toolbar search by name/email

## 불편·개선사항 등록
- Desktop: header inline feedback button (`MainHeader`); no layout floating FAB
- Mobile: same header inline button
- AIPR embed FAB (`#fb-fab`): draggable, position in `localStorage` key `aipr-fb-fab-pos`

## 사용자별 모듈 권한
- Route: `/admin/subscriptions`
- Page: `frontend/src/views/admin/ModuleSubscriptionsView.vue`
- Selectors: [data-testid=admin-subscriptions], [data-testid=admin-subscriptions-search], [data-testid=admin-subscriptions-user-table], [data-testid=admin-subscriptions-editor]

## 사용자별 모듈 권한 별칭
- Route: `/platform/subscriptions`
- Page: redirect → `/admin/subscriptions`

## 모바일 과제 별칭
- Route: `/workschd/task/list-mobile`
- Page: redirect → `TaskListMobile`

## 장례 보드 별칭
- Route: `/workschd/funeral-board`
- Page: redirect → `FuneralBoard`

## 팀 관리 별칭
- Route: `/workschd/team/manage`
- Page: redirect → `TeamManage`

## 과제 관리 별칭
- Route: `/workschd/task/manage`
- Page: redirect → `TaskManage`

## 모바일 과제 관리 별칭
- Route: `/workschd/task/manage-mobile`
- Page: redirect → `TaskManageMobile`

## 워크스케줄 인증 콜백
- Route: `/workschd/auth/callback`
- Page: `frontend/src/views/common/auth/AuthCallback.vue`

## AIPR 홈
- Route: `/aipr`
- Page: `frontend/src/modules/aipr/views/AiprHome.vue`

## AIPR 로그인 별칭
- Route: `/aipr/login`
- Page: redirect → `/login?service=aipr`

## AIPR 이슈
- Route: `/aipr/issues`
- Page: `frontend/src/modules/aipr/views/AiprIssuesList.vue`

## AIPR 이슈 상세
- Route: `/aipr/issues/:id`
- Page: `frontend/src/modules/aipr/views/AiprIssueDetail.vue`

## AIPR 설정
- Route: `/aipr/settings`
- Page: `frontend/src/modules/aipr/views/AiprSettings.vue`
- Selectors: [data-testid=aipr-consulting-save]
- Note: AIPR와 컨설팅은 하나의 서비스 설정 화면이다.

## AIPR 위젯
- Route: `/aipr/widget`
- Page: `frontend/src/modules/aipr/views/AiprWidget.vue`

## AIPR 제공자
- Route: `/aipr/providers`
- Page: `frontend/src/modules/aipr/views/AiprProviders.vue`

## AIPR 저장소
- Route: `/aipr/repos`
- Page: `frontend/src/modules/aipr/views/AiprRepos.vue`

## AIPR 저장소 이슈
- Route: `/aipr/repos/:repoId/issues`
- Page: `frontend/src/modules/aipr/views/AiprRepoIssues.vue`

## 비전 홈
- Route: `/vision`
- Page: `frontend/src/modules/vision/views/VisionHome.vue`

## 비전 설정
- Route: `/vision/settings`
- Page: `frontend/src/modules/vision/views/VisionSettings.vue`
- Selectors: [data-testid=vision-settings], [data-testid=vision-settings-save]

## 비전 카메라
- Route: `/vision/cam`
- Page: `frontend/src/modules/vision/views/VisionCamTest.vue`

## 비전 라이브
- Route: `/vision/live`
- Page: `frontend/src/modules/vision/views/VisionLiveTest.vue`

## 비전 판정
- Route: `/vision/judge`
- Page: `frontend/src/modules/vision/views/VisionJudgeTest.vue`

## 비전 3D 스캔
- Route: `/vision/scan`
- Page: `frontend/src/modules/vision/views/VisionScan.vue`
- Selectors: `[data-testid="scan-photos"]`, `[data-testid="scan-submit"]`, `[data-testid="scan-item"]`

## 투자 모듈 랜딩
- Route: `/invest`
- Page: `frontend/src/modules/invest/views/InvestLandingView.vue`
- Selectors: `[data-testid="invest-landing"]`

## 투자 매크로 대시보드
- Route: `/invest/dashboard`
- Page: `frontend/src/modules/invest/views/InvestDashboardView.vue`
- Components: `frontend/src/modules/invest/components/MacroPercentileChart.vue`
- Selectors: `[data-testid="invest-dashboard"]`, `[data-testid="invest-percentile-chart"]`

## 투자 매크로 지표 관리
- Route: `/invest/indicators` (및 `/admin/invest/indicators`)
- Page: `frontend/src/modules/invest/views/InvestIndicatorsView.vue`
- Selectors: `[data-testid="invest-indicators"]`, `[data-testid="invest-sync-all"]`, `[data-testid="invest-add-indicator"]`
