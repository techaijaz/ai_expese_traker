import authSchema from '@/schema/authSchema';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { Link, useNavigate } from 'react-router-dom';
import api from '@/utils/httpMethods';
import { toast } from 'sonner';
import { useState, useEffect } from 'react';
import { GoogleLogin } from '@react-oauth/google';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useDispatch } from 'react-redux';
import { setAuthUser } from '@/features/auth/state/authSlice';
import { setAccounts } from '@/features/accounts/state/accountSlice';
import { setCategories } from '@/features/categories/state/categorySlice';

// Password Strength Component
function SecurityStrength({ password = '' }) {
  const getStrength = (pwd) => {
    if (!pwd) return { score: 0, label: 'Weak' };
    let score = 0;
    if (pwd.length > 6) score++;
    if (pwd.length > 10) score++;
    if (/[A-Z]/.test(pwd)) score++;
    if (/[0-9]/.test(pwd)) score++;
    if (/[^A-Za-z0-9]/.test(pwd)) score++;

    if (score < 2) return { score: 1, label: 'Weak' };
    if (score < 4) return { score: 2, label: 'Medium' };
    if (score < 5) return { score: 3, label: 'Strong' };
    return { score: 4, label: 'Very Strong' };
  };

  const { score, label } = getStrength(password);

  return (
    <div className="space-y-2">
      <div className="flex justify-between items-center px-1">
        <span className="text-[10px] font-bold uppercase tracking-tighter text-on-surface-variant">
          Security Strength
        </span>
        <span
          className={`text-[10px] font-bold uppercase tracking-tighter transition-colors duration-300 ${
            score >= 3
              ? 'text-primary'
              : score === 2
                ? 'text-orange-400'
                : 'text-error'
          }`}
        >
          {label}
        </span>
      </div>
      <div className="flex gap-1.5">
        {[1, 2, 3, 4].map((step) => (
          <div
            key={step}
            className={`strength-segment transition-all duration-300 ${step <= score ? 'strength-active' : ''}`}
          />
        ))}
      </div>
    </div>
  );
}

// Fixed Insights Rail for Desktop
function InsightsRail() {
  return (
    <div className="hidden xl:flex fixed right-12 top-1/2 -translate-y-1/2 w-64 flex-col gap-6">
      <div className="glass-panel p-6 rounded-xl ghost-border space-y-4">
        <div className="flex items-center gap-2">
          <span
            className="material-symbols-outlined text-primary text-lg"
            style={{ fontVariationSettings: "'FILL' 1" }}
          >
            auto_awesome
          </span>
          <span className="text-[10px] font-black uppercase tracking-widest text-primary">
            Architect Intelligence
          </span>
        </div>
        <p className="font-headline text-sm font-bold text-on-surface leading-tight">
          Users who configure automated budgets save 22% more on average.
        </p>
        <div className="h-1 w-12 bg-primary/20 rounded-full"></div>
      </div>
      <div className="p-6 rounded-xl space-y-4 opacity-40 grayscale">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-outline">
            query_stats
          </span>
          <span className="text-[10px] font-black uppercase tracking-widest text-outline">
            Real-time Analysis
          </span>
        </div>
        <div className="space-y-2">
          <div className="h-2 w-full bg-surface-container-high rounded-full"></div>
          <div className="h-2 w-3/4 bg-surface-container-high rounded-full"></div>
        </div>
      </div>
    </div>
  );
}

