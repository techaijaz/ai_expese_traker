import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import authSchema from '@/schema/authSchema';

import { Link, useNavigate } from 'react-router-dom';
import api from '@/utils/httpMethods';
import { useDispatch, useSelector } from 'react-redux';
import { lockFlag } from '@/features/appLock/appLock';
import { setAuthUser } from '@/features/auth/state/authSlice';
import { toast } from 'sonner';
import { useEffect, useRef, useState } from 'react';
import { setAccounts } from '@/features/accounts/state/accountSlice';
import { setCategories } from '@/features/categories/state/categorySlice';
import AuthShell, { Field, GoogleButton, Submit } from './AuthShell';
import { setInMemoryToken } from '@/utils/axiosInstance';

function SignIn() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useSelector((store) => store.auth);
  const [isLoading, setIsLoading] = useState(false);
  const [isLockedOut, setIsLockedOut] = useState(false);
  const lastResend = useRef(0);

  useEffect(() => {
    document.title = 'Sign In | Capistat';
    if (user?.id) {
      if (Number(user.onboardingDone) === 1) {
        navigate('/dashboard');
      } else {
        navigate('/onboarding');
      }
    }
  }, [navigate, user?.id, user?.onboardingDone]);

  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
  } = useForm({ resolver: zodResolver(authSchema.signInSchema()) });

  const handleLoginResponse = async (responseData) => {
    const user = {
      ...responseData.user,
      accessToken: responseData.accessToken,
      refreshToken: responseData.refreshToken,
    };
    
    // Set token in memory immediately to avoid 401s in subsequent calls
    setInMemoryToken(responseData.accessToken);
    // the server kept this browser's app lock through the sign-in
    if (responseData.deviceLock) lockFlag.set(responseData.deviceLock.idleSeconds);
    dispatch(setAuthUser(user));

    // Backend now provides accounts and categories to reduce initial requests
    if (responseData.accounts) dispatch(setAccounts(responseData.accounts));
    if (responseData.categories) dispatch(setCategories(responseData.categories));

    if (Number(user.onboardingDone) === 1) {
      navigate('/dashboard');
    } else {
      navigate('/onboarding');
    }
  };

  const onSubmit = async (data) => {
    setIsLoading(true);
    try {
      const response = await api.post('/users/login', data);
      if (response.success) {
        setValue('email', '');
        setValue('password', '');
        await handleLoginResponse(response.data);
        toast.success(response.message || 'Login successful!');
      } else {
        toast.error(response.data.message || 'Login failed. Please try again.');
      }
    } catch (error) {
      if (error.response?.status === 429) {
        setIsLockedOut(true);
        toast.error('Too many login attempts. Please try again in 15 minutes.');
      } else {
        const message = error.response?.data?.message;
        if (error.response?.status === 403 && /verify your email/i.test(message)) {
          // the server's "[Resend Link]" is plain text; give the toast a real button
          toast.error(message.replace(/\s*\[Resend Link\]/, ''), {
            duration: 20000,
            action: { label: 'Resend email', onClick: () => resendVerification(data.email) },
          });
        } else {
          toast.error(message || 'An error occurred. Please try again later.');
        }
      }
    } finally {
      setIsLoading(false);
    }
  };

  const resendVerification = async (email) => {
    if (Date.now() - lastResend.current < 45000) {
      toast.error('Please wait 45 seconds before requesting another email.');
      return;
    }
    lastResend.current = Date.now();
    try {
      await api.post('/users/resend-verification', { email });
      toast.success('A new verification link has been sent to your inbox.');
    } catch (error) {
      lastResend.current = 0;
      toast.error(error.response?.data?.message || 'Failed to resend verification.');
    }
  };

  const onGoogleSuccess = async (credentialResponse) => {
    setIsLoading(true);
    try {
      const response = await api.post('/users/google-login', {
        credential: credentialResponse.credential,
      });
      if (response.success) {
        await handleLoginResponse(response.data);
        toast.success('Signed in with Google!');
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Google login failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to see where your money went.">
      {isLockedOut && (
        <p className="au-alert">Too many login attempts. Please try again in 15 minutes.</p>
      )}
      <form autoComplete="off" onSubmit={handleSubmit(onSubmit)}>
        <Field id="email" label="Email" type="email" placeholder="you@example.com" error={errors.email?.message} {...register('email')} />
        <Field
          id="password"
          label="Password"
          type="password"
          placeholder="Enter your password"
          error={errors.password?.message}
          extra={<Link to="/forgot-password">Forgot password?</Link>}
          {...register('password')}
        />
        <Submit loading={isLoading} busyText="Signing in..." disabled={isLoading || isLockedOut}>
          Sign in
        </Submit>
      </form>
      <div className="au-or">or</div>
      <GoogleButton onSuccess={onGoogleSuccess} onError={() => toast.error('Google Login Failed')} />
      <p className="au-foot">
        New here? <Link to="/signup">Create an account</Link>
      </p>
    </AuthShell>
  );
}

export default SignIn;
