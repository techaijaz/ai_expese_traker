import { toast } from 'sonner';

export const NETWORK_ERROR_MESSAGE =
  'No internet connection. Please check your network and try again.';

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
  const now = Date.now();
  if (now - lastNetworkToastAt < 3000) return;
  lastNetworkToastAt = now;
  toast.error(NETWORK_ERROR_MESSAGE);
};
