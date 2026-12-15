import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, LockKeyhole, Sprout } from 'lucide-react';
import { supabase } from '../lib/supabase';

export default function ResetPasswordPage() {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  async function submit(event) {
    event.preventDefault();
    setError(''); setMessage('');
    if (password.length < 8) { setError('Password must contain at least 8 characters.'); return; }
    if (password !== confirm) { setError('Passwords do not match.'); return; }
    setBusy(true);
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (!sessionData.session) throw new Error('Password reset session is missing or expired. Request a new reset link from the login page.');
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      setMessage('Your password has been updated. Opening your garden…');
      window.setTimeout(() => navigate('/dashboard', { replace: true }), 900);
    } catch (err) { setError(err.message || 'Could not update your password.'); }
    finally { setBusy(false); }
  }

  return <main className="auth-page"><header className="auth-topbar"><Link className="brand" to="/login"><span className="brand-mark"><Sprout size={22}/></span><span className="brand-copy"><strong>GREENMATE<span> AI</span></strong><small>GROW SMARTER, LIVE GREENER.</small></span></Link><Link to="/login" className="auth-back-link"><ArrowLeft size={15}/> Back to sign in</Link></header><section className="auth-form-wrap"><div className="auth-form-card auth-form-card-v2"><div className="auth-form-symbol"><LockKeyhole size={23}/></div><div className="auth-form-heading"><span className="auth-form-eyebrow">ACCOUNT SECURITY</span><h2>Choose a new password.</h2><p>Enter and confirm your new GREENMATE AI password.</p></div><form className="auth-form" onSubmit={submit}><label className="auth-field"><span>New password</span><div className="auth-input"><LockKeyhole size={17}/><input type="password" minLength={8} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} required placeholder="At least 8 characters"/></div></label><label className="auth-field"><span>Confirm password</span><div className="auth-input"><LockKeyhole size={17}/><input type="password" minLength={8} autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} required placeholder="Enter password again"/></div></label>{error&&<div className="auth-notice error" role="alert">{error}</div>}{message&&<div className="auth-notice success" role="status">{message}</div>}<button className="auth-submit" type="submit" disabled={busy}>{busy?'Updating…':'Update password'}</button></form></div></section></main>;
}