function SignUp() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    document.title = 'Sign Up | aiexpenser';
  }, []);

  const {
    register,
    handleSubmit,
    watch,
    setError,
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
      const response = await api.post('/users/register', data);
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

  const labelClass =
    'font-label text-[10px] font-bold uppercase tracking-[0.2em] text-text3';

  return (
    <div className="bg-bg text-text selection:bg-accent/30 selection:text-accent min-h-screen flex flex-col items-center justify-center p-4 font-body transition-colors">
      <div className="w-full max-w-[480px] space-y-3 md:space-y-6 py-2 md:py-6">
        {/* Brand Header */}
        <div className="flex flex-col items-center gap-2 text-center">
          <div className="flex items-center justify-center gap-3 mb-1">
            <div className="flex items-center justify-center p-2.5 rounded-xl bg-accent-glow">
              <span
                className="material-symbols-outlined text-accent text-2xl md:text-3xl"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                account_balance_wallet
              </span>
            </div>
            <h1 className="font-headline text-3xl md:text-4xl font-extrabold tracking-tighter text-text">
              aiexpenser
            </h1>
          </div>
          <p className="font-body text-text3 tracking-wide text-xs md:text-sm">
            Design your financial future with precision.
          </p>
        </div>

        {/* Main Sign Up Card */}
        <main className="w-full bg-bg2 rounded-xl p-5 md:p-8 space-y-4 md:space-y-6 border border-border shadow-2xl relative overflow-hidden">
          {/* Subtle Decorative Gradient */}
          <div className="absolute -top-24 -right-24 w-48 h-48 bg-accent/5 rounded-full blur-[80px]"></div>

          <header className="relative z-10">
            <h2 className="font-headline text-xl md:text-2xl font-bold text-text">
              Create your account
            </h2>
            <p className="font-body text-xs md:text-sm text-text3 mt-1">
              Start your journey to premium wealth management.
            </p>
          </header>

          <form autoComplete="off"
            onSubmit={handleSubmit(onSubmit)}
            className="space-y-5 relative z-10"
            id="signup-form"
          >
            {/* Name Fields Row */}
            <div className="flex flex-wrap gap-4 w-full">
              <div className="flex-1 min-w-[200px] space-y-1.5">
                <label className={labelClass} htmlFor="firstName">
                  First Name
                </label>
                <Input
                  {...register('firstName')}
                  id="firstName"
                  placeholder="Alexander"
                  type="text"
                  className={errors.firstName ? 'border-red/50 focus-visible:ring-red' : ''}
                />
                {errors.firstName && (
                  <p className="text-[10px] text-error mt-1">
                    {errors.firstName.message}
                  </p>
                )}
              </div>
              <div className="flex-1 min-w-[200px] space-y-1.5">
                <label className={labelClass} htmlFor="lastName">
                  Last Name
                </label>
                <Input
                  {...register('lastName')}
                  id="lastName"
                  placeholder="Hamilton"
                  type="text"
                  className={errors.lastName ? 'border-red/50 focus-visible:ring-red' : ''}
                />
                {errors.lastName && (
                  <p className="text-[10px] text-error mt-1">
                    {errors.lastName.message}
                  </p>
                )}
              </div>
            </div>

            {/* Email Field */}
            <div className="space-y-1.5">
              <label className={labelClass} htmlFor="email">
                Email Address
              </label>
              <Input
                {...register('email')}
                id="email"
                placeholder="name@vault.com"
                type="email"
                className={errors.email ? 'border-red/50 focus-visible:ring-red' : ''}
              />
              {errors.email && (
                <p className="text-[10px] text-error mt-1">
                  {errors.email.message}
                </p>
              )}
            </div>

            {/* Phone Field */}
            <div className="space-y-1.5">
              <label className={labelClass} htmlFor="phone">
                Phone Number (Optional)
              </label>
              <Input
                {...register('phone')}
                id="phone"
                placeholder="+91 9876543210"
                type="tel"
                className={errors.phone ? 'border-red/50 focus-visible:ring-red' : ''}
              />
              {errors.phone && (
                <p className="text-[10px] text-error mt-1">
                  {errors.phone.message}
                </p>
              )}
            </div>

            {/* Password Field */}
            <div className="space-y-1.5">
              <label className={labelClass} htmlFor="password">
                Password
              </label>
              <Input
                {...register('password')}
                id="password"
                placeholder="••••••••"
                type="password"
                className={errors.password ? 'border-red/50 focus-visible:ring-red' : ''}
              />
              {errors.password && (
                <p className="text-[10px] text-error mt-1">
                  {errors.password.message}
                </p>
              )}
            </div>

            {/* Password Strength Indicator */}
            <SecurityStrength password={password} />

            {/* Consent Checkbox */}
            <div className="space-y-2">
              <div className="flex items-center gap-3 px-1 group cursor-pointer">
                <div className="relative flex items-center justify-center">
                  <input
                    {...register('consent')}
                    className="peer appearance-none w-5 h-5 rounded-md border border-border2 bg-bg3 checked:bg-accent checked:border-accent transition-all cursor-pointer"
                    id="consent"
                    type="checkbox"
                  />
                  <span className="material-symbols-outlined absolute text-white text-sm scale-0 peer-checked:scale-100 transition-transform pointer-events-none">
                    check
                  </span>
                </div>
                <label
                  className="text-[11px] text-text3 font-medium cursor-pointer select-none leading-relaxed"
                  htmlFor="consent"
                >
                  I acknowledge the architectural standards and agree to the{' '}
                  <span className="text-accent font-bold hover:underline underline-offset-4">
                    Terms of Vault
                  </span>
                </label>
              </div>
              {errors.consent && (
                <p className="text-[10px] text-red px-1 animate-in fade-in slide-in-from-top-1">
                  {errors.consent.message}
                </p>
              )}
            </div>

            {/* Action Buttons */}
            <div className="pt-1 md:pt-2 space-y-3">
              <Button
                disabled={isLoading}
                className="w-full py-3 rounded-xl font-label text-[10px] md:text-[11px] font-bold uppercase tracking-widest shadow-lg shadow-accent/20 flex items-center justify-center gap-2 h-auto"
                type="submit"
              >
                {isLoading ? (
                  <div className="w-4 h-4 border-2 border-[rgba(255,255,255,0.3)] border-t-white rounded-full animate-spin" />
                ) : null}
                {isLoading ? 'Creating Account...' : 'Create Account'}
              </Button>

              <div className="relative my-3 md:my-4">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-border"></div>
                </div>
                <div className="relative flex justify-center text-[9px] uppercase tracking-widest">
                  <span className="bg-bg2 px-3 text-text3/60 font-black">
                    Or architectural access
                  </span>
                </div>
              </div>

              <div className="flex justify-center mt-2 md:mt-4">
                <GoogleLogin
                  onSuccess={onGoogleSuccess}
                  onError={() => toast.error('Google Sign Up Failed')}
                  theme="filled_black"
                  shape="pill"
                  size="large"
                  width={300}
                />
              </div>
            </div>
          </form>

          <footer className="pt-4 flex flex-col items-center gap-4">
            <div className="flex items-start gap-3 bg-bg3 p-3 rounded-lg border border-border">
              <span className="material-symbols-outlined text-accent text-sm">
                shield
              </span>
              <p className="font-body text-[11px] leading-relaxed text-text3">
                Your data is completely private. We don't require bank account
                credentials. All encryption follows high-tier Swiss financial
                standards.
              </p>
            </div>
            <p className="text-sm font-body text-text3">
              Already have an account?
              <Link
                className="text-accent font-semibold hover:underline underline-offset-4 ml-1"
                to="/"
              >
                Sign in
              </Link>
            </p>
          </footer>
        </main>

        {/* Aesthetic Footer Links */}
        <nav className="flex justify-center gap-8 pt-4">
          <a
            className="text-[10px] uppercase font-bold tracking-widest text-outline-variant hover:text-on-surface transition-colors"
            href="#"
          >
            Security Audit
          </a>
          <a
            className="text-[10px] uppercase font-bold tracking-widest text-outline-variant hover:text-on-surface transition-colors"
            href="#"
          >
            Privacy Charter
          </a>
          <a
            className="text-[10px] uppercase font-bold tracking-widest text-outline-variant hover:text-on-surface transition-colors"
            href="#"
          >
            Terms of Vault
          </a>
        </nav>
      </div>

      {/* Asymmetric Signature Components */}
      <InsightsRail />
    </div>
  );
}

export default SignUp;
