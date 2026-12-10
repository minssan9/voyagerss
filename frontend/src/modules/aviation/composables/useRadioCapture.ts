import { onUnmounted, ref, watch, type Ref } from 'vue'
import { parseRadioPhrase } from '../utils/radio-phrase-parse'
import type { FlightPhase } from '../utils/flight-phase'

interface SpeechRecognitionLike {
  continuous: boolean
  interimResults: boolean
  lang: string
  onresult: ((ev: { results: { length: number; [i: number]: { [j: number]: { transcript: string } } } }) => void) | null
  onerror: ((ev: { error: string }) => void) | null
  start: () => void
  stop: () => void
}

function getSpeechRecognition(): (new () => SpeechRecognitionLike) | null {
  const w = window as Window & {
    SpeechRecognition?: new () => SpeechRecognitionLike
    webkitSpeechRecognition?: new () => SpeechRecognitionLike
  }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export function useRadioCapture(recordEnabled: Ref<boolean>, sttEnabled: Ref<boolean>) {
  const phase = ref<FlightPhase>('unknown')
  const transcript = ref('')
  const error = ref<string | null>(null)
  const isRecording = ref(false)

  let mediaRecorder: MediaRecorder | null = null
  let mediaStream: MediaStream | null = null
  let recognition: SpeechRecognitionLike | null = null

  function stopRecorder() {
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
      mediaRecorder.stop()
    }
    mediaRecorder = null
    mediaStream?.getTracks().forEach((t) => t.stop())
    mediaStream = null
    isRecording.value = false
  }

  async function startRecorder() {
    stopRecorder()
    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true })
      mediaRecorder = new MediaRecorder(mediaStream)
      mediaRecorder.ondataavailable = () => {}
      mediaRecorder.start(1000)
      isRecording.value = true
      error.value = null
    } catch (e: unknown) {
      error.value = e instanceof Error ? e.message : 'Microphone access denied'
    }
  }

  function stopStt() {
    recognition?.stop()
    recognition = null
  }

  function startStt() {
    stopStt()
    const SR = getSpeechRecognition()
    if (!SR) {
      error.value = 'Speech recognition not supported'
      return
    }
    recognition = new SR()
    recognition.continuous = true
    recognition.interimResults = true
    recognition.lang = 'en-US'
    recognition.onresult = (ev) => {
      const last = ev.results[ev.results.length - 1]
      const chunk = last?.[0]?.transcript ?? ''
      if (!chunk) return
      transcript.value = `${transcript.value} ${chunk}`.trim().slice(-500)
      const parsed = parseRadioPhrase(transcript.value)
      if (parsed !== 'unknown') phase.value = parsed
    }
    recognition.onerror = (ev) => {
      if (ev.error !== 'no-speech') error.value = ev.error
    }
    recognition.start()
    error.value = null
  }

  watch(recordEnabled, (on) => {
    if (on) void startRecorder()
    else stopRecorder()
  })

  watch(sttEnabled, (on) => {
    if (on) startStt()
    else {
      stopStt()
      transcript.value = ''
    }
  })

  onUnmounted(() => {
    stopRecorder()
    stopStt()
  })

  return { phase, transcript, error, isRecording }
}