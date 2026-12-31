export type FlightPhase = 'taxi' | 'departure' | 'enroute' | 'approach' | 'unknown'

export type ChartGroupCode = 'APD' | 'DP' | 'IAP' | 'ODP' | 'STR' | 'MIN' | 'HOT' | 'LAH' | 'DAU'

export function preferredChartCodeForPhase(phase: FlightPhase): ChartGroupCode | null {
  switch (phase) {
    case 'taxi':
      return 'APD'
    case 'departure':
      return 'DP'
    case 'approach':
      return 'IAP'
    case 'enroute':
      return null
    default:
      return null
  }
}