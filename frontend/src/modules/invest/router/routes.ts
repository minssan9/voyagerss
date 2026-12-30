import { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: '/invest',
    name: 'Invest',
    component: () => import('@/layout/RouteView.vue'),
    meta: { icon: 'show_chart', project: 'invest', requiresModule: 'invest' },
    redirect: { name: 'invest-home' },
    children: [
      {
        path: '',
        name: 'invest-home',
        component: () => import('@/modules/invest/views/InvestLandingView.vue'),
        meta: { icon: 'home', titleKey: 'routes.investHome', publicForGuests: true },
      },
      {
        path: 'dashboard',
        name: 'invest-dashboard',
        component: () => import('@/modules/invest/views/InvestDashboardView.vue'),
        meta: { icon: 'stacked_line_chart', titleKey: 'routes.investDashboard', publicForGuests: true },
      },
      {
        path: 'indicators',
        name: 'invest-indicators',
        component: () => import('@/modules/invest/views/InvestIndicatorsView.vue'),
        meta: {
          icon: 'tune',
          titleKey: 'routes.investIndicators',
          requiresAuth: true,
          loginPath: '/login',
        },
      },
    ],
  },
]

export default routes
