import { AxiosResponse } from 'axios'
import service from '@/api/common/axios-voyagerss'
import { PageResponseDTO } from '@/api/common/api-common'
import { Task, TaskEmployee } from '@/types/workschd/task'
export type { Task, TaskEmployee }

export interface TaskQueryParams {
  page?: number
  size?: number
  region?: string
  status?: string
  search?: string
  sort?: string
  startDate?: string
  endDate?: string
  accountId?: number
}

export type FetchTasksParams = TaskQueryParams

export interface AgendaTaskEmployee {
  id: number
  accountId: number
  status: string
  appliedAt?: string
  joinedAt?: string | null
  leftAt?: string | null
  account?: { username?: string; phone?: string }
}

export interface AgendaTask {
  id: number
  title: string
  startDateTime: string
  endDateTime: string
  status: string
  workerCount: number
  currentWorkerCount?: number
  canManage: boolean
  shop?: { name?: string; address?: string }
  team?: { name?: string }
  taskEmployees: AgendaTaskEmployee[]
}

function toApiDateTime(value?: string): string | undefined {
  if (!value) return undefined
  return new Date(value).toISOString()
}

function withApiDateTimes(task: Task): Task {
  return {
    ...task,
    ...(task.startDateTime ? { startDateTime: toApiDateTime(task.startDateTime)! } : {}),
    ...(task.endDateTime ? { endDateTime: toApiDateTime(task.endDateTime)! } : {}),
  }
}

const fetchTasks = (params?: FetchTasksParams): Promise<AxiosResponse<PageResponseDTO<Task>>> => {
  return service.get('/workschd/task', { params })
}

const fetchTaskById = (taskId: number): Promise<AxiosResponse<Task>> => {
  return service.get(`/workschd/task/${taskId}`)
}

const getTaskById = fetchTaskById

const fetchAgenda = (): Promise<AxiosResponse<{ tasks: AgendaTask[] }>> => {
  return service.get('/workschd/task/agenda')
}

const fetchTasksForWorker = (params?: FetchTasksParams): Promise<AxiosResponse<PageResponseDTO<TaskEmployee>>> => {
  return service.get('/workschd/task', { params })
}

const getUserTaskRequests = (accountId: number): Promise<AxiosResponse<TaskEmployee[]>> => {
  return service.get(`/workschd/account/${accountId}/task-requests`)
}

const createTask = (task: Task): Promise<AxiosResponse<Task>> => {
  return service.post('/workschd/task', withApiDateTimes(task))
}

const updateTask = (task: Task): Promise<AxiosResponse<Task>> => {
  return service.put(`/workschd/task/${task.id}`, withApiDateTimes(task))
}

const deleteTask = (taskId: number): Promise<AxiosResponse<void>> => {
  return service.delete(`/workschd/task/${taskId}`)
}

const createTaskEmployeeRequest = (requestData: Partial<TaskEmployee>): Promise<AxiosResponse<TaskEmployee>> => {
  const taskId = requestData.taskId
  return service.post(`/workschd/task/${taskId}/request`, requestData)
}

const approveJoinRequest = (requestData: Partial<TaskEmployee>): Promise<AxiosResponse<void>> => {
  const requestId = requestData.id
  return service.post(`/workschd/task/request/${requestId}/approve`)
}

const rejectJoinRequest = (requestData: Partial<TaskEmployee>): Promise<AxiosResponse<void>> => {
  const requestId = requestData.id
  return service.post(`/workschd/task/request/${requestId}/reject`)
}

const cancelJoinRequest = (requestId: number): Promise<AxiosResponse<void>> => {
  return service.delete(`/workschd/task/request/${requestId}`)
}

const getTaskEmployees = (taskId: number, params?: Record<string, unknown>): Promise<AxiosResponse<TaskEmployee[]>> => {
  return service.get(`/workschd/task/${taskId}/employees`, { params })
}

const checkIn = (taskEmployeeId: number): Promise<AxiosResponse<TaskEmployee>> => {
  return service.post(`/workschd/task-employee/${taskEmployeeId}/check-in`)
}

const checkOut = (taskEmployeeId: number): Promise<AxiosResponse<TaskEmployee>> => {
  return service.post(`/workschd/task-employee/${taskEmployeeId}/check-out`)
}

const completeTask = (taskId: number): Promise<AxiosResponse<Task>> => {
  return service.post(`/workschd/task/${taskId}/complete`)
}

const assignEmployee = (taskId: number, accountId: number): Promise<AxiosResponse<TaskEmployee>> => {
  return service.post(`/workschd/task/${taskId}/assign`, { accountId })
}

export default {
  fetchTasks,
  getTaskById,
  fetchTaskById,
  fetchAgenda,
  fetchTasksForWorker,
  getUserTaskRequests,
  createTaskEmployeeRequest,
  createTask,
  updateTask,
  deleteTask,
  approveJoinRequest,
  rejectJoinRequest,
  cancelJoinRequest,
  getTaskEmployees,
  checkIn,
  checkOut,
  completeTask,
  assignEmployee,
}

export { toApiDateTime, withApiDateTimes }
