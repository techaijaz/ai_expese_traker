import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import UserIdentity from '@/features/settings/components/UserIdentity';
import Taxonomy from '@/features/settings/components/Taxonomy';
import DataExport from '@/features/settings/components/DataExport';
import Counterparties from '@/features/settings/components/Counterparties';
import Appearance from '@/features/settings/components/Appearance';
import AppLockCard from '@/features/settings/components/AppLockCard';
import AndroidAppCard from '@/features/settings/components/AndroidAppCard';
import RegionalSpecs from '@/features/settings/components/RegionalSpecs';
import { Button } from '@/components/ui/button';
import SystemMetrics from '@/features/settings/components/SystemMetrics';
import { SettingsCard, SettingRow } from './SettingsParts';
import { PasswordConfirmModal, SetPasswordModal } from '@/components/common/SharedComponents';
import api from '@/utils/httpMethods';
import { useSelector, useDispatch } from 'react-redux';
import { updateHasPassword } from '@/features/auth/state/authSlice';
import { setCategories } from '@/features/categories/state/categorySlice';

export default function Settings() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const currentUser = useSelector((s) => s.auth.user);
  const [showResetModal, setShowResetModal] = useState(false);
  const [showSetPwdModal, setShowSetPwdModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [afterPassword, setAfterPassword] = useState('reset');

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const res = await api.get('/categories');
        dispatch(setCategories(res?.data?.grouped || res?.data || {}));
      } catch (e) {
        console.error('Failed to fetch categories:', e);
      }
    };
    fetchCategories();
  }, [dispatch]);

  // Both dangerous actions ask for the password; Google-only users set one first.
  const askPassword = (action) => {
    setAfterPassword(action);
    if (!currentUser?.hasPassword) {
      setShowSetPwdModal(true);
    } else if (action === 'delete') {
      setShowDeleteModal(true);
    } else {
      setShowResetModal(true);
    }
  };
  const handleHardReset = () => askPassword('reset');
  const handleDeleteAccount = () => askPassword('delete');

  const handleSetPwdConfirm = async (newPassword) => {
    try {
      await api.put('/users/change-password', { newPassword });
      dispatch(updateHasPassword(true));
      setShowSetPwdModal(false);
      // Wait a bit then show reset modal
      setTimeout(() => (afterPassword === 'delete' ? setShowDeleteModal(true) : setShowResetModal(true)), 300);
    } catch (err) {
      throw err; // Handled by modal
    }
  };

  const confirmHardReset = async (password) => {
    try {
      await api.post('/users/hard-reset', { password });
      toast.success('System reset successful. All data purged.');
      // Refresh to trigger re-onboarding/empty state
      window.location.reload();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Reset failed. Please check your password.');
      throw err; // Allow modal to handle busy state
    }
  };

  const confirmDeleteAccount = async (password) => {
    try {
      await api.delete('/users/me', { password });
      toast.success('Your account and data have been deleted.');
      window.location.href = '/';
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not delete the account. Please check your password.');
      throw err;
    }
  };

  return (
    <div className="container mx-auto p-4 sm:p-6 lg:p-8">
      {/* cards side by side share a height; in one column the settings come first and danger last */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-4">
          <UserIdentity />
          <Appearance className="flex-1" />
        </div>
        <Taxonomy className="order-1 lg:order-none" />
        <RegionalSpecs />
        <Counterparties className="order-1 lg:order-none" />
        <SystemMetrics className="order-2 lg:order-none lg:col-span-2" />
        <div className="order-2 flex min-w-0 flex-col gap-4 lg:order-none">
          <AppLockCard />
          <AndroidAppCard />
          <DataExport className="flex-1" />
        </div>
        <SettingsCard title="Danger zone" className="order-2 border-red lg:order-none lg:self-start">
          <SettingRow label="Erase all data" hint="Removes accounts, entries, categories and people. Your login stays.">
            <Button variant="outline" size="sm" className="border-red text-red" onClick={handleHardReset}>
              Erase data
            </Button>
          </SettingRow>
          <SettingRow label="Delete account" hint="Removes your login and everything in it. This cannot be undone.">
            <Button variant="outline" size="sm" className="border-red text-red" onClick={handleDeleteAccount}>
              Delete account
            </Button>
          </SettingRow>
        </SettingsCard>
      </div>

      {showResetModal && (
        <PasswordConfirmModal
          title="Erase all data"
          description="This permanently deletes all your transactions, categories, accounts and people. It cannot be undone. Enter your password to confirm."
          confirmLabel="Execute Purge"
          danger
          onConfirm={confirmHardReset}
          onCancel={() => setShowResetModal(false)}
        />
      )}

      {showDeleteModal && (
        <PasswordConfirmModal
          title="Delete account"
          description="This permanently deletes your account and all your data. It cannot be undone. Enter your password to confirm."
          confirmLabel="Delete my account"
          danger
          onConfirm={confirmDeleteAccount}
          onCancel={() => setShowDeleteModal(false)}
        />
      )}

      {showSetPwdModal && (
        <SetPasswordModal
          onConfirm={handleSetPwdConfirm}
          onCancel={() => setShowSetPwdModal(false)}
        />
      )}
    </div>
  );
}
