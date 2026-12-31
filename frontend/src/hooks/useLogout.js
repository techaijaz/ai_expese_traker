import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { logout } from '@/features/auth/state/authSlice';
import { persistor } from '@/redux/store';
import api from '@/utils/httpMethods';

export default function useLogout() {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  // clears this device; the same whether or not the server heard about it
  const leave = async (message) => {
    persistor.pause();
    await persistor.purge();
    localStorage.clear();
    dispatch(logout());
    toast.success(message);
    navigate('/');
  };

  return async () => {
    try {
      const response = await api.put('/users/logout', {});
      if (!response?.success) {
        toast.error(response?.message || 'Failed to log out');
        return;
      }
      await leave(response.message || 'Logged out successfully');
    } catch (error) {
      // no answer at all (offline): the person still gets out of the app on this device
      if (!error?.response) return leave('Logged out on this device. You were offline, so the server was not told.');
      toast.error(error.response?.data?.message || 'An error occurred');
    }
  };
}
