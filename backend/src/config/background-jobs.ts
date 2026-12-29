/** When false, skip cron workers, BullMQ AIPR workers, Telegram poller, and RBAC sync on startup. */
export function isBackgroundJobsEnabled(): boolean {
  return process.env.BACKGROUND_JOBS_ENABLED !== 'false';
}

/** When false, POST ensure-catalog does not insert placeholder system_config rows. */
export function isConfigCatalogEnsureEnabled(): boolean {
  return process.env.CONFIG_CATALOG_ENSURE_ENABLED !== 'false';
}