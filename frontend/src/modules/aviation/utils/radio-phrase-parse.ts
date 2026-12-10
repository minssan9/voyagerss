import type { FlightPhase } from './flight-phase'

const RULES: { phase: FlightPhase; patterns: RegExp[] }[] = [
  {
    phase: 'taxi',
    patterns: [
      /\btaxi\b/i,
      /\bhold\s+short\b/i,
      /\bpush(?:back)?\b/i,
      /\bground\b/i,
      /\bline\s+up\b/i,
    ],
  },
  {
    phase: 'departure',
    patterns: [
      /\bcleared\s+(?:for\s+)?takeoff\b/i,
      /\bdeparture\b/i,
      /\brotate\b/i,
      /\bclimb\b/i,
      /\bfly\s+heading\b/i,
    ],
  },
  {
    phase: 'approach',
    patterns: [
      /\bcleared\s+(?:for\s+the\s+)?(?:ils|rnav|vor|visual)?\s*approach\b/i,
      /\bapproach\b/i,
      /\bfinal\b/i,
      /\bestablished\b/i,
      /\bland(?:ing)?\b/i,
    ],
  },
  {
    phase: 'enroute',
    patterns: [
      /\ben\s*route\b/i,
      /\bcenter\b/i,
      /\bcruise\b/i,
      /\bmaintain\b/i,
      /\bflight\s+level\b/i,
      /\bcontact\b/i,
    ],
  },
]

export function parseRadioPhrase(text: string): FlightPhase {
  const trimmed = text.trim()
  if (!trimmed) return 'unknown'
  for (const { phase, patterns } of RULES) {
    if (patterns.some((re) => re.test(trimmed))) {
      return phase
    }
  }
  return 'unknown'
}