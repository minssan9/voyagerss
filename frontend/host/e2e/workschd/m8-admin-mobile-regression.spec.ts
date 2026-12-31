import { test, expect, Page } from '@playwright/test';

const MOCK_USER = {
  accountId: 1,
  username: '관리자',
  email: 'admin@voyagerss.com',
  teamId: 1,
  accountRoles: [{ roleType: 'ADMIN' }, { roleType: 'SUPER_ADMIN' }],
};

const MOCK_RBAC = {
  isAdmin: true,
  isSuperAdmin: true,
  modules: ['workschd', 'aviation', 'aipr', 'vision'],
  subscriptions: ['workschd', 'aviation', 'aipr', 'vision'],
  permissions: ['workschd_tasks_admin', 'workschd_tasks', 'workschd_funeral', 'platform_hub', 'platform_user_permission'],
  pages: [
    { code: 'workschd:page:admin-dashboard' },
    { code: 'workschd:page:admin-config' },
    { code: 'workschd:page:admin-rbac' },
  ],
  roles: [{ id: 1, code: 'SUPER_ADMIN', name: 'Super Admin' }],
};

const MOCK_TEAMS = [
  {
    id: 1,
    name: '인천 본부팀',
    region: '인천',
    scheduleType: '주간',
    location: '인천 남동구',
    memberCount: 14,
    createdAt: '2026-12-01T00:00:00Z',
    joinRequests: [
      { id: 101, teamId: 1, accountId: 20, userName: '김신규', email: 'new@test.com', requestDate: '2026-12-28T05:00:00Z', status: 'PENDING' },
    ],
  },
  {
    id: 2,
    name: '부천 1팀',
    region: '부천',
    scheduleType: '교대',
    location: '부천 원미구',
    memberCount: 9,
    createdAt: '2026-12-05T00:00:00Z',
    joinRequests: [],
  },
];

const MOCK_SHOPS = [
  { id: 11, teamId: 1, name: '가천대 길병원 장례식장', district: '남동구', address: '인천 남동구 남동대로 774', phone: '032-460-3444', capacity: 8, status: 'ACTIVE' },
  { id: 12, teamId: 1, name: '인하대병원 장례식장', district: '중구', address: '인천 중구 인항로 27', phone: '032-890-3180', capacity: 6, status: 'ACTIVE' },
];

const soonIso = new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString();
const soonEndIso = new Date(Date.now() + 11 * 60 * 60 * 1000).toISOString();

const MOCK_TASKS = [
  {
    id: 201,
    title: '故 홍길동 빈소 오전 근무',
    description: '특실 201호 안내 및 접객 지원',
    status: 'OPEN',
    teamId: 1,
    shopId: 11,
    workerCount: 3,
    currentWorkerCount: 1,
    startDateTime: soonIso,
    endDateTime: soonEndIso,
    team: { id: 1, name: '인천 본부팀' },
    shop: MOCK_SHOPS[0],
    taskEmployees: [
      { id: 501, taskId: 201, accountId: 30, status: 'PENDING', appliedAt: new Date().toISOString(), account: { accountId: 30, username: '박지원', email: 'park@test.com' } },
    ],
  },
  {
    id: 202,
    title: '인하대병원 야간 당직 근무',
    description: '빈소 정리 및 야간 대기',
    status: 'CLOSED',
    teamId: 1,
    shopId: 12,
    workerCount: 2,
    currentWorkerCount: 2,
    startDateTime: soonIso,
    endDateTime: soonEndIso,
    team: { id: 1, name: '인천 본부팀' },
    shop: MOCK_SHOPS[1],
    taskEmployees: [],
  },
];

