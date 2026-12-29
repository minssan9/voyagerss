import { ScheduleConfig } from '@/types/workschd/schedule';
import { AxiosResponse } from 'axios';
import service from '@/api/common/axios-voyagerss';
import { PageDTO, PageResponseDTO, DEFAULT_PAGE_DTO, parseSortParam } from '@/api/common/api-common';

// Team related interfaces
export interface TeamDTO {
  // Core properties
  id?: number;
  name?: string;
  region?: string;
  scheduleType?: string;
  invitationHash?: string;

  // Optional properties
  location?: string;
  memberCount?: number;
  joinRequests?: JoinRequest[];
  createdAt?: string;
  managerName?: string;
  preferredPlaces?: string[];

  // Team member properties (when used as a team member)
  accountId?: number;
  username?: string;
  role?: string;
  joinedAt?: string;
  profileImageUrl?: string;
  email?: string;
  joinDate?: string;
  status?: string;
  userId?: number;
  userName?: string;
  requestDate?: string;
  page?: number;
  size?: number;
  sort?: string;
}

// For backward compatibility and type safety in specific contexts
export type JoinRequest = Pick<TeamDTO, 'id' | 'userId' | 'userName' | 'email' | 'requestDate' | 'status'>;
export type TeamMember = Pick<TeamDTO, 'id' | 'accountId' | 'username' | 'name' | 'email' | 'role' | 'joinedAt' | 'joinDate' | 'status' | 'profileImageUrl'>;
export type TeamForm = Pick<TeamDTO, 'name' | 'region' | 'scheduleType' | 'preferredPlaces'>;

export interface TeamMemberParams {
  page?: number;
  size?: number;
  sort?: string;
  name?: string;
  email?: string;
  status?: string;
}


// Re-export common DTOs
export { DEFAULT_PAGE_DTO };
export type { PageDTO, PageResponseDTO };

const apiTeam = {
  // TeamRegistrationDialog APIs
  registerTeam: (teamData: Partial<TeamDTO>): Promise<AxiosResponse<TeamDTO>> => {
    return service.post('/workschd/team', teamData);
  },

  updateTeam: (teamId: number, teamData: Partial<TeamDTO>): Promise<AxiosResponse<TeamDTO>> => {
    return service.put(`/workschd/team/${teamId}`, teamData);
  },

  deleteTeam: (teamId: number): Promise<AxiosResponse<any>> => {
    return service.delete(`/workschd/team/${teamId}`);
  },

  generateInviteLink: (teamData: { teamName?: string; region?: string; teamId?: number }): Promise<AxiosResponse> => {
    return service.post('/workschd/team/generate-invite', teamData);
  },

  getJoinRequests: (teamId: number): Promise<AxiosResponse> => {
    return service.get(`/workschd/team/${teamId}/join-requests`);
  },

  getTeamMembers: (teamId: number, params: TeamMemberParams = {
    page: DEFAULT_PAGE_DTO.page,
    size: DEFAULT_PAGE_DTO.size,
    sort: DEFAULT_PAGE_DTO.sort
  }): Promise<AxiosResponse<PageResponseDTO<TeamDTO>>> => {
    return service.get(`/workschd/team/${teamId}/members`, { params });
  },

  setManager: (teamId: number, accountId: number, enabled: boolean): Promise<AxiosResponse> => {
    return service.put(`/workschd/team/${teamId}/members/${accountId}/manager`, { enabled });
  },

  // TeamManage APIs
  getTeams: (params: TeamDTO = { page: DEFAULT_PAGE_DTO.page, size: DEFAULT_PAGE_DTO.size }): Promise<AxiosResponse<PageResponseDTO<TeamDTO>>> => {
    // Create query parameters in the format expected by Spring
    const queryParams = {
      page: params.page,
      size: params.size
    };

    // Add sort parameter if provided
    if (params.sort) {
      queryParams['sort'] = parseSortParam(params.sort);
    }

    // Add any other filter parameters
    if (params.name) queryParams['name'] = params.name;
    if (params.region) queryParams['region'] = params.region;
    if (params.scheduleType) queryParams['scheduleType'] = params.scheduleType;

    return service.get('/workschd/team', { params: queryParams });
  },

  // TeamJoin APIs — accountId is derived from JWT on the backend, not needed as param
  joinTeamByInvitation: (invitationHash: string): Promise<AxiosResponse<TeamDTO>> => {
    return service.get(`/workschd/team/join/${invitationHash}`);
  },

  // Use api-team-schedule.ts saveTeamScheduleConfig(teamId, config) instead
  // Kept here for backward compatibility but delegates correctly with teamId
  saveScheduleConfig: (teamId: number, config: ScheduleConfig): Promise<AxiosResponse> => {
    return service.post(`/workschd/team/${teamId}/schedule-config`, config);
  },

  approveJoinRequest: (teamId: number, requestId: number): Promise<AxiosResponse<any>> => {
    return service.post(`/workschd/team/${teamId}/approve/${requestId}`);
  },

  rejectJoinRequest: (teamId: number, requestId: number): Promise<AxiosResponse<any>> => {
    return service.post(`/workschd/team/${teamId}/reject/${requestId}`);
  },
};

export default apiTeam;

