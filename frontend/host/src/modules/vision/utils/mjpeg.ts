function indexOfMarker(bytes: Uint8Array, second: number, from: number): number {
  for (let i = from; i < bytes.length - 1; i++) {
    if (bytes[i] === 0xff && bytes[i + 1] === second) return i
  }
  return -1
}

/** 버퍼에서 가장 최근의 완성된 JPEG 와 아직 처리하지 않은 나머지를 꺼낸다 */
export function takeLatestJpeg(buffer: Uint8Array): { frame: Uint8Array | null; rest: Uint8Array } {
  let frame: Uint8Array | null = null
  let rest = buffer
  for (;;) {
    const start = indexOfMarker(rest, 0xd8, 0)
    const end = start < 0 ? -1 : indexOfMarker(rest, 0xd9, start + 2)
    if (end < 0) return { frame, rest }
    frame = rest.slice(start, end + 2)
    rest = rest.slice(end + 2)
  }
}