async function installAdminApiMocks(page: Page) {
  await page.addInitScript(() => {
    document.cookie = 'accessToken=mock-e2e-token; path=/';
    localStorage.setItem('accessToken', 'mock-e2e-token');
    localStorage.setItem('locale', 'ko');
  });

  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    const p = url.pathname;

    const json = (body: unknown, status = 200) =>
      route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

    if (p.endsWith('/account/user') || p.includes('/account/me') || p.includes('/workschd/account/me') || p.includes('/identity/me')) {
      return json(MOCK_USER);
    }
    if (p.includes('/account/1/info') || p.includes('/account/info')) {
      return json({ accountId: 1, teamId: 1 });
    }
    if (p.includes('/account/1/teams')) {
      return json({ content: MOCK_TEAMS });
    }
    if (p.includes('/rbac/me') || p.includes('/rbac/profile')) {
      return json({ result: 'SUCCESS', data: MOCK_RBAC });
    }
    if (p.includes('/statistics/dashboard')) {
      return json({
        totalTasks: 18,
        openTasks: 6,
        closedTasks: 8,
        cancelledTasks: 1,
        totalWorkers: 34,
        activeWorkers: 21,
        totalTeams: 2,
        activeTeams: 2,
        totalNotifications: 10,
        unreadNotifications: 2,
        tasksByStatus: [
          { status: 'OPEN', count: 6 },
          { status: 'CLOSED', count: 8 },
          { status: 'COMPLETED', count: 3 },
        ],
        tasksByRegion: [
          { region: '인천', count: 12 },
          { region: '부천', count: 6 },
        ],
        workersByTeam: [],
        recentActivities: [],
      });
    }
    if (p.match(/\/workschd\/team\/\d+\/shop/)) return json(MOCK_SHOPS);
    if (p.match(/\/workschd\/team\/\d+\/members/)) {
      return json({
        content: [{ id: 1, accountId: 10, username: '이팀장', email: 'leader@test.com', role: 'LEADER', joinedAt: '2026-12-01T00:00:00Z' }],
        totalElements: 1,
      });
    }
    if (p.match(/\/workschd\/team\/\d+\/schedule-config/)) {
      return json({ minStaffPerDay: {}, maxOffDaysPerMonth: {}, maxConsecutiveWorkDays: 5, generationFrequency: 'WEEKLY' });
    }
    if (p.includes('/workschd/team')) {
      return json({ content: MOCK_TEAMS, totalElements: MOCK_TEAMS.length, totalPages: 1 });
    }
    if (p.match(/\/workschd\/task\/\d+\/employees/)) {
      return json(MOCK_TASKS[0].taskEmployees);
    }
    if (p.includes('/workschd/task')) {
      return json({ content: MOCK_TASKS, totalElements: MOCK_TASKS.length, totalPages: 1 });
    }
    if (p.includes('/workschd/scraper/status')) {
      return json({ isRunning: false, lastRunAt: '2026-12-29T00:00:00Z' });
    }
    if (p.includes('/workschd/admin/config/catalog') || p.includes('/system-config/catalog')) {
      return json({
        data: [
          { key: 'WORKSCHD_KAKAO_NOTIFICATIONS_ENABLED', category: 'workschd', description: '카카오 알림', isSecret: false },
          { key: 'WORKSCHD_SCRAPER_ENABLED', category: 'scraper', description: '스크래퍼 활성화', isSecret: false },
          { key: 'WORKSCHD_SCRAPER_CRON', category: 'scraper', description: '수집 주기', isSecret: false },
          { key: 'WORKSCHD_SCRAPER_LISTING_URL_OVERRIDES_JSON', category: 'scraper', description: 'URL 오버라이드', isSecret: false },
        ],
      });
    }
    if (p.includes('/workschd/admin/config/integrations') || p.includes('/system-config/integrations')) {
      return json({ data: [{ id: 'kakao', configured: true, source: 'env' }] });
    }
    if (p.includes('/workschd/admin/config/') || p.includes('/system-config/value')) {
      if (p.includes('WORKSCHD_SCRAPER_CRON') || url.searchParams.get('key') === 'WORKSCHD_SCRAPER_CRON') {
        return json({ key: 'WORKSCHD_SCRAPER_CRON', value: '*/30 * * * *' });
      }
      if (p.includes('WORKSCHD_SCRAPER_LISTING_URL_OVERRIDES_JSON') || url.searchParams.get('key') === 'WORKSCHD_SCRAPER_LISTING_URL_OVERRIDES_JSON') {
        return json({ key: 'WORKSCHD_SCRAPER_LISTING_URL_OVERRIDES_JSON', value: '{"길병원":"https://example.com"}' });
      }
      return json({ key: 'k', value: 'false' });
    }
    if (p.includes('/rbac/roles')) return json({ result: 'SUCCESS', data: [{ id: 1, code: 'ADMIN', name: '관리자', isSystem: true }] });
    if (p.includes('/admin/users')) return json({ data: [{ id: '1', email: 'admin@voyagerss.com', displayName: '관리자', modules: ['workschd'] }] });

    return json({ data: [] });
  });
}

