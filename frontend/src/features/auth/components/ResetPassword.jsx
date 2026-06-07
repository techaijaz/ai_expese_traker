import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import authSchema from '@/schema/authSchema';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '@/utils/httpMethods';
import { toast } from 'sonner';
import { useEffect, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
function ResetPassword() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const [isLoading, setIsLoading] = useState(false);
  const [isExpired, setIsExpired] = useState(false);

  useEffect(() => {
    document.title = 'Reset Password | aiexpenser';
    if (!token) {
      toast.error('Invalid or missing reset token.');
      navigate('/signin');
    }
  }, [token, navigate]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(authSchema.resetPasswordSchema()) });

  const onSubmit = async (data) => {
    setIsLoading(true);
    try {
      const response = await api.post(`/users/reset-password?token=${token}`, {
        newPassword: data.newPassword,
      });
      if (response.success) {
        toast.success(response.message || 'Password updated successfully! Redirecting...');
        navigate('/signin');
      } else {
        toast.error(response.data.message || 'Failed to reset password.');
      }
    } catch (error) {
      if (
        error.response?.status === 400 &&
        error.response?.data?.message?.toLowerCase().includes('expired')
      ) {
        setIsExpired(true);
        toast.error('Expired password reset link.');
      } else {
        toast.error(
          error.response?.data?.message ||
            'An error occurred. Please try again later.',
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface font-body selection:bg-primary-container/30 relative overflow-hidden flex flex-col">
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-12 relative">
        <div className="absolute top-1/4 -left-20 w-96 h-96 bg-primary-container/10 rounded-full blur-[120px] pointer-events-none"></div>
        <div className="absolute bottom-1/4 -right-20 w-96 h-96 bg-tertiary-container/5 rounded-full blur-[120px] pointer-events-none"></div>

        <div className="w-full max-w-md z-10 space-y-8">
          <div className="text-center space-y-2">
            <div className="inline-flex items-center justify-center p-3 rounded-xl bg-surface-container-high mb-4">
              <span
                className="material-symbols-outlined text-primary text-3xl"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                password
              </span>
            </div>
            <h1 className="font-headline text-4xl font-extrabold tracking-tighter text-on-surface">
              New Password
            </h1>
            <p className="font-body text-on-surface-variant tracking-wide text-sm">
              Secure your architecture with a strong new credential.
            </p>
          </div>

          <div className="bg-surface-container rounded-2xl shadow-2xl p-8 transition-all duration-300 backdrop-blur-sm border border-surface/10">
            {isExpired ? (
              <div className="text-center space-y-6 py-4">
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-error/10 text-error mb-2">
                  <span className="material-symbols-outlined text-3xl">
                    error
                  </span>
                </div>
                <h2 className="text-2xl font-bold text-on-surface">
                  Expired password reset link.
                </h2>
                <p className="text-on-surface-variant text-sm">
                  Your password reset link has expired. Please request a new one.
                </p>
                <Link
                  to="/forgot-password"
                  className="inline-block w-full bg-surface-container-high text-on-surface font-bold py-3.5 rounded-xl text-[12px] uppercase tracking-[0.15em] hover:bg-surface-bright transition-all"
                >
                  Back to Forgot Password
                </Link>
              </div>
            ) : (
              <>
                <header className="mb-8 text-center uppercase tracking-tight">
              <h1 className="font-headline text-2xl font-bold text-on-surface mb-2">
                Reset Password
              </h1>
              <p className="text-on-surface-variant font-medium text-sm">
                Choose a strong password for your account.
              </p>
            </header>

            <form autoComplete="off" onSubmit={handleSubmit(onSubmit)} className="space-y-6">
              <div className="space-y-2">
                <label
                  className="block text-[10px] font-bold uppercase tracking-[0.2em] text-on-surface-variant ml-1"
                  htmlFor="newPassword"
                >
                  New Password
                </label>
                <div className="relative">
                  <Input
                    id="newPassword"
                    type="password"
                    {...register('newPassword')}
                    placeholder="••••••••"
                    className={errors.newPassword ? 'border-error/50 focus-visible:ring-error' : ''}
                  />
                  {errors.newPassword && (
                    <p className="mt-1.5 text-[11px] font-medium text-error ml-1">
                      {errors.newPassword.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <label
                  className="block text-[10px] font-bold uppercase tracking-[0.2em] text-on-surface-variant ml-1"
                  htmlFor="confirmPassword"
                >
                  Confirm Password
                </label>
                <div className="relative">
                  <Input
                    id="confirmPassword"
                    type="password"
                    {...register('confirmPassword')}
                    placeholder="••••••••"
                    className={errors.confirmPassword ? 'border-error/50 focus-visible:ring-error' : ''}
                  />
                  {errors.confirmPassword && (
                    <p className="mt-1.5 text-[11px] font-medium text-error ml-1">
                      {errors.confirmPassword.message}
                    </p>
                  )}
                </div>
              </div>

              <Button
                type="submit"
                disabled={isLoading}
                className="w-full py-3.5 rounded-xl text-[12px] uppercase tracking-[0.15em] shadow-lg shadow-primary-container/20 flex items-center justify-center gap-3 h-auto"
              >
                {isLoading ? (
                  <div className="w-4 h-4 border-2 border-[rgba(255,255,255,0.3)] border-t-white rounded-full animate-spin" />
                ) : null}
                {isLoading ? 'Updating...' : 'Update Password'}
                {!isLoading && (
                  <span className="material-symbols-outlined text-base">
                    lock_open
                  </span>
                )}
              </Button>
            </form>
            </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

export default ResetPassword;
