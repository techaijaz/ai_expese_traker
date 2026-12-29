import { forwardRef, useEffect, useRef, useState } from 'react';
import { GoogleLogin } from '@react-oauth/google';
import { Link } from 'react-router-dom';
import Eye from 'lucide-react/dist/esm/icons/eye'; // deep imports: the lucide barrel hangs vitest
import EyeOff from 'lucide-react/dist/esm/icons/eye-off';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Plane, Receipt, Utensils, House } from 'lucide-react';
import { Label } from '@/components/ui/label';
import './auth.css';

// Chips and amounts that rise from the bottom and fade out (position, class, text).
const FLOATERS = [
  [{ left: '7vw', top: '22vh' }, 'au-chip', [Utensils, 'Food']],
  [{ left: '14vw', top: '64vh' }, 'au-chip au-inner', [Plane, 'Travel']],
  [{ right: '9vw', top: '20vh' }, 'au-chip', [House, 'Rent']],
  [{ right: '6vw', top: '58vh' }, 'au-chip', [Receipt, 'Bills']],
  [{ left: '12vw', top: '42vh' }, 'au-amt out au-inner', '-₹250'],
  [{ right: '14vw', top: '40vh' }, 'au-amt au-inner', '+₹12,000'],
  [{ left: '24vw', top: '80vh', '--o': 0.5 }, 'au-amt out au-inner', '-₹1,899'],
  [{ right: '22vw', top: '76vh', '--o': 0.5 }, 'au-amt out au-inner', '-₹640'],
];

// Capistat mark: a wallet whose clasp is open and whose front shows a rising line.
export const Logo = () => (
  <div className="au-mark" aria-hidden="true">
    <svg width="36" height="36" viewBox="0 0 32 32" fill="none">
      <path d="M7 11.5 21.4 7.3a2 2 0 0 1 2.6 1.9V11" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="5" y="11" width="22" height="15" rx="4.5" fill="#fff" />
      <rect x="19" y="16" width="9.5" height="6" rx="3" fill="#F58A38" />
      <circle cx="22.4" cy="19" r="1.3" fill="#fff" />
      <path d="m8.4 22.2 3.1-3.4 2.5 1.9 3.1-4.2" stroke="#F58A38" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </div>
);

export default function AuthShell({ wide, center, title, subtitle, children }) {
  return (
    <div className="au-page">
      <div className="au-bg" aria-hidden="true">
        <div className="au-light" />
        <svg className="au-chart" viewBox="0 0 1440 300" preserveAspectRatio="none">
          <path className="line" d="M0 250 C140 230 200 180 330 200 S520 120 640 150 S860 210 980 140 S1220 60 1440 40" />
          <circle cx="1432" cy="40" r="7" />
        </svg>
        {FLOATERS.map(([pos, cls, content], i) => {
          const [Icon, text] = Array.isArray(content) ? content : [null, content];
          return (
            <div key={text} className={`au-f ${cls}`} style={{ ...pos, '--i': i + 1 }}>
              {Icon && <Icon size={14} aria-hidden="true" style={{ marginRight: 6, verticalAlign: '-2px' }} />}
              {text}
            </div>
          );
        })}
      </div>
      <main className={`au-card${wide ? ' wide' : ''}${center ? ' center' : ''}`}>
        <div className="au-logo"><Logo /><b>Capistat</b></div>
        <h1>{title}</h1>
        <p className="au-sub">{subtitle}</p>
        {children}
      </main>
    </div>
  );
}

// shadcn Button carries uppercase/tracking/scale defaults; the auth look (auth.css) replaces them.
const BTN = 'au-btn h-auto rounded-full normal-case tracking-normal shadow-none hover:scale-100 active:scale-100';

// Label + input + error (+ show/hide eye for passwords). Spread react-hook-form's register() on it.
export const Field = forwardRef(function Field({ id, label, error, extra, children, type = 'text', ...rest }, ref) {
  const [shown, setShown] = useState(false);
  const isPw = type === 'password';
  return (
    <div className="au-field">
      <Label className="au-label" htmlFor={id}>{label}{extra}</Label>
      <div className="au-ctl">
        <Input id={id} ref={ref} type={isPw && shown ? 'text' : type} className={`au-input${error ? ' bad' : ''}`} {...rest} />
        {isPw && (
          <Button type="button" variant="ghost" size="icon" className="au-eye" aria-label={shown ? 'Hide password' : 'Show password'} aria-pressed={shown} onClick={() => setShown(!shown)}>
            {shown ? <EyeOff size={20} /> : <Eye size={20} />}
          </Button>
        )}
      </div>
      {children}
      {error && <p className="au-err">{error}</p>}
    </div>
  );
});

// Round status icon for result screens (tone: ok | err | mail | wait).
export const Notice = ({ tone, children }) => (
  <div className={`au-icon ${tone}`} aria-hidden="true">
    {tone === 'wait' ? <span className="au-spin" /> : children}
  </div>
);

export const Submit = ({ loading, busyText, children, ...rest }) => (
  <Button type="submit" className={BTN} disabled={loading} {...rest}>
    {loading && <span className="au-spin" />}
    {loading ? busyText : children}
  </Button>
);

// Primary-button look for a router link or a plain action.
export const AuLink = ({ to, children }) => (
  <Button asChild className={BTN}><Link to={to}>{children}</Link></Button>
);
export const AuButton = (props) => <Button type="button" className={BTN} {...props} />;

// The Google widget is an iframe that only takes a pixel width, so measure the card once.
export function GoogleButton({ onSuccess, onError }) {
  const box = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => setWidth(Math.min(400, box.current.clientWidth)), []);
  return (
    <div className="au-google" ref={box}>
      {width > 0 && <GoogleLogin onSuccess={onSuccess} onError={onError} theme="outline" shape="pill" size="large" width={width} />}
    </div>
  );
}
