import React, { useState, useRef } from 'react';
import onboardingSchema from '@/schema/onboardingSchema';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

const StepAccount = ({ data, updateData, onNext, onBack, onSkip }) => {
  const { account } = data;
  const [errors, setErrors] = useState({});
  const nameRef = useRef(null);
  const lastDigitsRef = useRef(null);
  const balanceRef = useRef(null);

  const handleContinue = () => {
    const result = onboardingSchema.onboardingAccountSchema.safeParse(account);
    
    if (!result.success) {
      const fieldErrors = {};
      result.error.issues.forEach((issue) => {
        fieldErrors[issue.path[0]] = issue.message;
      });
      setErrors(fieldErrors);
      
      // Focus on the first error field
      const firstErrorField = result.error.issues[0].path[0];
      if (firstErrorField === 'name') nameRef.current?.focus();
      else if (firstErrorField === 'lastDigits') lastDigitsRef.current?.focus();
      else if (firstErrorField === 'balance') balanceRef.current?.focus();

      return;
    }

    setErrors({});
    onNext();
  };

  const handleSkipClick = () => {
    // If they skip, we clear the account name to ensure handleComplete doesn't try to save it
    updateData({ account: { ...account, name: '' } });
    onNext(); // Proceed to Step 4 (Trial)
  };

  return (
    <div className="onboard-card p-6 md:p-12 relative animate-in fade-in slide-in-from-right-4 duration-500">
      <div className="onboard-progress flex items-center gap-2 mb-8 md:mb-9">
        <div className="prog-step done"></div>
        <div className="prog-step done"></div>
        <div className="prog-step active"></div>
      </div>
      
      <div className="flex items-center gap-4 mb-6 md:mb-8">
        <div className="w-12 h-12 md:w-14 md:h-14 rounded-[14px] bg-accent/15 border border-accent/20 flex items-center justify-center text-xl md:text-2xl shrink-0">
          🏦
        </div>
        <div>
          <h1 className="text-xl md:text-[26px] font-bold tracking-[-0.4px] leading-tight">
            Add your first account
          </h1>
          <p className="text-xs md:text-sm text-text2 leading-relaxed">
            Your Cash account is ready. Add a bank account to start tracking.
          </p>
        </div>
      </div>
      
      <div className="bg-green/10 border border-green/20 rounded-[10px] p-3 flex items-center gap-2.5 mb-4 text-xs md:text-[13px]">
        <span className="text-base md:text-lg">✅</span>
        <div>
          <div className="font-semibold text-green">Cash account ready</div>
          <div className="text-[10px] md:text-[11px] text-text3">Auto-created — balance: ₹0.00</div>
        </div>
      </div>
      
      <div className="space-y-4 mb-6 md:mb-7">
        <div>
          <label className="text-[10px] md:text-[11px] font-semibold text-text3 uppercase tracking-[0.08em] mb-1.5 block">Account Type</label>
          <Select 
            value={account.type} 
            onValueChange={(val) => updateData({ account: { ...account, type: val } })}
          >
            <SelectTrigger className="w-full bg-bg3 border-border text-text h-10">
              <SelectValue placeholder="Select Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Bank Account">Bank Account</SelectItem>
              <SelectItem value="Credit Card">Credit Card</SelectItem>
              <SelectItem value="Investment">Investment</SelectItem>
              <SelectItem value="E-Wallet">E-Wallet</SelectItem>
            </SelectContent>
          </Select>
        </div>
        
        <div>
          <label className="text-[10px] md:text-[11px] font-semibold text-text3 uppercase tracking-[0.08em] mb-1.5 block">Account Name</label>
          <Input 
            ref={nameRef}
            placeholder="e.g. HDFC Savings"
            value={account.name}
            onChange={(e) => {
              if (errors.name) setErrors(prev => ({ ...prev, name: null }));
              updateData({ account: { ...account, name: e.target.value } });
            }}
            className={errors.name ? 'border-red focus-visible:ring-red/20 focus-visible:border-red' : ''}
          />
          {errors.name && <p className="text-[10px] text-red mt-1">{errors.name}</p>}
        </div>
        
        <div className="flex flex-wrap gap-3">
          <div className="w-full md:w-[calc(50%-6px)]">
            <label className="text-[10px] md:text-[11px] font-semibold text-text3 uppercase tracking-[0.08em] mb-1.5 block">Last 4 digits</label>
            <Input 
              ref={lastDigitsRef}
              placeholder="1234"
              value={account.lastDigits}
              maxLength={4}
              onChange={(e) => {
                if (errors.lastDigits) setErrors(prev => ({ ...prev, lastDigits: null }));
                updateData({ account: { ...account, lastDigits: e.target.value.replace(/\D/g, '') } });
              }}
              className={errors.lastDigits ? 'border-red focus-visible:ring-red/20 focus-visible:border-red' : ''}
            />
            {errors.lastDigits && <p className="text-[10px] text-red mt-1">{errors.lastDigits}</p>}
          </div>
          <div className="w-full md:w-[calc(50%-6px)]">
            <label className="text-[10px] md:text-[11px] font-semibold text-text3 uppercase tracking-[0.08em] mb-1.5 block">Opening Balance (optional)</label>
            <Input 
              ref={balanceRef}
              placeholder="₹ 0"
              value={account.balance}
              onChange={(e) => {
                if (errors.balance) setErrors(prev => ({ ...prev, balance: null }));
                updateData({ account: { ...account, balance: e.target.value } });
              }}
              className={errors.balance ? 'border-red focus-visible:ring-red/20 focus-visible:border-red' : ''}
            />
            {errors.balance && <p className="text-[10px] text-red mt-1">{errors.balance}</p>}
          </div>
        </div>
      </div>
      
      {account.type === 'Credit Card' && (
        <div className="space-y-4 mb-6 md:mb-7 animate-in fade-in slide-in-from-top-2">
          <div>
            <label className="text-[10px] md:text-[11px] font-semibold text-text3 uppercase tracking-[0.08em] mb-1.5 block">Credit Card Type</label>
            <Select 
              value={account.creditCardType || undefined} 
              onValueChange={(val) => {
                if (errors.creditCardType) setErrors(prev => ({ ...prev, creditCardType: null }));
                updateData({ account: { ...account, creditCardType: val } });
              }}
            >
              <SelectTrigger className={`w-full bg-bg3 border-border text-text h-10 ${errors.creditCardType ? 'border-red focus:ring-red/20 focus:border-red' : ''}`}>
                <SelectValue placeholder="Select Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="VISA">Visa</SelectItem>
                <SelectItem value="RUPAY">Rupay</SelectItem>
                <SelectItem value="MASTERCARD">Mastercard</SelectItem>
              </SelectContent>
            </Select>
            {errors.creditCardType && <p className="text-[10px] text-red mt-1">{errors.creditCardType}</p>}
          </div>
          
          <div>
            <label className="text-[10px] md:text-[11px] font-semibold text-text3 uppercase tracking-[0.08em] mb-1.5 block">Credit Limit</label>
            <Input 
              placeholder="₹ 0"
              value={account.creditLimit || ''}
              onChange={(e) => {
                if (errors.creditLimit) setErrors(prev => ({ ...prev, creditLimit: null }));
                updateData({ account: { ...account, creditLimit: e.target.value.replace(/\D/g, '') } });
              }}
              className={errors.creditLimit ? 'border-red focus-visible:ring-red/20 focus-visible:border-red' : ''}
            />
            {errors.creditLimit && <p className="text-[10px] text-red mt-1">{errors.creditLimit}</p>}
          </div>

          <div className="flex flex-wrap gap-3">
            <div className="w-full md:w-[calc(50%-6px)]">
              <label className="text-[10px] md:text-[11px] font-semibold text-text3 uppercase tracking-[0.08em] mb-1.5 block">Statement Day</label>
              <Input 
                placeholder="1-31"
                value={account.statementDay || ''}
                onChange={(e) => {
                  if (errors.statementDay) setErrors(prev => ({ ...prev, statementDay: null }));
                  const nextValue = e.target.value.replace(/\D/g, '');
                  if (nextValue && (parseInt(nextValue) < 1 || parseInt(nextValue) > 31)) {
                     // ignore
                  } else {
                     updateData({ account: { ...account, statementDay: nextValue } });
                  }
                }}
                className={errors.statementDay ? 'border-red focus-visible:ring-red/20 focus-visible:border-red' : ''}
                maxLength={2}
                inputMode="numeric"
              />
              {errors.statementDay && <p className="text-[10px] text-red mt-1">{errors.statementDay}</p>}
            </div>
            <div className="w-full md:w-[calc(50%-6px)]">
              <label className="text-[10px] md:text-[11px] font-semibold text-text3 uppercase tracking-[0.08em] mb-1.5 block">Due Day</label>
              <Input 
                placeholder="1-31"
                value={account.dueDay || ''}
                onChange={(e) => {
                  if (errors.dueDay) setErrors(prev => ({ ...prev, dueDay: null }));
                  const nextValue = e.target.value.replace(/\D/g, '');
                  if (nextValue && (parseInt(nextValue) < 1 || parseInt(nextValue) > 31)) {
                     // ignore
                  } else {
                     updateData({ account: { ...account, dueDay: nextValue } });
                  }
                }}
                className={errors.dueDay ? 'border-red focus-visible:ring-red/20 focus-visible:border-red' : ''}
                maxLength={2}
                inputMode="numeric"
              />
              {errors.dueDay && <p className="text-[10px] text-red mt-1">{errors.dueDay}</p>}
            </div>
          </div>
        </div>
      )}
      
      <div className="flex flex-col md:flex-row gap-3 items-center mb-4">
        <div className="flex w-full md:w-auto gap-2">
          <Button 
            variant="outline"
            className="flex-1 md:w-20 rounded-[10px] text-[13px] font-medium h-auto py-2.5 md:py-[11px]"
            onClick={onBack}
          >
            Back
          </Button>
          <Button 
            variant="outline"
            className="flex-1 md:w-20 rounded-[10px] text-[13px] font-medium h-auto py-2.5 md:py-[11px]"
            onClick={handleSkipClick}
          >
            Skip
          </Button>
        </div>
        <Button 
          className="w-full md:flex-1 rounded-[10px] font-semibold text-[13px] flex items-center justify-center gap-1.5 h-auto py-2.5 md:py-[11px]"
          onClick={handleContinue}
        >
          Add & Continue →
        </Button>
      </div>
    </div>
  );
};

export default StepAccount;
