import { useEffect, useRef, useCallback, useState } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuthContext } from '../context/AuthContext';
import SmsService from '../services/SmsService';
import { startListener, stopListener, hasSmsPermissions } from '../services/SmsReaderService';
import { isLikelyBankSms } from '../utils/bankSmsFilter';
import { isSmsProcessed, markSmsProcessed } from '../utils/smsDedup';

export const SMS_AUTO_IMPORT_KEY = 'sms_auto_import_enabled';

const settingsListeners = new Set();

export function notifySmsSettingsChanged() {
  settingsListeners.forEach((fn) => fn());
}

function subscribeSmsSettings(listener) {
  settingsListeners.add(listener);
  return () => settingsListeners.delete(listener);
}

async function isAutoImportEnabled() {
  try {
    const value = await AsyncStorage.getItem(SMS_AUTO_IMPORT_KEY);
    return value === 'true';
  } catch {
    return false;
  }
}

export async function setAutoImportEnabled(enabled) {
  await AsyncStorage.setItem(SMS_AUTO_IMPORT_KEY, enabled ? 'true' : 'false');
}

export async function getAutoImportEnabled() {
  return isAutoImportEnabled();
}

function SmsImportRunner() {
  const { isAuthenticated } = useAuthContext();
  const processingRef = useRef(false);
  const [settingsTick, setSettingsTick] = useState(0);

  useEffect(() => subscribeSmsSettings(() => setSettingsTick((t) => t + 1)), []);

  const handleSms = useCallback(async ({ sender, body, timestamp }) => {
    if (processingRef.current || !body) return;
    if (!isLikelyBankSms(sender, body)) return;

    const already = await isSmsProcessed(sender, body, timestamp);
    if (already) return;

    processingRef.current = true;
    try {
      const res = await SmsService.submitWebhook({ sender, smsContent: body });
      if (res?.success || res?.statusCode === 201 || res?.statusCode === 200) {
        await markSmsProcessed(sender, body, timestamp);
      }
    } catch {
      // skip failed webhook; will not mark processed so retry on next receive is avoided by dedup only on success
    } finally {
      processingRef.current = false;
    }
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'android' || !isAuthenticated) {
      stopListener();
      return undefined;
    }

    let cancelled = false;

    (async () => {
      const enabled = await isAutoImportEnabled();
      const permitted = await hasSmsPermissions();
      if (cancelled || !enabled || !permitted) return;

      startListener((msg) => {
        handleSms(msg);
      });
    })();

    return () => {
      cancelled = true;
      stopListener();
    };
  }, [isAuthenticated, handleSms, settingsTick]);

  return null;
}

export default SmsImportRunner;
