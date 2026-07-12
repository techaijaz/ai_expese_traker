import { toast } from 'sonner';

export const NETWORK_ERROR_MESSAGE =
  'No internet connection. Please check your network and try again.';

export const NETWORK_ERROR_EVENT = 'app:network-error';
export const NETWORK_RESTORED_EVENT = 'app:network-restored';

export const isNetworkError = (err) =>
  Boolean(
    err?.isNetworkError ||
      (!err?.response &&
        (err?.code === 'ERR_NETWORK' || err?.message === 'Network Error'))
  );

export const tagNetworkError = (error) => {
  error.isNetworkError = true;
  error.userMessage = NETWORK_ERROR_MESSAGE;
  return error;
};

let lastNetworkToastAt = 0;

export const notifyNetworkErrorOnce = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(NETWORK_ERROR_EVENT));
  }

  const now = Date.now();
  if (now - lastNetworkToastAt < 3000) return;
  lastNetworkToastAt = now;
  toast.error(NETWORK_ERROR_MESSAGE);
};

export const notifyNetworkRestored = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(NETWORK_RESTORED_EVENT));
  }
};
