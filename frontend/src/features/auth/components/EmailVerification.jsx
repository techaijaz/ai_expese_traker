import {
  useNavigate,
  useSearchParams,
  useParams,
  useLocation,
  Link,
} from 'react-router-dom';
import { useDispatch } from 'react-redux';
import api from '@/utils/httpMethods';
import { toast } from 'sonner';
import { useEffect, useState } from 'react';
import { updateVerified } from '@/features/auth/state/authSlice';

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
    'Please wait while we verify your email address.',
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
    document.title = 'Email Verification | AI Expenser';

    const verifyToken = async () => {
      if (!token) {
        if (location.state?.email) {
          setStatus('pending');
          setMessage('A verification link has been sent to your email.');
        } else {
          setStatus('error');
          setMessage('Invalid or missing verification token.');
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
          setMessage('Your email successfully verified!');
          toast.success('Email verified! You can now sign in.');
          // Redux mein isVerified update karein taaki banner hide ho
          dispatch(updateVerified(true));
          // Auto-redirect to signin after 3 seconds
          setTimeout(() => navigate('/signin'), 3000);
        } else {
          setStatus('error');
          setMessage(
            response?.data?.message ||
              'Verification failed. The link might be expired.',
          );
        }
      } catch (error) {
        setStatus('error');
        setMessage(
          error?.response?.data?.message ||
            'Verification link invalid or expired.',
        );
      }
    };

    verifyToken();
  }, [token, code]);

  return (
    <div className="min-h-screen bg-surface text-on-surface font-body selection:bg-primary-container/30 relative overflow-hidden flex flex-col">
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-12 relative">
        <div className="absolute top-1/4 -left-20 w-96 h-96 bg-primary-container/10 rounded-full blur-[120px] pointer-events-none"></div>
        <div className="absolute bottom-1/4 -right-20 w-96 h-96 bg-tertiary-container/5 rounded-full blur-[120px] pointer-events-none"></div>

        <div className="w-full max-w-md z-10 space-y-8 text-center">
          <div className="bg-surface-container rounded-2xl shadow-2xl p-10 transition-all duration-300 backdrop-blur-sm border border-surface/10 space-y-8">
            <div className="space-y-4">
              {status === 'verifying' && (
                <div className="flex flex-col items-center">
                  <div className="w-16 h-16 border-4 border-primary/20 border-t-primary rounded-full animate-spin mb-6" />
                  <h2 className="text-2xl font-bold text-on-surface">
                    Verifying Email...
                  </h2>
                  <p className="text-on-surface-variant mt-2 text-sm">
                    Please wait
                  </p>
                </div>
              )}

              {status === 'success' && (
                <div className="flex flex-col items-center">
                  <div className="w-20 h-20 rounded-full bg-green/10 text-green flex items-center justify-center mb-6">
                    <span className="material-symbols-outlined text-5xl">
                      verified
                    </span>
                  </div>
                  <h2 className="text-3xl font-bold text-on-surface">
                    Verified! 🎉
                  </h2>
                  <p className="text-on-surface-variant mt-2">{message}</p>
                  <p className="text-on-surface-variant/60 text-sm mt-3">
                    Redirecting to signin page in 3 seconds...
                  </p>
                </div>
              )}

              {status === 'error' && (
                <div className="flex flex-col items-center">
                  <div className="w-20 h-20 rounded-full bg-red/10 text-red flex items-center justify-center mb-6">
                    <span className="material-symbols-outlined text-5xl">
                      error
                    </span>
                  </div>
                  <h2 className="text-3xl font-bold text-on-surface">
                    Verification Link Expired
                  </h2>
                  <p className="text-on-surface-variant mt-2">{message}</p>
                  <Link
                    to="/signin"
                    className="mt-6 px-6 py-2 bg-surface-container-high text-on-surface font-bold rounded-lg hover:bg-surface-bright transition-all"
                  >
                    Request New Link
                  </Link>
                </div>
              )}

              {status === 'pending' && (
                <div className="flex flex-col items-center">
                  <div className="w-20 h-20 rounded-full bg-amber/10 text-amber flex items-center justify-center mb-6">
                    <span className="material-symbols-outlined text-5xl">
                      mail
                    </span>
                  </div>
                  <h2 className="text-3xl font-bold text-on-surface">
                    Check Your Email
                  </h2>
                  <p className="text-on-surface-variant mt-2">{message}</p>
                  <button
                    onClick={handleResend}
                    disabled={resending}
                    className="mt-6 px-6 py-2 bg-primary text-white font-bold rounded-lg hover:bg-primary-dark transition-all disabled:opacity-50"
                  >
                    {resending ? 'Sending...' : 'Resend Verification Email'}
                  </button>
                </div>
              )}
            </div>

            <div className="pt-4">
              {status === 'success' ? (
                <Link
                  to="/signin"
                  className="w-full bg-gradient-to-r from-primary-container to-primary text-white font-bold py-4 rounded-xl text-[12px] uppercase tracking-[0.15em] shadow-lg shadow-primary-container/20 hover:scale-[1.02] active:scale-[0.98] transition-all block"
                >
                  Go to Sign In
                </Link>
              ) : (
                <Link
                  to="/signin"
                  className="w-full bg-surface-container-high text-on-surface font-bold py-4 rounded-xl text-[12px] uppercase tracking-[0.15em] hover:bg-surface-bright transition-all block"
                >
                  Go to Sign In
                </Link>
              )}
            </div>
          </div>

          <div className="flex items-center justify-center gap-2 opacity-50">
            <span className="material-symbols-outlined text-[18px] text-on-surface-variant">
              shield_check
            </span>
            <span className="text-[10px] uppercase tracking-[0.2em] font-black text-on-surface-variant">
              Secured Verification
            </span>
          </div>
        </div>
      </main>
    </div>
  );
}

export default EmailVerification;
