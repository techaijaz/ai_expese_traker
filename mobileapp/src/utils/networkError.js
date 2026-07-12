export function isNetworkError(error) {
  if (!error) return false;
  if (error.code === 'ERR_NETWORK' || error.message === 'Network Error') return true;
  if (!error.response && error.request) return true;
  return false;
}

export function getNetworkErrorMessage(error) {
  if (isNetworkError(error)) {
    return 'Network error. Please check your connection and try again.';
  }
  return error?.response?.data?.message || error?.message || 'Something went wrong';
}

export function tagNetworkError(error) {
  if (isNetworkError(error)) {
    error.isNetworkError = true;
  }
  return error;
}
