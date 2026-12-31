import { RouteRecordRaw } from 'vue-router';
import { useUserStore } from '@/stores/common/store_user';
import aviationRoutes from '@/modules/aviation/router/routes';
import aiprRoutes from '@/modules/aipr/router/routes';
import visionRoutes from '@/modules/vision/router/routes';
import investRoutes from '@/modules/invest/router/routes';

// ─── Common Routes ───────────────────────────────────────────────
const commonRoutes: RouteRecordRaw[] = [
    // 메인: AI 구축 설계 컨설팅 랜딩 (공개, 브라우저 언어 기반 ko/en/ja)
    { path: '/', name: 'home', component: () => import('@/views/ConsultingLanding.vue'), meta: { icon: 'home', titleKey: 'consulting.meta.title', descriptionKey: 'consulting.meta.description', public: true, hidden: true } },
    // 컨설팅: 필요 문서 안내 + 기업/시스템 분석 문서 제출 (공개)
    { path: '/portfolio', name: 'ConsultingPortfolio', component: () => import('@/views/ConsultingPortfolio.vue'), meta: { icon: 'work', titleKey: 'consulting.portfolio.meta.title', descriptionKey: 'consulting.portfolio.meta.description', public: true, hidden: true } },
    { path: '/legal/terms', name: 'ConsultingLegalTerms', component: () => import('@/views/ConsultingLegal.vue'), props: { doc: 'terms' }, meta: { icon: 'gavel', titleKey: 'consulting.legal.terms.title', public: true, hidden: true } },
    { path: '/legal/refund', name: 'ConsultingLegalRefund', component: () => import('@/views/ConsultingLegal.vue'), props: { doc: 'refund' }, meta: { icon: 'gavel', titleKey: 'consulting.legal.refund.title', public: true, hidden: true } },
    { path: '/legal/privacy', name: 'ConsultingLegalPrivacy', component: () => import('@/views/ConsultingLegal.vue'), props: { doc: 'privacy' }, meta: { icon: 'gavel', titleKey: 'consulting.legal.privacy.title', public: true, hidden: true } },
    { path: '/consulting/documents', name: 'ConsultingDocuments', component: () => import('@/views/ConsultingDocuments.vue'), meta: { icon: 'upload_file', titleKey: 'consulting.documents.meta.title', descriptionKey: 'consulting.documents.meta.description', public: true, hidden: true } },
    { path: '/platform', name: 'platform', redirect: '/workschd', meta: { hidden: true } },
    { path: '/platform/subscriptions', redirect: '/admin/subscriptions', meta: { hidden: true } },
    { path: '/feedback-admin', redirect: '/admin/feedback', meta: { hidden: true } },
    { path: '/consulting-admin/payments', redirect: '/admin/consulting/payments', meta: { hidden: true } },
    { path: '/consulting-admin/content', redirect: '/admin/consulting/content', meta: { hidden: true } },
    {
        path: '/admin',
        name: 'Admin',
        component: () => import('@/layout/RouteView.vue'),
        meta: { icon: 'admin_panel_settings', project: 'admin', requiresAuth: true, loginPath: '/login', titleKey: 'modules.admin' },
        redirect: () => (useUserStore().rbacProfile?.isSuperAdmin ? '/admin/users' : '/admin/feedback'),
        children: [
            { path: 'users', name: 'AdminUsers', component: () => import('@/views/admin/AdminUsersView.vue'), meta: { icon: 'group', requiresAuth: true, loginPath: '/login', superAdminOnly: true, titleKey: 'routes.adminUsers' } },
            { path: 'subscriptions', name: 'platform-subscriptions', component: () => import('@/views/admin/ModuleSubscriptionsView.vue'), meta: { icon: 'manage_accounts', requiresAuth: true, loginPath: '/login', superAdminOnly: true, ownerPermission: 'platform_user_permission', titleKey: 'routes.userPermissions' } },
            { path: 'integrations', name: 'IntegrationsAdmin', component: () => import('@/views/admin/IntegrationsAdminPage.vue'), meta: { icon: 'hub', requiresAuth: true, loginPath: '/login', superAdminOnly: true, titleKey: 'routes.integrations', rbacPermission: 'workschd:page:admin-config' } },
            { path: 'config', name: 'SystemConfigAdmin', component: () => import('@/views/admin/SystemConfigAdminPage.vue'), meta: { icon: 'settings', requiresAuth: true, loginPath: '/login', superAdminOnly: true, titleKey: 'routes.systemConfig', rbacPermission: 'workschd:page:admin-config' } },
            {
                path: 'rbac',
                name: 'RbacAdmin',
                component: () => import('@/views/admin/rbac/RbacAdminLayout.vue'),
                meta: { icon: 'admin_panel_settings', requiresAuth: true, loginPath: '/login', superAdminOnly: true, titleKey: 'routes.rbacManage', rbacPermission: 'workschd:page:admin-rbac' },
                redirect: { name: 'RbacRoles' },
                children: [
                    { path: 'roles', name: 'RbacRoles', component: () => import('@/views/admin/rbac/RoleManagePage.vue'), meta: { hidden: true, requiresAuth: true, superAdminOnly: true, titleKey: 'routes.rbacRoles' } },
                    { path: 'permissions', name: 'RbacPermissions', component: () => import('@/views/admin/rbac/PermissionManagePage.vue'), meta: { hidden: true, requiresAuth: true, superAdminOnly: true, titleKey: 'routes.rbacPermissions' } },
                    { path: 'role-permissions', name: 'RbacRolePermissions', component: () => import('@/views/admin/rbac/RolePermissionPage.vue'), meta: { hidden: true, requiresAuth: true, superAdminOnly: true, titleKey: 'routes.rbacRolePermissions' } },
                    { path: 'subjects', name: 'RbacSubjects', component: () => import('@/views/admin/rbac/SubjectRolePage.vue'), meta: { hidden: true, requiresAuth: true, superAdminOnly: true, titleKey: 'routes.rbacSubjectRoles' } },
                ],
            },
            { path: 'records', name: 'AdminRecords', component: () => import('@/views/admin/AdminRecordsView.vue'), meta: { icon: 'storage', requiresAuth: true, loginPath: '/login', superAdminOnly: true, titleKey: 'routes.adminRecords' } },
            { path: 'invest/indicators', name: 'AdminInvestIndicators', component: () => import('@/modules/invest/views/InvestIndicatorsView.vue'), meta: { icon: 'show_chart', requiresAuth: true, loginPath: '/login', superAdminOnly: true, titleKey: 'routes.investIndicatorsAdmin' } },
            { path: 'feedback', name: 'feedback-admin', component: () => import('@/views/admin/FeedbackAdminView.vue'), meta: { icon: 'rate_review', requiresAuth: true, roles: ['ADMIN'], loginPath: '/login', titleKey: 'routes.feedbackAdmin' } },
            { path: 'consulting/payments', name: 'consulting-payments-admin', component: () => import('@/views/admin/ConsultingPaymentsAdminView.vue'), meta: { icon: 'payments', requiresAuth: true, roles: ['ADMIN'], loginPath: '/login', titleKey: 'routes.paymentsAdmin' } },
            { path: 'consulting/content', name: 'consulting-content-admin', component: () => import('@/views/admin/ConsultingContentAdminView.vue'), meta: { icon: 'edit_note', requiresAuth: true, roles: ['ADMIN'], loginPath: '/login', titleKey: 'routes.contentAdmin' } },
        ],
    },
    { path: '/about', name: 'about', component: () => import('@/views/workschd/About.vue'), meta: { icon: 'info', titleKey: 'routes.about', public: true, hidden: true } },
    // 상조 팀장 대상 상품 랜딩 (공개): FuneralHub 장례 보드 + 상조 근무(도우미 배치) 단일 페이지
    { path: '/funeralhub', name: 'FuneralHubLanding', component: () => import('@/views/workschd/ServiceLanding.vue'), meta: { icon: 'dashboard', titleKey: 'routes.funeralHubLanding', public: true, hidden: true } },
    { path: '/subscription', name: 'Subscription', component: () => import('@/views/workschd/Subscription.vue'), meta: { icon: 'card_membership', titleKey: 'routes.subscription', public: true, hidden: true } },
    { path: '/privacy-policy', name: 'PrivacyPolicy', component: () => import('@/views/workschd/PrivacyPolicy.vue'), meta: { icon: 'policy', hidden: true, titleKey: 'routes.privacy' } },
    { path: '/terms', name: 'Terms', component: () => import('@/views/workschd/Terms.vue'), meta: { icon: 'description', hidden: true, titleKey: 'routes.terms' } },
    { path: '/dashboard', name: 'Dashboard', component: () => import('@/views/workschd/Dashboard.vue'), meta: { icon: 'dashboard', titleKey: 'routes.dashboard', requiresAuth: true, loginPath: '/login', ownerPermission: 'platform_dashboard' } },
    { path: '/help', name: 'help', component: () => import('@/views/help/HelpView.vue'), meta: { icon: 'help', titleKey: 'routes.help', public: true, hidden: true } },
    { path: '/help/:section', name: 'help-section', component: () => import('@/views/help/HelpView.vue'), meta: { icon: 'help', titleKey: 'routes.help', public: true, hidden: true } },
];

