import '../../../../load-env';
import { configService } from '../../../../config/config-service';
import { runDartOfficerAlert } from '../dart-officer-alert.service';

async function main(): Promise<void> {
  await configService.initialize();
  const result = await runDartOfficerAlert({ skipLock: process.env.DART_OFFICER_SKIP_LOCK === 'true' });
  console.log(JSON.stringify(result, null, 2));
  if (result.status === 'error') process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
