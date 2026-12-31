import { onBeforeUnmount, ref } from 'vue'
import { openCamStream } from '@/modules/vision/api/api-vision'
import { takeLatestJpeg } from '@/modules/vision/utils/mjpeg'

const MAX_BUFFER_BYTES = 8 * 1024 * 1024

/** 로그인 토큰으로 카메라 MJPEG 을 받아 <img> 에 넣을 프레임 URL 을 갱신한다 */
export function useCamStream(open = openCamStream) {
  const src = ref('')
  let controller: AbortController | null = null

  function show(frame: Uint8Array | null) {
    if (src.value) URL.revokeObjectURL(src.value)
    src.value = frame ? URL.createObjectURL(new Blob([frame], { type: 'image/jpeg' })) : ''
  }

  function stop() {
    controller?.abort()
    controller = null
    show(null)
  }

  async function start() {
    stop()
    const ctrl = new AbortController()
    controller = ctrl
    const reader = (await open(ctrl.signal))?.getReader()
    if (!reader) return
    let buffer = new Uint8Array(0)
    try {
      for (;;) {
        const { done, value } = await reader.read()
        if (done || ctrl.signal.aborted) return
        const joined = new Uint8Array(buffer.length + value.length)
        joined.set(buffer)
        joined.set(value, buffer.length)
        const { frame, rest } = takeLatestJpeg(joined)
        if (frame) show(frame)
        buffer = rest.length > MAX_BUFFER_BYTES ? new Uint8Array(0) : rest
      }
    } catch {
      // 연결이 끊기면 마지막 프레임을 남긴다. 다시 열기는 화면의 새로고침 버튼으로 한다.
    } finally {
      reader.cancel().catch(() => undefined)
    }
  }

  onBeforeUnmount(stop)

  return { src, start, stop }
}
