import { RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
    {
        path: '/vision',
        name: 'Vision',
        component: () => import('@/layout/RouteView.vue'),
        meta: { icon: 'visibility', project: 'vision', requiresModule: 'vision' },
        redirect: { name: 'vision-home' },
        children: [
            {
                path: '',
                name: 'vision-home',
                component: () => import('@/modules/vision/views/VisionHome.vue'),
                meta: { icon: 'dashboard', titleKey: 'routes.visionHome' }
            },
            {
                path: 'settings',
                name: 'vision-settings',
                component: () => import('@/modules/vision/views/VisionSettings.vue'),
                meta: { icon: 'tune', titleKey: 'routes.visionSettings', requiresAuth: true, loginPath: '/login' }
            },
            {
                path: 'cam',
                name: 'vision-cam',
                component: () => import('@/modules/vision/views/VisionCamTest.vue'),
                meta: { icon: 'videocam', titleKey: 'routes.visionCam' }
            },
            {
                path: 'live',
                name: 'vision-live',
                component: () => import('@/modules/vision/views/VisionLiveTest.vue'),
                meta: { icon: 'sensors', titleKey: 'routes.visionLive' }
            },
            {
                path: 'judge',
                name: 'vision-judge',
                component: () => import('@/modules/vision/views/VisionJudgeTest.vue'),
                meta: { icon: 'psychology', titleKey: 'routes.visionJudge' }
            },
            {
                path: 'scan',
                name: 'vision-scan',
                component: () => import('@/modules/vision/views/VisionScan.vue'),
                meta: { icon: 'view_in_ar', titleKey: 'routes.visionScan' }
            },
            {
                path: 'airspace',
                name: 'vision-airspace',
                component: () => import('@/modules/vision/views/AirspaceMonitor.vue'),
                meta: { icon: 'radar', titleKey: 'routes.visionAirspace' }
            },
            {
                path: 'airspace/history',
                name: 'vision-airspace-history',
                component: () => import('@/modules/vision/views/AirspaceHistory.vue'),
                meta: { icon: 'history', titleKey: 'routes.visionAirspaceHistory' }
            }
        ]
    }
];

export default routes;