// ─── Auth & Account Routes ───────────────────────────────────────
const authRoutes: RouteRecordRaw[] = [
    { path: '/login', name: 'login', component: () => import('@/views/common/auth/Login.vue'), meta: { icon: 'login', hidden: true, titleKey: 'routes.login' } },
    { path: '/redirect', name: 'redirect', component: () => import('@/views/common/auth/redirect.vue'), meta: { icon: 'refresh', hidden: true, titleKey: 'routes.redirect' } },
    { path: '/signup', name: 'Signup', component: () => import('@/views/common/auth/Signup.vue'), meta: { icon: 'person_add', requiresAuth: false, hidden: true, titleKey: 'routes.signup' } },
    { path: '/account/billing', name: 'AccountBilling', component: () => import('@/views/common/account/AccountBilling.vue'), meta: { icon: 'credit_card', hidden: true, requiresAuth: true, loginPath: '/login', titleKey: 'routes.billing' } },
    { path: '/account/profile', name: 'AccountProfile', component: () => import('@/views/common/account/AccountProfile.vue'), meta: { icon: 'person', hidden: true, requiresAuth: true, loginPath: '/login', titleKey: 'routes.profile' } },
    { path: '/account/schedule', name: 'AccountSchedule', component: () => import('@/views/common/account/AccountSchedule.vue'), meta: { icon: 'calendar_today', hidden: true, requiresAuth: true, loginPath: '/login' } },
    { path: '/workschd/login', name: 'WorkschdLogin', redirect: () => ({ path: '/login', query: { service: 'workschd' } }), meta: { hidden: true } },
    { path: '/workschd/signup', name: 'WorkschdSignup', component: () => import('@/views/workschd/WorkschdSignup.vue'), meta: { icon: 'person_add', hidden: true } },
    { path: '/auth/callback', name: 'AuthCallback', component: () => import('@/views/common/auth/AuthCallback.vue'), meta: { icon: 'refresh', hidden: true } },
];

