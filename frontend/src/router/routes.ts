import { RouteRecordRaw } from 'vue-router';
import workschdRoutes from '@/modules/workschd/router/routes';
import aviationRoutes from '@/modules/aviation/router/routes';
import aiprRoutes from '@/modules/aipr/router/routes';
import visionRoutes from '@/modules/vision/router/routes';

// ─── Common Routes ───────────────────────────────────────────────
const commonRoutes: RouteRecordRaw[] = [
    // 메인: AI 구축 설계 컨설팅 랜딩 (공개, 브라우저 언어 기반 ko/en/ja)
    { path: '/', name: 'home', component: () => import('@/views/ConsultingLanding.vue'), meta: { icon: 'home', titleKey: 'consulting.meta.title', descriptionKey: 'consulting.meta.description', public: true, layout: 'blank', hidden: true } },
    // 컨설팅: 필요 문서 안내 + 기업/시스템 분석 문서 제출 (공개)
    { path: '/portfolio', name: 'ConsultingPortfolio', component: () => import('@/views/ConsultingPortfolio.vue'), meta: { icon: 'work', titleKey: 'consulting.portfolio.meta.title', descriptionKey: 'consulting.portfolio.meta.description', public: true, layout: 'blank', hidden: true } },
    { path: '/consulting/documents', name: 'ConsultingDocuments', component: () => import('@/views/ConsultingDocuments.vue'), meta: { icon: 'upload_file', titleKey: 'consulting.documents.meta.title', descriptionKey: 'consulting.documents.meta.description', public: true, layout: 'blank', hidden: true } },
    // 기존 통합 플랫폼 랜딩 (모듈 진입)
    { path: '/platform', name: 'platform', component: () => import('@/views/Landing.vue'), meta: { icon: 'apps', titleKey: 'routes.platform', integrated: true } },
    { path: '/about', name: 'about', component: () => import('@/modules/workschd/views/main/About.vue'), meta: { icon: 'info', titleKey: 'routes.about' } },
    { path: '/subscription', name: 'Subscription', component: () => import('@/modules/workschd/views/main/Subscription.vue'), meta: { icon: 'card_membership', titleKey: 'routes.subscription' } },
    { path: '/privacy-policy', name: 'PrivacyPolicy', component: () => import('@/modules/workschd/views/main/PrivacyPolicy.vue'), meta: { icon: 'policy', hidden: true, titleKey: 'routes.privacy' } },
    { path: '/terms', name: 'Terms', component: () => import('@/modules/workschd/views/main/Terms.vue'), meta: { icon: 'description', hidden: true, titleKey: 'routes.terms' } },
    { path: '/dashboard', name: 'Dashboard', component: () => import('@/modules/workschd/views/main/Dashboard.vue'), meta: { icon: 'dashboard', titleKey: 'routes.dashboard', requiresAuth: true, loginPath: '/workschd/login' } },
    { path: '/feedback-admin', name: 'feedback-admin', component: () => import('@/views/admin/FeedbackAdminView.vue'), meta: { icon: 'feedback', hidden: true, requiresAuth: true, roles: ['ADMIN'], loginPath: '/login', titleKey: 'routes.feedbackAdmin' } },
];

// ─── Auth & Account Routes ───────────────────────────────────────
const authRoutes: RouteRecordRaw[] = [
    { path: '/login', name: 'login', component: () => import('@/views/common/auth/Login.vue'), meta: { icon: 'login', hidden: true, titleKey: 'routes.login' } },
    { path: '/redirect', name: 'redirect', component: () => import('@/views/common/auth/redirect.vue'), meta: { icon: 'refresh', hidden: true, titleKey: 'routes.redirect' } },
    { path: '/signup', name: 'Signup', component: () => import('@/views/common/auth/Signup.vue'), meta: { icon: 'person_add', requiresAuth: false, hidden: true, titleKey: 'routes.signup' } },
    { path: '/account/profile', name: 'AccountProfile', component: () => import('@/views/common/account/AccountProfile.vue'), meta: { icon: 'person', hidden: true, requiresAuth: true, loginPath: '/login' } },
    { path: '/account/schedule', name: 'AccountSchedule', component: () => import('@/views/common/account/AccountSchedule.vue'), meta: { icon: 'calendar_today', hidden: true, requiresAuth: true, loginPath: '/login' } },
    { path: '/workschd/login', name: 'WorkschdLogin', redirect: () => ({ path: '/login', query: { service: 'workschd' } }) },
    { path: '/workschd/signup', name: 'WorkschdSignup', component: () => import('@/modules/workschd/views/WorkschdSignup.vue'), meta: { icon: 'person_add', hidden: true } },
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
    ...workschdRoutes,
    ...aiprRoutes,
    ...visionRoutes,
    ...errorRoutes,
    { path: '/:pathMatch(.*)*', name: 'NotFound', component: () => import('@/views/common/error/404.vue'), meta: { icon: 'search_off', hidden: true } }
];
