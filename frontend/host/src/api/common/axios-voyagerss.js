import { useUserStore } from '@/stores/common/store_user'
import axios from 'axios'
import router from "@/router"
import Cookies from 'js-cookie'
import { Notify } from 'quasar'

import { i18n } from '@/locales/i18n'

function apiErrorMessage(err, fallbackKey) {
  return err.response?.data?.message || i18n.global.t(fallbackKey)
}

// create an axios instance
const service = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 10000,
  headers: {
    'Access-Control-Allow-Credentials': true,
    'Access-Control-Allow-Origin': '*',
    'Content-Type': 'application/json;charset=utf-8'
  },
})

// request interceptor
service.interceptors.request.use(
  config => {
    const userStore = useUserStore()
    let token = userStore.accessToken ?? Cookies.get('accessToken')
    let refreshToken = userStore.refreshToken ?? Cookies.get('refreshToken')

    if (config.url === '/reissue') {
      return config;
    }

    if (token) {
      const raw = String(token).replace(/^Bearer\s+/i, '')
      config.headers.Authorization = `Bearer ${raw}`
      config.headers.refreshToken = `${refreshToken}`
      config.headers.$accountId = userStore.accountId
    }
    return config
  },
  error => {
    return Promise.reject(error)
  }
)

// response interceptor
service.interceptors.response.use(
  response => {
    const userStore = useUserStore()
    if (response.headers.authorization) {
      const raw = String(response.headers.authorization).replace(/^Bearer\s+/i, '')
      window.sessionStorage.setItem('$accessToken', raw)
      Cookies.set('accessToken', raw)
      userStore.setAccessToken(raw)
    }

    if (response.status < 200 || response.status >= 300) {
      return Promise.reject(new Error(response.statusText || 'Error'))
    } else {
      return response
    }
  },
  error => {
    if (!axios.isCancel(error)) errLogic(error).catch(() => {})
    return Promise.reject(error)
  }
)

const BadRequest = 400
const Unauthorized = 401
const Forbidden = 403
const NotFound = 404
const MethodNotAllowed = 405
const ServerError = 500

export const requestFile = (method, url, data) => {
  return service({
    method,
    url: url,
    data,
    processData: false,
    contentType: 'Content-Type: Multipart-file'
  })
    .then(result => result)
    .catch(err => errLogic(err))
    .catch(err => {
      Notify.create({
        type: 'negative',
        message: err.message,
        position: 'top-right',
        timeout: 1500
      })
    })
}

function errLogic(err) {
  const userStore = useUserStore()

  if (err.response && err.response.status === Unauthorized) {
    userStore.logout()
      .catch(() => apiError.onUnauthorized(err))
      .finally(() => {
        // window.location.href = '/'
      })
  }
  else if (err.response && (err.response.status === Forbidden || err.response.status === MethodNotAllowed)) return apiError.onForbidden(err)
  else if (err.response && err.response.status === BadRequest) return apiError.onBadRequest(err)
  else if (err.response && err.response.status === NotFound) return apiError.onNotFound(err)
  else if (err.response && err.response.status === ServerError) return apiError.onServerError(err)

  Notify.create({
    type: 'negative',
    message: err.response?.data?.message || err.message,
    position: 'top-right',
    timeout: 1500
  })
  return Promise.reject(err)
}

const apiError = {
  onUnauthorized(err) {
    const userStore = useUserStore()
    userStore.logout()
    err.message = apiErrorMessage(err, 'common.errors.unauthenticated')
    return Promise.reject(err)
  },
  onMethodNotAllowed(err) {
    err.message = apiErrorMessage(err, 'common.errors.forbidden')
    return Promise.reject(err)
  },
  onForbidden(err) {
    err.message = apiErrorMessage(err, 'common.errors.forbidden')
    return Promise.reject(err)
  },
  onBadRequest(err) {
    err.message = apiErrorMessage(err, 'common.errors.badRequest')
    return Promise.reject(err)
  },
  onNotFound(err) {
    err.message = apiErrorMessage(err, 'common.errors.badAccess')
    return Promise.reject(err)
  },
  onServerError(err) {
    err.message = apiErrorMessage(err, 'common.errors.server')
    return Promise.reject(err)
  },
}

export default service  // Default export


