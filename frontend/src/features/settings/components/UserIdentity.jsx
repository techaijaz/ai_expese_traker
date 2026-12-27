import { forwardRef, useRef, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import settingsSchema from '@/schema/settingsSchema';
import { toast } from 'sonner';

const { createPasswordSchema } = settingsSchema;
import api from '@/utils/httpMethods';
import { updateAvatar, updateHasPassword } from '@/features/auth/state/authSlice';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Label } from '@/components/ui/label';
import { Loader2 } from 'lucide-react';
import Eye from 'lucide-react/dist/esm/icons/eye'; // deep imports: the lucide barrel hangs vitest
import EyeOff from 'lucide-react/dist/esm/icons/eye-off';
import { SettingsCard } from './SettingsParts';
import { cn } from '@/utils/utils';
import { getBackendOrigin } from '@/utils/backendOrigin';

const BACKEND_URL = getBackendOrigin();


// Password input with a show/hide eye. Spread react-hook-form's register() on it.
const PasswordInput = forwardRef(function PasswordInput({ className, ...rest }, ref) {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <Input ref={ref} type={shown ? 'text' : 'password'} className={cn('pr-11', className)} {...rest} />
      <button
        type="button"
        aria-label={shown ? 'Hide password' : 'Show password'}
        aria-pressed={shown}
        onClick={() => setShown(!shown)}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-text3 hover:text-text"
      >
        {shown ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
});

export default function UserIdentity({ className }) {
  const dispatch = useDispatch();
  const currentUser = useSelector((s) => s.auth.user);

  const [avatarPreview, setAvatarPreview] = useState(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  const [showChangePwd, setShowChangePwd] = useState(false);

  const isGoogleLogin = currentUser?.loginMethod === 'google';

  const {
    register,
    handleSubmit,
    reset,
    setError,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(createPasswordSchema(isGoogleLogin)),
    defaultValues: {
      current: '',
      newPwd: '',
      confirm: '',
    },
  });

  // Live feedback while typing (the schema still guards the submit).
  const [typedCurrent, typedNew, typedConfirm] = watch(['current', 'newPwd', 'confirm']);
  const sameAsCurrent = !isGoogleLogin && !!typedCurrent && typedCurrent === typedNew;
  const newError = errors.newPwd?.message || (sameAsCurrent ? 'Must be different from current' : '');
  const mismatch = !!typedConfirm && typedConfirm !== typedNew;
  const confirmError = mismatch ? 'Passwords do not match' : errors.confirm?.message;
  const matches = !!typedConfirm && !mismatch;

  const avatarSrc =
    avatarPreview ||
    (currentUser?.avatar
      ? currentUser.avatar.startsWith('http')
        ? currentUser.avatar
        : `${BACKEND_URL.replace(/\/$/, '')}/${currentUser.avatar.replace(/^\//, '')}`
      : null);
      
  const getUserInitials = () =>
    `${currentUser?.firstName?.charAt(0) || ''}${currentUser?.lastName?.charAt(0) || ''}`.toUpperCase() ||
    'AI';

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarPreview(URL.createObjectURL(file));
    setUploadingAvatar(true);
    try {
      const form = new FormData();
      form.append('avatar', file);
      const resData = await api.put('/users/avatar', form, true);
      dispatch(updateAvatar(resData.data.avatar));
      toast.success('Avatar updated!');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Avatar upload failed');
      setAvatarPreview(null);
    } finally {
      setUploadingAvatar(false);
    }
  };

  const onSubmit = async (data) => {
    try {
      const payload = { newPassword: data.newPwd };
      if (currentUser?.hasPassword && data.current) {
        payload.oldPassword = data.current;
      }
      await api.put('/users/change-password', payload);
      dispatch(updateHasPassword(true));
      toast.success('Password updated successfully!');
      reset();
      setShowChangePwd(false);
    } catch (err) {
      const msg = err?.response?.data?.message || 'Update failed';
      if (msg.toLowerCase().includes('current password')) {
        setError('current', { type: 'manual', message: 'Incorrect current password' });
      } else if (msg.toLowerCase().includes('new password')) {
        setError('newPwd', { type: 'manual', message: msg });
      } else {
        toast.error(msg);
      }
    }
  };

  const needsPassword = !currentUser?.hasPassword && currentUser?.googleId;

  return (
    <SettingsCard id="user-identity-card" className={className} aria-label="Your profile">
      <div className="flex flex-wrap items-center gap-3">
        <Avatar className="h-14 w-14 rounded-[999px]">
          {avatarSrc && <AvatarImage src={avatarSrc} alt="avatar" referrerPolicy="no-referrer" className="object-cover" />}
          <AvatarFallback className="bg-accent font-headline text-lg font-bold text-white">{getUserInitials()}</AvatarFallback>
        </Avatar>
        <div className="min-w-[140px] flex-1">
          <div className="truncate text-sm font-bold text-text">
            {currentUser?.firstName} {currentUser?.lastName}
          </div>
          <div className="truncate text-xs text-text3">{currentUser?.email}</div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" disabled={uploadingAvatar} onClick={() => avatarInputRef.current?.click()}>
            {uploadingAvatar && <Loader2 className="h-4 w-4 animate-spin" />}
            Change photo
          </Button>
          <Button variant="secondary" size="sm" disabled={uploadingAvatar} onClick={() => cameraInputRef.current?.click()}>
            Take photo
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setShowChangePwd((open) => !open)}>
            {needsPassword ? 'Set password' : 'Change password'}
          </Button>
        </div>
        <input ref={avatarInputRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
        <input ref={cameraInputRef} type="file" accept="image/*" capture="user" className="hidden" onChange={handleAvatarChange} />
      </div>

      {needsPassword && (
        <p className="pt-3 text-xs text-text2">You sign in with Google. Set a password to erase data or delete your account.</p>
      )}

      {showChangePwd && (
        <div className="pt-4">
          <form autoComplete="off" onSubmit={handleSubmit(onSubmit)} className="space-y-5 border-t border-border pt-4">
            {currentUser?.loginMethod !== 'google' && (
              <div className="space-y-2">
                <Label htmlFor="current-password" className="text-xs font-bold text-text2">Current Password</Label>
                <PasswordInput
                  id="current-password"
                  {...register('current')}
                  className={cn("h-11 rounded-xl", errors.current && 'border-red-500')}
                  placeholder="••••••••"
                />
                {errors.current && (
                  <p className="text-[10px] font-bold text-red-500 uppercase tracking-tight">
                    {errors.current.message}
                  </p>
                )}
              </div>
            )}
            
            <div className="space-y-2">
              <Label htmlFor="new-password" className="text-xs font-bold text-text2">New Password</Label>
              <PasswordInput
                id="new-password"
                {...register('newPwd')}
                className={cn("h-11 rounded-xl", newError && 'border-red-500')}
                placeholder="Min. 8 characters"
              />
              {newError && (
                <p className="text-[10px] font-bold text-red-500 uppercase tracking-tight">{newError}</p>
              )}
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="confirm-password" className="text-xs font-bold text-text2">Confirm New Password</Label>
              <PasswordInput
                id="confirm-password"
                {...register('confirm')}
                className={cn("h-11 rounded-xl", confirmError && 'border-red-500', matches && 'border-green-500')}
                placeholder="••••••••"
              />
              {confirmError && (
                <p className="text-[10px] font-bold text-red-500 uppercase tracking-tight">{confirmError}</p>
              )}
              {matches && (
                <p className="text-[10px] font-bold text-green-600 uppercase tracking-tight">Passwords match</p>
              )}
            </div>

            <div className="flex gap-3 pt-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  reset();
                  setShowChangePwd(false);
                }}
                className="flex-1 h-11 rounded-xl font-bold"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="flex-[2] h-11 bg-primary hover:bg-primary/90 text-white rounded-xl shadow-lg shadow-primary/20 font-bold"
              >
                {isSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : null}
                Save Password
              </Button>
            </div>
          </form>
        </div>
      )}
    </SettingsCard>
  );
}