async function auditCurrentScreen(page: Page, isMobile: boolean) {
  const metrics = await page.evaluate((mobile) => {
    const vw = window.innerWidth;
    const docOverflow = Math.max(0, document.documentElement.scrollWidth - vw);
    const bodyOverflow = Math.max(0, document.body.scrollWidth - vw);

    const smallButtons: Array<{ text: string; w: number; h: number }> = [];
    if (mobile) {
      const scope = document.querySelectorAll('.workschd-page, .admin-page, .q-dialog, .admin-tabbar, .workschd-mobile-fab');
      const btns: Element[] = [];
      scope.forEach((root) => {
        btns.push(...Array.from(root.querySelectorAll('button, .q-btn, a.workschd-admin-nav__item, a.admin-tabbar__item')));
      });
      for (const el of btns) {
        const rect = el.getBoundingClientRect();
        const style = window.getComputedStyle(el);
        if (rect.width === 0 || rect.height === 0 || style.visibility === 'hidden' || style.display === 'none') continue;
        if (rect.right < 0 || rect.left > vw) continue;
        if (rect.width < 36 || rect.height < 36) {
          smallButtons.push({ text: (el.textContent || '').trim().slice(0, 24), w: Math.round(rect.width), h: Math.round(rect.height) });
        }
      }
    }

    const bodyText = document.body.innerText || '';
    const rawKeyMatches = bodyText.match(/\b(?:task|team|admin|common|moduleSettings|systemConfig|rbac)\.[a-zA-Z0-9_.]+\b/g) || [];
    return { docOverflow, bodyOverflow, smallButtons, rawKeys: [...new Set(rawKeyMatches)] };
  }, isMobile);

  expect(metrics.docOverflow, 'documentElement horizontal overflow').toBe(0);
  expect(metrics.bodyOverflow, 'body horizontal overflow').toBe(0);
  expect(metrics.rawKeys, `untranslated i18n keys: ${metrics.rawKeys.join(', ')}`).toEqual([]);
  if (isMobile) {
    expect(metrics.smallButtons, `touch targets < 36px: ${JSON.stringify(metrics.smallButtons)}`).toEqual([]);
  }
}

test.describe('Workschd Admin Mobile & Desktop Regression Suite', () => {
  const routes = [
    '/workschd/admin/dashboard',
    '/workschd/admin/team',
    '/workschd/admin/tasks',
    '/workschd/admin/settings',
    '/admin/rbac/roles',
    '/admin/config',
    '/admin/subscriptions',
  ];

  test('mobile 375x812 light mode has 0 overflow, 0 missing i18n keys, and valid touch targets', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await installAdminApiMocks(page);

    for (const target of routes) {
      await page.goto(target, { waitUntil: 'networkidle' });
      await page.waitForTimeout(250);
      expect(page.url()).not.toContain('/401');
      expect(page.url()).not.toContain('/403');
      await auditCurrentScreen(page, true);
    }

    // Verify Needs Attention card, clickable KPI drill-down & mobile bottom tabbar on Dashboard
    await page.goto('/workschd/admin/dashboard', { waitUntil: 'networkidle' });
    await expect(page.locator('.workschd-attention-card')).toBeVisible();
    await expect(page.locator('.admin-tabbar')).toBeVisible();

    // Verify inline pending approval toggle & duplicate action on TaskManage
    await page.goto('/workschd/admin/tasks', { waitUntil: 'networkidle' });
    await expect(page.locator('.workschd-mobile-fab')).toBeVisible();
    const pendingChip = page.locator('.task-card .q-chip', { hasText: /대기 1|Pending 1/ }).first();
    await expect(pendingChip).toBeVisible();
    await pendingChip.click();
    await expect(page.locator('.workschd-inline-pending')).toBeVisible();
    await auditCurrentScreen(page, true);

    // Verify Cron preset & Key-Value override editor on WorkschdSettings
    await page.goto('/workschd/admin/settings', { waitUntil: 'networkidle' });
    await expect(page.locator('.workschd-cron-preview')).toBeVisible();
    await expect(page.locator('.workschd-kv-row')).toHaveCount(1);
    await auditCurrentScreen(page, true);
  });

  test('desktop 1280x800 renders dashboard and task table cleanly', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await installAdminApiMocks(page);

    for (const target of ['/workschd/admin/dashboard', '/workschd/admin/tasks', '/workschd/admin/settings']) {
      await page.goto(target, { waitUntil: 'networkidle' });
      await page.waitForTimeout(200);
      await auditCurrentScreen(page, false);
    }
  });
});
