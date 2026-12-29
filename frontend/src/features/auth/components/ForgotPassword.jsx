import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import authSchema from '@/schema/authSchema';
import { Link } from 'react-router-dom';
import { Mail } from 'lucide-react';
import api from '@/utils/httpMethods';
import { toast } from 'sonner';
import { useEffect, useState } from 'react';
import AuthShell, { AuLink, Field, Notice, Submit } from './AuthShell';
function ForgotPassword() {
  const [isLoading, setIsLoading] = useState(false);
  const [sentTo, setSentTo] = useState('');

  useEffect(() => {
    document.title = 'Forgot Password | Capistat';
  }, []);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(authSchema.forgotPasswordSchema()) });

  const onSubmit = async (data) => {
    setIsLoading(true);
    try {
      const response = await api.post('/users/forgot-password', data);
      if (response.success) {
        setSentTo(data.email);
        toast.success(response.message || 'Password reset instructions sent if email exists.');
      } else {
        toast.error(response.data.message || 'Failed to send reset link.');
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          'An error occurred. Please try again later.',
      );
    } finally {
      setIsLoading(false);
    }
  };

  if (sentTo) {
    return (
      <AuthShell
        center
        title="Check your email"
        subtitle={`If an account exists for ${sentTo}, we've sent a password reset link. It expires in 15 minutes.`}
      >
        <Notice tone="mail"><Mail size={28} /></Notice>
        <AuLink to="/signin">Back to sign in</AuLink>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Forgot your password?" subtitle="Enter your email and we'll send you a reset link.">
      <form autoComplete="off" onSubmit={handleSubmit(onSubmit)}>
        <Field id="email" label="Email" type="email" placeholder="you@example.com" error={errors.email?.message} {...register('email')} />
        <Submit loading={isLoading} busyText="Sending link...">Send reset link</Submit>
      </form>
      <p className="au-foot">
        Remembered it? <Link to="/signin">Sign in</Link>
      </p>
    </AuthShell>
  );
}

export default ForgotPassword;
