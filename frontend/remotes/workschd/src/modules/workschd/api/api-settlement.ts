import { AxiosResponse } from 'axios'
import service from '@/api/common/axios-voyagerss'

export type OvertimeRoundingMode = 'FLOOR_30' | 'CEIL_30'

export interface SettlementRow {
  taskEmployeeId: number
  accountId: number
  name: string
  isLeader: boolean
  teamId: number
  teamName: string
  taskId: number
  taskTitle: string
  shopName: string
  startDateTime: string
  endDateTime: string
  joinedAt: string | null
  leftAt: string | null
  minutes: number | null
  overtimeMinutes: number | null
  billableOvertimeMinutes: number | null
  dailyRate: number | null
  overtimeHourlyRate: number | null
  overtimeRoundingMode: OvertimeRoundingMode
  baseAmount: number | null
  overtimeAmount: number | null
  hourlyRate: number | null
  amount: number | null
  canEditTime: boolean
}

export interface SettlementResponse {
  weekStart: string
  weekEnd: string
  canEditPay: boolean
  rows: SettlementRow[]
}

export interface UpdateSettlementPayPayload {
  taskEmployeeIds: number[]
  dailyRate: number
  overtimeHourlyRate: number
  overtimeRoundingMode: OvertimeRoundingMode
}

const fetchSettlement = (week: string): Promise<AxiosResponse<SettlementResponse>> => {
  return service.get('/workschd/settlement', { params: { week } })
}

const updateSettlementTime = (
  taskEmployeeId: number,
  body: { joinedAt: string; leftAt: string | null },
): Promise<AxiosResponse<unknown>> => {
  return service.put(`/workschd/settlement/${taskEmployeeId}/time`, body)
}

const updateSettlementPay = (body: UpdateSettlementPayPayload): Promise<AxiosResponse<unknown>> => {
  return service.put('/workschd/settlement/pay', body)
}

export default {
  fetchSettlement,
  updateSettlementTime,
  updateSettlementPay,
}
