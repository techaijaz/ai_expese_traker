import {
  useNavigate,
  useSearchParams,
  useParams,
  useLocation,
} from 'react-router-dom';
import { AlertCircle, Check, Mail } from 'lucide-react';
import { useDispatch } from 'react-redux';
import api from '@/utils/httpMethods';
import { toast } from 'sonner';
import { useEffect, useState } from 'react';
import { updateVerified } from '@/features/auth/state/authSlice';
import AuthShell, { AuButton, AuLink, Notice } from './AuthShell';

function EmailVerification() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const location = useLocation();

  // Support both patterns:
  // 1. /confirmation/:token?code=XXXXXX  (email link pattern)
  // 2. /verify-email?token=xxx           (old pattern - kept for compatibility)
  const { token: pathToken } = useParams();
  const [searchParams] = useSearchParams();
  const queryCode = searchParams.get('code');
  const queryToken = searchParams.get('token');

  const token = pathToken || queryToken;
  const code = queryCode;

  const [status, setStatus] = useState('verifying'); // verifying, success, error, pending
  const [message, setMessage] = useState(
    'This only takes a moment.',
  );
  const [resending, setResending] = useState(false);
  const [lastResend, setLastResend] = useState(0);

  const handleResend = async () => {
    const now = Date.now();
    if (now - lastResend < 45000) {
      toast.error('Please wait 45 seconds before requesting another email.', {
        className: 'bg-red-500 text-white',
      });
      return;
    }

    setResending(true);
    try {
      const response = await api.post('/users/resend-verification', {
        email: location.state?.email,
      });
      if (response.success || response.data?.success) {
        toast.success('A new verification link has been sent to your inbox.');
        setLastResend(now);
      }
    } catch (err) {
      toast.error(
        err.response?.data?.message || 'Failed to resend verification.',
      );
    } finally {
      setResending(false);
    }
  };

  useEffect(() => {
    document.title = 'Email Verification | Capistat';

    const verifyToken = async () => {
      if (!token) {
        if (location.state?.email) {
          setStatus('pending');
          setMessage(`We've sent a verification link to ${location.state.email}.`);
        } else {
          setStatus('error');
          setMessage('This verification link is invalid.');
        }
        return;
      }

      try {
        let response;

        if (code) {
          // New pattern: /users/confirmation/:token?code=XXXXXX
          response = await api.put(`/users/confirmation/${token}?code=${code}`);
        } else {
          // Old query-string pattern fallback
          response = await api.put(`/users/confirmation/${token}`);
        }

        if (response.success) {
          setStatus('success');
          setMessage('You can now sign in to your account.');
          toast.success('Email verified! You can now sign in.');
          // Redux mein isVerified update karein taaki banner hide ho
          dispatch(updateVerified(true));
          // Auto-redirect to signin after 3 seconds
          setTimeout(() => navigate('/signin'), 3000);
        } else {
          setStatus('error');
          setMessage(
            response?.data?.message ||
              'Verification failed. The link may have expired.',
          );
        }
      } catch (error) {
        setStatus('error');
        setMessage(
          error?.response?.data?.message ||
            'This verification link is invalid or has expired.',
        );
      }
    };

    verifyToken();
    // Once per link: a link token works one time, so a changed navigate or dispatch must not verify it again
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, code]);

  const screens = {
    verifying: { title: 'Verifying your email', tone: 'wait', icon: null },
    success: { title: 'Email verified', tone: 'ok', icon: <Check size={28} /> },
    error: { title: 'Verification link expired', tone: 'err', icon: <AlertCircle size={28} /> },
    pending: { title: 'Check your email', tone: 'mail', icon: <Mail size={28} /> },
  };
  const { title, tone, icon } = screens[status];

  return (
    <AuthShell center title={title} subtitle={message}>
      <Notice tone={tone}>{icon}</Notice>
      {status === 'success' && <p className="au-sub">Redirecting to sign in in 3 seconds...</p>}
      {status === 'pending' && (
        <AuButton onClick={handleResend} disabled={resending}>
          {resending ? 'Sending...' : 'Resend email'}
        </AuButton>
      )}
      {status !== 'verifying' && (
        <AuLink to="/signin">
          {status === 'success' ? 'Continue to sign in' : 'Back to sign in'}
        </AuLink>
      )}
    </AuthShell>
  );
}

export default EmailVerification;
