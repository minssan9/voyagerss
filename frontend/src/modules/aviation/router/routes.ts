import { RouteRecordRaw } from 'vue-router';

// Adapting imports to point to views in the module
// Assuming this file is at src/modules/aviation/router/routes.ts
// Views are at ../views/ (which is src/modules/aviation/views)
// But to be safe with alias, we can use relative.

const routes: RouteRecordRaw[] = [
    {
        path: '/aviation',
        name: 'Aviation',
        component: () => import('@/layout/RouteView.vue'),
        meta: { icon: 'flight', project: 'aviation', requiresModule: 'aviation' },
        redirect: { name: 'aviation-dashboard' },
        children: [
            {
                path: '',
                name: 'aviation-dashboard',
                component: () => import('@/modules/aviation/views/Dashboard.vue'),
                meta: { icon: 'dashboard', titleKey: 'routes.aviationDashboard' }
            },
            {
                path: 'charts',
                name: 'aviation-charts',
                component: () => import('@/modules/aviation/views/ChartBrowser.vue'),
                meta: { icon: 'map', titleKey: 'routes.aviationCharts', public: true }
            },
            {
                path: 'topics',
                name: 'aviation-topics',
                component: () => import('@/modules/aviation/views/TopicsManagement.vue'),
                meta: { icon: 'topic', titleKey: 'routes.aviationTopics' }
            },
            {
                path: 'weather',
                name: 'aviation-weather',
                component: () => import('@/modules/aviation/views/WeatherManagement.vue'),
                meta: { icon: 'wb_cloudy', titleKey: 'routes.aviationWeather' }
            },
            {
                path: 'settings',
                name: 'aviation-settings',
                component: () => import('@/modules/aviation/views/AviationSettings.vue'),
                meta: { icon: 'tune', titleKey: 'routes.aviationSettings', requiresAuth: true, loginPath: '/login', roles: ['ADMIN', 'SUPER_ADMIN'] }
            },
            {
                path: 'backups',
                name: 'aviation-backups',
                component: () => import('@/modules/aviation/views/BackupsManagement.vue'),
                meta: { icon: 'backup', titleKey: 'routes.aviationBackups' }
            },
            {
                path: 'charts/:ident',
                name: 'aviation-chart-airport',
                component: () => import('@/modules/aviation/views/ChartAirport.vue'),
                meta: { icon: 'map', titleKey: 'routes.aviationChartAirport', public: true, hidden: true }
            },
            {
                path: 'charts/:ident/overlay',
                name: 'aviation-chart-overlay',
                component: () => import('@/modules/aviation/views/ChartOverlay.vue'),
                meta: { icon: 'layers', titleKey: 'routes.aviationChartOverlay', public: true, hidden: true }
            }
        ]
    }
];


export default routes;


