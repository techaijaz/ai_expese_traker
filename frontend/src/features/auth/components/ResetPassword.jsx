import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import authSchema from '@/schema/authSchema';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import api from '@/utils/httpMethods';
import { toast } from 'sonner';
import { useEffect, useState } from 'react';
import AuthShell, { AuLink, Field, Notice, Submit } from './AuthShell';
function ResetPassword() {
  const navigate = useNavigate();
  const { token } = useParams();
  const [isLoading, setIsLoading] = useState(false);
  const [isExpired, setIsExpired] = useState(false);

  useEffect(() => {
    document.title = 'Reset Password | Capistat';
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
      const response = await api.post(`/users/reset-password/${token}`, {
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

  if (isExpired) {
    return (
      <AuthShell center title="Link expired" subtitle="Your password reset link has expired. Request a new one to continue.">
        <Notice tone="err"><AlertCircle size={28} /></Notice>
        <AuLink to="/forgot-password">Request a new link</AuLink>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Set a new password" subtitle="Choose a strong password for your account.">
      <form autoComplete="off" onSubmit={handleSubmit(onSubmit)}>
        <Field id="newPassword" label="New password" type="password" placeholder="Enter a new password" error={errors.newPassword?.message} {...register('newPassword')} />
        <Field id="confirmPassword" label="Confirm password" type="password" placeholder="Repeat the new password" error={errors.confirmPassword?.message} {...register('confirmPassword')} />
        <Submit loading={isLoading} busyText="Updating...">Update password</Submit>
      </form>
      <p className="au-foot">
        <Link to="/signin">Back to sign in</Link>
      </p>
    </AuthShell>
  );
}

export default ResetPassword;
