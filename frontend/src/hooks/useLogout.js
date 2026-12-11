import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { logout } from '@/features/auth/state/authSlice';
import { persistor } from '@/redux/store';
import api from '@/utils/httpMethods';

export default function useLogout() {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  return async () => {
    try {
      const response = await api.put('/users/logout', {});
      if (!response?.success) {
        toast.error(response?.message || 'Failed to log out');
        return;
      }
      persistor.pause();
      await persistor.purge();
      localStorage.clear();
      dispatch(logout());
      toast.success(response.message || 'Logged out successfully');
      navigate('/');
    } catch (error) {
      toast.error(error?.response?.data?.message || 'An error occurred');
    }
  };
}
