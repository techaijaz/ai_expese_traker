import { Platform, PermissionsAndroid } from 'react-native';

if (Platform.OS === 'android') {
  try {
    require('react-native-android-sms-listener');
  } catch {
    // native module unavailable until dev build
  }
}

let smsListener = null;
let subscription = null;

function getSmsListenerModule() {
  if (Platform.OS !== 'android') return null;
  try {
    return require('react-native-android-sms-listener').default;
  } catch {
    return null;
  }
}

export async function requestSmsPermissions() {
  if (Platform.OS !== 'android') return false;

  const permissions = [
    PermissionsAndroid.PERMISSIONS.READ_SMS,
    PermissionsAndroid.PERMISSIONS.RECEIVE_SMS,
  ];

  const results = await PermissionsAndroid.requestMultiple(permissions);
  return permissions.every((p) => results[p] === PermissionsAndroid.RESULTS.GRANTED);
}

export async function hasSmsPermissions() {
  if (Platform.OS !== 'android') return false;

  const read = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_SMS);
  const receive = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.RECEIVE_SMS);
  return read && receive;
}

export function startListener(onSms) {
  if (Platform.OS !== 'android') return () => {};

  stopListener();
  smsListener = getSmsListenerModule();
  if (!smsListener) return () => {};

  subscription = smsListener.addListener((message) => {
    if (!message) return;
    onSms({
      sender: message.originatingAddress || message.address || 'Unknown',
      body: message.body || '',
      timestamp: message.timestamp || Date.now(),
    });
  });

  return stopListener;
}

export function stopListener() {
  if (subscription?.remove) {
    subscription.remove();
  }
  subscription = null;
  smsListener = null;
}
