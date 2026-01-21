import { StorageService } from '@/core/services/StorageService';
import { APP_ID } from '@core/config';

const BIOMETRICS_ENABLED_KEY = `${APP_ID}_biometricsEnabled`;

export async function getBiometricsEnabled(): Promise<boolean> {
  const raw = await StorageService.general.getItem(BIOMETRICS_ENABLED_KEY);
  if (raw === null) return true;
  return raw === 'true';
}

export async function setBiometricsEnabled(enabled: boolean): Promise<void> {
  await StorageService.general.setItem(BIOMETRICS_ENABLED_KEY, enabled ? 'true' : 'false');
}

