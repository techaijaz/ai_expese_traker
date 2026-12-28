import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import api from '@/utils/httpMethods';
import { useTheme } from '@/context/ThemeContext';
import { setOnboardingDone, updateRegion, updateSettings } from '@/features/auth/state/authSlice';
import AuthShell from './AuthShell';
import StepPreferences from './StepPreferences';
import { detectFromBrowser } from '@/features/preferences/detectRegion';
import StepAccount from './StepAccount';

// Language stays English; the rest starts from what the browser reports and can all be changed.
const startingPreferences = () => {
  const { detected, ...found } = detectFromBrowser();
  return { detected, preferences: { language: 'en', theme: 'light', accentColor: 'orange', ...found } };
};
const ACCOUNT = {
  type: 'BANK',
  name: '',
  accountNumber: '',
  balance: '',
  creditLimit: '',
  creditCardType: 'VISA',
  statementDay: '',
  dueDay: '',
};

export default function Onboarding() {
  const user = useSelector((state) => state.auth.user);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { setTheme, setAccentColor, setLanguage } = useTheme();
  const [step, setStep] = useState(1);
  const [start] = useState(startingPreferences);
  const [preferences, setPreferences] = useState(start.preferences);
  const [account, setAccount] = useState(ACCOUNT);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    document.title = 'Capistat | Onboarding';
    if (Number(user?.onboardingDone) === 1) navigate('/dashboard');
  }, [user, navigate]);

  // newAccount is null when the person skips; their settings are saved either way
  const finish = async (newAccount) => {
    setBusy(true);
    try {
      const response = await api.post('/onboarding/complete', { preferences, account: newAccount });
      if (!response.success) throw { response: { data: response } };

      setTheme(preferences.theme);
      setAccentColor(preferences.accentColor);
      setLanguage(preferences.language);
      const { country, timezone, ...settings } = preferences;
      dispatch(updateRegion({ country, timezone }));
      dispatch(updateSettings(settings));
      dispatch(setOnboardingDone(1));
      toast.success('Workspace ready! Welcome to Capistat.');
      navigate('/dashboard');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not finish setup. Please try again.');
      setBusy(false);
    }
  };

  return (
    <AuthShell
      wide
      title={step === 1 ? `Welcome, ${user?.firstName || 'there'}` : 'Add your first account'}
      subtitle={step === 1 ? 'Two quick steps. First, how should money look?' : 'Where does most of your money move?'}
    >
      <div className="ob-bar">
        <i className="on" />
        <i className={step === 2 ? 'on' : ''} />
        <span>Step {step} of 2</span>
      </div>

      {step === 1 ? (
        <StepPreferences guessed={!start.detected} data={preferences} update={(v) => setPreferences((p) => ({ ...p, ...v }))} onNext={() => setStep(2)} />
      ) : (
        <StepAccount
          account={account}
          update={(v) => setAccount((a) => ({ ...a, ...v }))}
          onFinish={finish}
          onSkip={() => finish(null)}
          onBack={() => setStep(1)}
          busy={busy}
        />
      )}
    </AuthShell>
  );
}
