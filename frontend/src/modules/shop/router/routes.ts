import { RouteRecordRaw } from 'vue-router'

const admin = { requiresAuth: true, roles: ['ADMIN'], loginPath: '/login', hidden: true }

const routes: RouteRecordRaw[] = [
    { path: '/shop', name: 'shop-list', component: () => import('@/modules/shop/views/ShopList.vue'), meta: { icon: 'store', titleKey: 'shop.meta.title', descriptionKey: 'shop.meta.description', public: true, layout: 'blank', hidden: true } },
    { path: '/shop/:slug', name: 'shop-product', component: () => import('@/modules/shop/views/ShopProduct.vue'), meta: { icon: 'inventory_2', titleKey: 'shop.meta.title', public: true, layout: 'blank', hidden: true } },
    { path: '/shop-admin', name: 'shop-admin', component: () => import('@/modules/shop/views/ShopAdminList.vue'), meta: { icon: 'storefront', titleKey: 'shop.admin.title', ...admin } },
    { path: '/shop-admin/new', name: 'shop-admin-new', component: () => import('@/modules/shop/views/ShopAdminEdit.vue'), meta: { icon: 'add', titleKey: 'shop.admin.new', ...admin } },
    { path: '/shop-admin/:id(\\d+)', name: 'shop-admin-edit', component: () => import('@/modules/shop/views/ShopAdminEdit.vue'), meta: { icon: 'edit', titleKey: 'shop.admin.edit', ...admin } },
]

export default routes
