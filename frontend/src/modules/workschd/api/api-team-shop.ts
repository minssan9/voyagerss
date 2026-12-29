import { AxiosResponse } from 'axios';
import service from '@/api/common/axios-voyagerss';

export interface ShopTeamRef {
  id: number;
  name: string;
}

export interface Shop {
  id?: number;
  name: string;
  teamId?: number | null;
  teamIds?: number[];
  teams?: ShopTeamRef[];
  district?: string | null;
  region?: string | null;
  status?: string;
  active?: boolean;
  isActive?: boolean;
  address?: string | null;
  phone?: string | null;
  capacity?: number | null;
}

const apiTeamShop = {
  // Standalone N:N shop endpoints
  fetchShops: (params?: { district?: string; status?: string }): Promise<AxiosResponse<Shop[]>> => {
    return service.get('/workschd/shop', { params });
  },

  createGlobalShop: (shop: Shop): Promise<AxiosResponse<Shop>> => {
    return service.post('/workschd/shop', shop);
  },

  updateGlobalShop: (shopId: number, shop: Shop): Promise<AxiosResponse<Shop>> => {
    return service.put(`/workschd/shop/${shopId}`, shop);
  },

  deleteGlobalShop: (shopId: number, options?: { soft?: boolean }): Promise<AxiosResponse<void>> => {
    return service.delete(`/workschd/shop/${shopId}`, options?.soft ? { params: { soft: 'true' } } : undefined);
  },

  // Team-scoped shop endpoints (backed by team_shop N:N table)
  getShopsByTeamId: (teamId: number): Promise<AxiosResponse<Shop[]>> => {
    return service.get(`/workschd/team/${teamId}/shop`);
  },

  getActiveShopsByTeamId: (teamId: number): Promise<AxiosResponse<Shop[]>> => {
    return service.get(`/workschd/team/${teamId}/shop/active`);
  },

  createShop: (teamId: number, shop: Shop): Promise<AxiosResponse<Shop>> => {
    return service.post(`/workschd/team/${teamId}/shop`, shop);
  },

  updateShop: (teamId: number, shopId: number, shop: Shop): Promise<AxiosResponse<Shop>> => {
    return service.put(`/workschd/team/${teamId}/shop/${shopId}`, shop);
  },

  linkShopToTeam: (teamId: number, shopId: number): Promise<AxiosResponse<Shop>> => {
    return service.post(`/workschd/team/${teamId}/shop/${shopId}/link`);
  },

  unlinkShopFromTeam: (teamId: number, shopId: number): Promise<AxiosResponse<void>> => {
    return service.delete(`/workschd/team/${teamId}/shop/${shopId}/link`);
  },

  deleteShop: (teamId: number, shopId: number, options?: { soft?: boolean }): Promise<AxiosResponse<void>> => {
    return service.delete(`/workschd/team/${teamId}/shop/${shopId}`, options?.soft ? { params: { soft: 'true' } } : undefined);
  },
};

export default apiTeamShop;
