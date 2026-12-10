import { PermissionDef } from './types';

const knowledgeApis: PermissionDef[] = [
  {
    code: 'aviation:api:knowledge:read',
    name: '항공 지식 조회',
    type: 'API',
    module: 'aviation',
    resource: 'GET:/aviation/knowledge*',
    defaultRoles: ['ADMIN', 'VIEWER', 'SUPER_ADMIN'],
  },
  {
    code: 'aviation:api:knowledge:write',
    name: '항공 지식 수정',
    type: 'API',
    module: 'aviation',
    resource: 'POST|PUT:/aviation/knowledge*',
    defaultRoles: ['ADMIN', 'SUPER_ADMIN'],
  },
  {
    code: 'aviation:api:abbrev:read',
    name: '항공 약자 조회',
    type: 'API',
    module: 'aviation',
    resource: 'GET:/aviation/abbreviations*',
    defaultRoles: ['ADMIN', 'VIEWER', 'SUPER_ADMIN'],
  },
  {
    code: 'aviation:api:abbrev:write',
    name: '항공 약자 관리',
    type: 'API',
    module: 'aviation',
    resource: 'POST:/aviation/abbreviations/broadcast',
    defaultRoles: ['ADMIN', 'SUPER_ADMIN'],
  },
  {
    code: 'aviation:api:weather:read',
    name: '날씨 데이터 조회',
    type: 'API',
    module: 'aviation',
    resource: 'GET:/aviation/weather*',
    defaultRoles: ['ADMIN', 'VIEWER', 'SUPER_ADMIN'],
  },
  {
    code: 'aviation:api:weather:write',
    name: '날씨 데이터 수집·관리',
    type: 'API',
    module: 'aviation',
    resource: 'POST:/aviation/weather*',
    defaultRoles: ['ADMIN', 'SUPER_ADMIN'],
  },
];

const aviationPages: PermissionDef[] = [
  {
    code: 'aviation:page:home',
    name: '항공 대시보드',
    type: 'PAGE',
    module: 'aviation',
    resource: '/aviation',
    defaultRoles: ['ADMIN', 'VIEWER', 'TEAM_LEADER', 'SUPER_ADMIN'],
  },
  {
    code: 'aviation:page:charts',
    name: 'FAA 차트',
    type: 'PAGE',
    module: 'aviation',
    resource: '/aviation/charts',
    defaultRoles: ['ADMIN', 'VIEWER', 'TEAM_LEADER', 'SUPER_ADMIN'],
  },
  {
    code: 'aviation:page:topics',
    name: '항공 토픽',
    type: 'PAGE',
    module: 'aviation',
    resource: '/aviation/topics',
    defaultRoles: ['ADMIN', 'VIEWER', 'TEAM_LEADER', 'SUPER_ADMIN'],
  },
  {
    code: 'aviation:page:weather',
    name: '항공 기상',
    type: 'PAGE',
    module: 'aviation',
    resource: '/aviation/weather',
    defaultRoles: ['ADMIN', 'VIEWER', 'TEAM_LEADER', 'SUPER_ADMIN'],
  },
  {
    code: 'aviation:page:backups',
    name: '항공 백업',
    type: 'PAGE',
    module: 'aviation',
    resource: '/aviation/backups',
    defaultRoles: ['ADMIN', 'SUPER_ADMIN'],
  },
];

export const aviationPermissions: PermissionDef[] = [
  ...aviationPages,
  ...knowledgeApis,
];
