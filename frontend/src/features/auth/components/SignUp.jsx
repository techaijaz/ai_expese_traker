import authSchema from '@/schema/authSchema';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, Controller } from 'react-hook-form';
import { Checkbox } from '@/components/ui/checkbox';

import { Link, useNavigate } from 'react-router-dom';
import api from '@/utils/httpMethods';
import { toast } from 'sonner';
import { useState, useEffect } from 'react';
import AuthShell, { Field, GoogleButton, Submit } from './AuthShell';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useDispatch } from 'react-redux';
import { setAuthUser } from '@/features/auth/state/authSlice';
import { setAccounts } from '@/features/accounts/state/accountSlice';
import { setCategories } from '@/features/categories/state/categorySlice';

const LEVELS = [['Weak', '#e5533d'], ['Medium', '#ffa24a'], ['Strong', '#35b36b'], ['Very strong', '#1f9a63']];

function StrengthMeter({ password = '' }) {
  const points = [password.length > 6, password.length > 10, /[A-Z]/.test(password), /\d/.test(password), /[^A-Za-z0-9]/.test(password)].filter(Boolean).length;
  const level = password ? Math.min(Math.max(points - 1, 0), 3) : -1;
  return (
    <div className="au-meter" aria-live="polite">
      {LEVELS.map(([, color], k) => <i key={color} style={k <= level ? { background: color } : undefined} />)}
      <span style={{ color: LEVELS[level]?.[1] }}>{LEVELS[level]?.[0]}</span>
    </div>
  );
}

function SignUp() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    document.title = 'Sign Up | Capistat';
  }, []);

  const {
    register,
    handleSubmit,
    watch,
    setError,
    control,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(authSchema.signUpSchema()),
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      password: '',
      consent: false,
    },
  });

  const password = watch('password');

  const onSubmit = async (data) => {
    setIsLoading(true);
    try {
      const response = await api.post('/users/register', { ...data, phone: data.phone ? `+91${data.phone}` : '' });
      if (response.success) {
        toast.success(response.message || 'Registration successful!');
        navigate('/verify-email', { state: { email: data.email } });
      }
    } catch (error) {
      const errorMessage = error.response?.data?.message || '';
      
      // Handle Email Uniqueness
      if (error.response?.status === 422 && errorMessage.toLowerCase().includes('already exist')) {
        setError('email', {
          type: 'manual',
          message: 'This email address is already registered.',
        });
      } else {
        toast.error(
          errorMessage || 'An error occurred. Please try again later.',
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  const onGoogleSuccess = async (credentialResponse) => {
    setIsLoading(true);
    try {
      const response = await api.post('/users/google-login', {
        credential: credentialResponse.credential,
      });
      if (response.success) {
        const user = {
          ...response.data.user,
          accessToken: response.data.accessToken,
          refreshToken: response.data.refreshToken,
        };
        dispatch(setAuthUser(user));

        // Backend now provides accounts and categories to reduce initial requests
        if (response.data.accounts) dispatch(setAccounts(response.data.accounts));
        if (response.data.categories) dispatch(setCategories(response.data.categories));

        if (Number(user.onboardingDone) === 1) {
          navigate('/dashboard');
        } else {
          navigate('/onboarding');
        }
        toast.success('Signed in with Google!');
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Google login failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthShell wide title="Create your account" subtitle="Track every rupee in minutes. It's free to start.">
      <form autoComplete="off" onSubmit={handleSubmit(onSubmit)} id="signup-form">
        <div className="au-row">
          <Field id="firstName" label="First name" placeholder="Aarav" error={errors.firstName?.message} {...register('firstName')} />
          <Field id="lastName" label="Last name" placeholder="Sharma" error={errors.lastName?.message} {...register('lastName')} />
        </div>
        <div className="au-row split">
          <Field id="email" label="Email" type="email" placeholder="you@example.com" error={errors.email?.message} {...register('email')} />
          <div className="au-field">
            <Label className="au-label" htmlFor="phone">Phone (optional)</Label>
            <div className="au-phone">
              <div className="cc">+91</div>
              <Input id="phone" type="tel" inputMode="numeric" maxLength={10} placeholder="98765 43210" className={`au-input${errors.phone ? ' bad' : ''}`} {...register('phone')} />
            </div>
            {errors.phone && <p className="au-err">{errors.phone.message}</p>}
          </div>
        </div>
        <Field id="password" label="Password" type="password" placeholder="Create a password" error={errors.password?.message} {...register('password')}>
          <StrengthMeter password={password} />
        </Field>
        <label className="au-consent">
          <Controller
            name="consent"
            control={control}
            render={({ field }) => <Checkbox className="au-check" checked={!!field.value} onCheckedChange={(v) => field.onChange(v === true)} />}
          />
          <span>I agree to the <b>Terms</b> and <b>Privacy Policy</b>.</span>
        </label>
        {errors.consent && <p className="au-err" style={{ marginTop: -8, marginBottom: 12 }}>{errors.consent.message}</p>}
        <Submit loading={isLoading} busyText="Creating account...">Create account</Submit>
      </form>
      <div className="au-or">or</div>
      <GoogleButton onSuccess={onGoogleSuccess} onError={() => toast.error('Google Sign Up Failed')} />
      <p className="au-foot">
        Already have an account? <Link to="/signin">Sign in</Link>
      </p>
    </AuthShell>
  );
}

export default SignUp;
