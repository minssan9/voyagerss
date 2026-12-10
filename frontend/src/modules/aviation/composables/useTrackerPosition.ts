import { onUnmounted, ref, shallowRef, watch, type Ref } from 'vue'
import {
  fetchLatestTrack,
  fetchTrackTrail,
  postFlightTrack,
  type FlightTrackPoint,
  type FlightTrackSource,
} from '../api/flight-track'

const POLL_MS = 2500

export function useTrackerPosition(enabled: Ref<boolean>, callsign: Ref<string>) {
  const latest = shallowRef<FlightTrackPoint | null>(null)
  const trail = shallowRef<FlightTrackPoint[]>([])
  const error = ref<string | null>(null)

  let timer: ReturnType<typeof setInterval> | null = null

  async function poll() {
    const cs = callsign.value.trim()
    try {
      const [lat, tr] = await Promise.all([fetchLatestTrack(cs || undefined), fetchTrackTrail(cs || undefined)])
      latest.value = lat
      trail.value = tr
      error.value = null
    } catch (e: unknown) {
      error.value = e instanceof Error ? e.message : 'Tracker poll failed'
    }
  }

  function stop() {
    if (timer) {
      clearInterval(timer)
      timer = null
    }
  }

  function start() {
    stop()
    void poll()
    timer = setInterval(() => void poll(), POLL_MS)
  }

  watch(
    [enabled, callsign],
    ([on]) => {
      if (on) start()
      else {
        stop()
        latest.value = null
        trail.value = []
      }
    },
    { immediate: true },
  )

  onUnmounted(stop)

  async function ingest(input: {
    source: FlightTrackSource
    lat: number
    lon: number
    heading?: number
    callsign?: string
  }) {
    const point = await postFlightTrack({
      ...input,
      callsign: input.callsign ?? (callsign.value.trim() || undefined),
    })
    latest.value = point
    return point
  }

  return { latest, trail, error, ingest, refresh: poll }
}