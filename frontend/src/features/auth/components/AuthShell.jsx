import { forwardRef, useEffect, useRef, useState } from 'react';
import { GoogleLogin } from '@react-oauth/google';
import './auth.css';

// Chips and amounts that rise from the bottom and fade out (position, class, text).
const FLOATERS = [
  [{ left: '7vw', top: '22vh' }, 'au-chip', '🍽 Food'],
  [{ left: '14vw', top: '64vh' }, 'au-chip', '✈ Travel'],
  [{ right: '9vw', top: '20vh' }, 'au-chip', '🏠 Rent'],
  [{ right: '6vw', top: '58vh' }, 'au-chip', '🧾 Bills'],
  [{ left: '12vw', top: '42vh' }, 'au-amt out', '-₹250'],
  [{ right: '14vw', top: '40vh' }, 'au-amt', '+₹12,000'],
  [{ left: '24vw', top: '80vh', '--o': 0.5 }, 'au-amt out', '-₹1,899'],
  [{ right: '22vw', top: '76vh', '--o': 0.5 }, 'au-amt out', '-₹640'],
];

export default function AuthShell({ wide, title, subtitle, children }) {
  return (
    <div className="au-page">
      <div className="au-bg" aria-hidden="true">
        <div className="au-light" />
        <svg className="au-chart" viewBox="0 0 1440 300" preserveAspectRatio="none">
          <path className="line" d="M0 250 C140 230 200 180 330 200 S520 120 640 150 S860 210 980 140 S1220 60 1440 40" />
          <circle cx="1432" cy="40" r="7" />
        </svg>
        {FLOATERS.map(([pos, cls, text], i) => (
          <div key={text} className={`au-f ${cls}`} style={{ ...pos, '--i': i + 1 }}>{text}</div>
        ))}
      </div>
      <main className={`au-card${wide ? ' wide' : ''}`}>
        <div className="au-logo"><div className="au-mark">₹</div><b>Capistat</b></div>
        <h1>{title}</h1>
        <p className="au-sub">{subtitle}</p>
        {children}
      </main>
    </div>
  );
}

// Label + input + error (+ show/hide eye for passwords). Spread react-hook-form's register() on it.
export const Field = forwardRef(function Field({ id, label, error, extra, children, type = 'text', ...rest }, ref) {
  const [shown, setShown] = useState(false);
  const isPw = type === 'password';
  return (
    <div className="au-field">
      <label className="au-label" htmlFor={id}>{label}{extra}</label>
      <input id={id} ref={ref} type={isPw && shown ? 'text' : type} className={`au-input${error ? ' bad' : ''}`} {...rest} />
      {isPw && (
        <button type="button" className="au-eye" aria-label={shown ? 'Hide password' : 'Show password'} onClick={() => setShown(!shown)}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" />
          </svg>
        </button>
      )}
      {children}
      {error && <p className="au-err">{error}</p>}
    </div>
  );
});

export const Submit = ({ loading, busyText, children, ...rest }) => (
  <button type="submit" className="au-btn" disabled={loading} {...rest}>
    {loading && <span className="au-spin" />}
    {loading ? busyText : children}
  </button>
);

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
