import { aiprConfigService } from '../../config/aipr-config-service';

export const aiprJwtSecret = () => `${aiprConfigService.get('JWT_SECRET', 'dev-secret')}:aipr`;