// ─── Error Routes ────────────────────────────────────────────────
const errorRoutes: RouteRecordRaw[] = [
    { path: '/401', name: 'Unauthorized', component: () => import('@/views/common/error/401.vue'), meta: { icon: 'gpp_bad', hidden: true } },
    { path: '/403', name: 'Forbidden', component: () => import('@/views/common/error/403.vue'), meta: { icon: 'block', hidden: true } },
];

// ─── Sub-Project Routes (separated by project) ──────────────────
// Each sub-project has its own entry path prefix:
//   /aviation/*   → Aviation
//   /workschd/*   → Workschd

// ─── Assemble All Routes ─────────────────────────────────────────
export const routes: RouteRecordRaw[] = [
    ...commonRoutes,
    ...authRoutes,
    ...aviationRoutes,
    {
        path: '/workschd',
        name: 'Workschd',
        component: () => import('@/layout/RouteView.vue'),
        meta: { icon: 'business_center', project: 'workschd', requiresAuth: true, loginPath: '/login', ownerPermission: 'platform_hub' },
        redirect: { name: 'workschd-home' },
        children: [
            {
                path: 'auth/callback',
                name: 'WorkschdAuthCallback',
                component: () => import('@/views/common/auth/AuthCallback.vue'),
                meta: { hidden: true },
            },
        ],
    },
    ...aiprRoutes,
    ...visionRoutes,
    ...investRoutes,
    ...errorRoutes,
    { path: '/:pathMatch(.*)*', name: 'NotFound', component: () => import('@/views/common/error/404.vue'), meta: { icon: 'search_off', hidden: true } }
];
