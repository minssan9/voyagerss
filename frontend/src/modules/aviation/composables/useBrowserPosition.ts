import { onUnmounted, ref, shallowRef, watch, type Ref } from 'vue'

export interface GeoPosition {
  lat: number
  lon: number
  heading?: number
  accuracy?: number
  ts: number
}

export function useBrowserPosition(enabled: Ref<boolean>) {
  const position = shallowRef<GeoPosition | null>(null)
  const error = ref<string | null>(null)
  const isWatching = ref(false)

  let watchId: number | null = null

  function readHeading(event: DeviceOrientationEvent): number | undefined {
    const anyEv = event as DeviceOrientationEvent & { webkitCompassHeading?: number }
    if (typeof anyEv.webkitCompassHeading === 'number') {
      return anyEv.webkitCompassHeading
    }
    if (event.absolute && typeof event.alpha === 'number') {
      return (360 - event.alpha) % 360
    }
    return undefined
  }

  function onOrientation(ev: Event) {
    if (!position.value) return
    const heading = readHeading(ev as DeviceOrientationEvent)
    if (heading === undefined) return
    position.value = { ...position.value, heading }
  }

  function stop() {
    if (watchId !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchId)
      watchId = null
    }
    window.removeEventListener('deviceorientation', onOrientation, true)
    isWatching.value = false
  }

  function start() {
    stop()
    error.value = null
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      error.value = 'Geolocation unavailable'
      return
    }
    isWatching.value = true
    watchId = navigator.geolocation.watchPosition(
      (pos) => {
        position.value = {
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          heading: position.value?.heading,
          accuracy: pos.coords.accuracy,
          ts: pos.timestamp,
        }
      },
      (err) => {
        error.value = err.message
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 },
    )
    window.addEventListener('deviceorientation', onOrientation, true)
  }

  watch(
    enabled,
    (on) => {
      if (on) start()
      else {
        stop()
        position.value = null
      }
    },
    { immediate: true },
  )

  onUnmounted(stop)

  return { position, error, isWatching }
}