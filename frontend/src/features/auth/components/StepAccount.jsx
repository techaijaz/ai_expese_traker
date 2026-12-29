import { useState } from 'react';
import { Check, CreditCard, Landmark, TrendingUp, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { accountSchema } from '@/schema/onboardingSchema';
import { AuButton, Field } from './AuthShell';
import { Pick } from './StepPreferences';
import { moneyProps } from '@/utils/format';
import useFormat from '@/hooks/useFormat';

const TYPES = {
  BANK: { Icon: Landmark, tab: 'Bank', name: 'Bank name', example: 'HDFC Savings', balance: 'Balance today' },
  CREDIT_CARD: { Icon: CreditCard, tab: 'Credit card', name: 'Card name', example: 'ICICI Amazon Pay', balance: 'Amount due today' },
  WALLET: { Icon: Wallet, tab: 'Wallet', name: 'Wallet name', example: 'Paytm', balance: 'Balance today' },
  INVESTMENT: { Icon: TrendingUp, tab: 'Investment', name: 'Investment name', example: 'Zerodha', balance: 'Current value' },
};
const NETWORKS = [['VISA', 'Visa'], ['RUPAY', 'RuPay'], ['MASTERCARD', 'Mastercard']];

export default function StepAccount({ account, update, onFinish, onSkip, onBack, busy }) {
  const [errors, setErrors] = useState({});
  const { decimalPlaces } = useFormat();
  const type = TYPES[account.type];
  const isCard = account.type === 'CREDIT_CARD';

  const set = (key, value) => {
    setErrors((e) => ({ ...e, [key]: undefined }));
    update({ [key]: value });
  };

  /** Everything a text box needs. digits: strip anything that is not 0-9. */
  const bind = (key, { digits, amount, ...props } = {}) => ({
    id: key,
    value: account[key],
    error: errors[key],
    onChange: (e) => set(key, digits ? e.target.value.replace(/\D/g, '') : amount ? e.target.value.replace(/[^0-9.]/g, '') : e.target.value),
    ...(digits && { inputMode: 'numeric' }),
    ...props,
  });

  const finish = () => {
    const result = accountSchema(account.type).safeParse(account);
    if (result.success) return onFinish(result.data);
    setErrors(Object.fromEntries(result.error.issues.map((i) => [i.path[0], i.message])));
  };

  return (
    <>
      <p className="ob-ready"><Check size={16} aria-hidden="true" style={{ display: 'inline', verticalAlign: '-3px', marginRight: 6 }} />A Cash account is already created for you.</p>

      <Tabs value={account.type} onValueChange={(v) => { setErrors({}); update({ type: v }); }}>
        <TabsList className="ob-types">
          {Object.entries(TYPES).map(([value, t]) => (
            <TabsTrigger key={value} value={value}>
              <t.Icon size={16} aria-hidden="true" />
              {t.tab}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <Field label={type.name} placeholder={type.example} maxLength={50} {...bind('name')} />

      <div className="ob-two">
        {(account.type === 'BANK' || isCard) && (
          <Field label="Last 4 digits" placeholder="1234" maxLength={4} {...bind('accountNumber', { digits: true })} />
        )}
        <Field label={type.balance} {...moneyProps(decimalPlaces, bind('balance', { amount: true }))} />
        {isCard && (
          <>
            <Field label="Credit limit" {...moneyProps(decimalPlaces, bind('creditLimit', { amount: true }))} />
            <Pick id="creditCardType" label="Card network" value={account.creditCardType} onChange={(v) => set('creditCardType', v)} options={NETWORKS} />
            <Field label="Statement day" placeholder="1 to 31" maxLength={2} {...bind('statementDay', { digits: true })} />
            <Field label="Due day" placeholder="1 to 31" maxLength={2} {...bind('dueDay', { digits: true })} />
          </>
        )}
      </div>

      <AuButton onClick={finish} disabled={busy}>{busy ? 'Setting up…' : 'Finish setup'}</AuButton>
      <div className="ob-under">
        <Button variant="link" className="ob-link" onClick={onBack} disabled={busy}>Back</Button>
        <Button variant="link" className="ob-link" onClick={onSkip} disabled={busy}>Skip, add it later</Button>
      </div>
    </>
  );
}
