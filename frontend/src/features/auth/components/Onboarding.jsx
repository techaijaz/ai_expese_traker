import React, { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import api from '@/utils/httpMethods';
import {
  setOnboardingDone,
  updateSettings,
} from '@/features/auth/state/authSlice';

import StepWelcome from './StepWelcome';
import StepPreferences from './StepPreferences';
import StepAccount from './StepAccount';

const Onboarding = () => {
  const { i18n } = useTranslation();
  const [step, setStep] = useState(1);
  const { user } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);

  const [onboardingData, setOnboardingData] = useState({
    language: 'en',
    currency: 'INR',
    dateFormat: 'DD/MM/YYYY',
    decimalPlaces: 2,
    theme: 'dark',
    accentColor: 'lightblue',
    fiscalYear: 'April – March',
    account: {
      type: 'Bank Account',
      name: '',
      lastDigits: '',
      balance: '0',
    },
  });

  useEffect(() => {
    document.title = 'Capistat | Onboarding';
    if (Number(user?.onboardingDone) === 1) {
      navigate('/dashboard');
    }
  }, [user, navigate]);

  const updateData = (newData) => {
    setOnboardingData((prev) => ({ ...prev, ...newData }));

    if (newData.language) {
      i18n.changeLanguage(newData.language);
    }
  };

  const handleNext = () => setStep(step + 1);
  const handleBack = () => setStep(step - 1);

  const handleComplete = async () => {
    setIsLoading(true);

    try {
      const fiscalYearMap = {
        'April – March': 'APR-MAR',
        'January – December': 'JAN-DEC',
      };

      const typeMap = {
        'Bank Account': 'BANK',
        'Credit Card': 'CREDIT_CARD',
        Investment: 'INVESTMENT',
        'E-Wallet': 'WALLET',
      };

      const payload = {
        preferences: {
          language: onboardingData.language,
          currency: onboardingData.currency,
          dateFormat: onboardingData.dateFormat,
          decimalPlaces: onboardingData.decimalPlaces,
          theme: onboardingData.theme,
          accentColor: onboardingData.accentColor || 'lightblue',
          fiscalYear: fiscalYearMap[onboardingData.fiscalYear] || 'APR-MAR',
        },
        account: onboardingData.account.name
          ? {
              type: typeMap[onboardingData.account.type] || 'BANK',
              name: onboardingData.account.name,
              accountNumber: onboardingData.account.lastDigits,
              balance: parseFloat(onboardingData.account.balance) || 0,
            }
          : null,
      };

      const response = await api.post('/onboarding/complete', payload);

      if (response.success) {
        dispatch(setOnboardingDone(1));
        dispatch(updateSettings(payload.preferences));
        toast.success('Workspace ready! Welcome to Capistat.');

        setTimeout(() => {
          navigate('/dashboard');
        }, 800);
      } else {
        toast.error(response.message || 'Failed to complete onboarding');
      }
    } catch (error) {
      console.error('Onboarding finalize error:', error);
      toast.error('An error occurred. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSkip = async () => {
    setIsLoading(true);
    try {
      const response = await api.post('/onboarding/skip');
      if (response.success) {
        dispatch(setOnboardingDone(1));
        toast.info('Onboarding skipped. System defaults applied.');
        navigate('/dashboard');
      }
    } catch (error) {
      toast.error('Failed to skip onboarding.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg text-text font-body relative overflow-hidden flex items-center justify-center p-4">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] md:w-[600px] h-[300px] md:h-[600px] bg-[radial-gradient(circle,var(--accent-glow)_0%,transparent_70%)] pointer-events-none"></div>

      <style>{`
        .onboard-card {
          background: var(--bg2);
          border: 1px solid var(--border);
          border-radius: 20px;
          color: var(--text);
          box-shadow: 0 10px 40px -10px rgba(0,0,0,0.1);
        }
        .prog-step { height: 3px; border-radius: 2px; flex: 1; background: var(--bg4); }
        .prog-step.done { background: var(--accent); }
        .prog-step.active { background: var(--accent); opacity: 0.6; }
      `}</style>

      <div className="w-full max-w-[520px] z-10">
        {step === 1 && <StepWelcome onNext={handleNext} />}
        {step === 2 && (
          <StepPreferences
            data={onboardingData}
            updateData={updateData}
            onNext={handleNext}
            onBack={handleBack}
          />
        )}
        {step === 3 && (
          <StepAccount
            data={onboardingData}
            updateData={updateData}
            onComplete={handleComplete}
            onBack={handleBack}
            onSkip={handleSkip}
            isLoading={isLoading}
          />
        )}
      </div>
    </div>
  );
};

export default Onboarding;
