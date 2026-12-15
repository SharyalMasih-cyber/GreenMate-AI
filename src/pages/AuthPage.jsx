import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Leaf, LockKeyhole, Mail, Sprout, Sparkles, ShieldCheck, MapPin } from 'lucide-react';
import { supabase, isSupabaseConfigured, supabaseConfigError } from '../lib/supabase';
import { punjabDistricts } from '../data/punjabDistricts';

export default function AuthPage() {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [gardenName, setGardenName] = useState('');
  const [district, setDistrict] = useState('');
  const [city, setCity] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState({ type: '', text: '' });
  const navigate = useNavigate();
  const location = useLocation();
  const isLogin = mode === 'login';

  const switchMode = (next) => { setMode(next); setNotice({ type: '', text: '' }); setPassword(''); };
  async function handleSubmit(event) {
    event.preventDefault(); setNotice({ type: '', text: '' });
    if (!isSupabaseConfigured || !supabase) { setNotice({ type: 'error', text: 'Supabase is not connected. Add your project URL and anon/publishable key to .env.local, then restart the app.' }); return; }
    if (!isLogin && name.trim().length < 2) { setNotice({ type: 'error', text: 'Please enter your name (at least 2 characters).' }); return; }
    if (!isLogin && (!gardenName.trim() || !district || !city.trim())) { setNotice({ type: 'error', text: 'Enter your garden name, Punjab district and city to register.' }); return; }
    if (!isLogin && !punjabDistricts.includes(district)) { setNotice({ type: 'error', text: 'GREENMATE AI registration is currently limited to Punjab, Pakistan.' }); return; }
    if (password.length < 8) { setNotice({ type: 'error', text: 'Use a password with at least 8 characters.' }); return; }
    setBusy(true);
    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        navigate(location.state?.from?.pathname || '/dashboard', { replace: true });
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(), password,
          options: { data: { full_name: name.trim(), garden_name: gardenName.trim(), province: 'Punjab', district, city: city.trim() }, emailRedirectTo: `${window.location.origin}/dashboard` },
        });
        if (error) throw error;
        if (data.session) navigate('/dashboard', { replace: true });
        else setNotice({ type: 'success', text: 'Account created. Check your inbox and confirm your email, then sign in to continue.' });
      }
    } catch (error) { setNotice({ type: 'error', text: error.message || 'Authentication failed. Please try again.' }); }
    finally { setBusy(false); }
  }
  async function forgotPassword() {
    setNotice({ type: '', text: '' });
    if (!email.trim()) { setNotice({ type: 'error', text: 'Enter your email address first.' }); return; }
    if (!isSupabaseConfigured || !supabase) { setNotice({ type: 'error', text: 'Connect Supabase before requesting a password reset.' }); return; }
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` });
    setBusy(false);
    setNotice(error ? { type: 'error', text: error.message } : { type: 'success', text: 'If this email is registered, a password reset link has been sent.' });
  }

  return <main className="auth-page auth-page-v2">
    <div className="auth-backdrop-orb orb-one" /><div className="auth-backdrop-orb orb-two" />
    <header className="auth-topbar">
      <Link className="brand" to="/welcome"><span className="brand-mark"><Sprout size={22}/></span><span className="brand-copy"><strong>GREENMATE<span> AI</span></strong><small>GROW SMARTER, LIVE GREENER.</small></span></Link>
      <Link to="/welcome" className="auth-back-link"><ArrowLeft size={15}/> Explore GREENMATE</Link>
    </header>
    <section className="auth-layout auth-layout-v2">
      <motion.aside className="auth-story auth-story-v2" initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: .65 }}>
        <div className="auth-story-image"/><div className="auth-story-overlay"/>
        <div className="auth-story-content">
          <span className="auth-kicker"><Sparkles size={14}/> YOUR GARDEN, IN GOOD HANDS</span>
          <h1>Let your little<br/>corner of <em>green</em><br/>grow wild.</h1>
          <p>A thoughtful digital garden companion for plant lovers across Punjab. Keep your plants close, learn as you grow, and make every leaf count.</p>
          <div className="auth-story-foot"><span><Leaf size={15}/> Made for Punjab, Pakistan</span><span>GROW WITH CARE · 2026</span></div>
        </div>
        <div className="auth-photo-stamp"><span>G</span><small>GREENMATE<br/>FIELD NOTES</small></div>
      </motion.aside>
      <motion.div className="auth-form-wrap" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .6, delay: .12 }}>
        <div className="auth-form-card auth-form-card-v2">
          <div className="auth-form-symbol"><Sprout size={23}/></div>
          <div className="auth-form-heading"><span className="auth-form-eyebrow">A FRESH START FOR YOUR GARDEN</span><h2>{isLogin ? 'Welcome back.' : 'Come grow with us.'}</h2><p>{isLogin ? 'Sign in to open your personal garden dashboard.' : 'Create your free account and start your growing journey.'}</p></div>
          <div className="auth-tabs" role="tablist" aria-label="Account access"><button type="button" role="tab" aria-selected={isLogin} className={isLogin?'active':''} onClick={()=>switchMode('login')}>Sign in</button><button type="button" role="tab" aria-selected={!isLogin} className={!isLogin?'active':''} onClick={()=>switchMode('signup')}>Create account</button></div>
          <form className="auth-form" onSubmit={handleSubmit}>
            <AnimatePresence initial={false}>{!isLogin && <motion.label className="auth-field" initial={{opacity:0,height:0}} animate={{opacity:1,height:'auto'}} exit={{opacity:0,height:0}}><span>Full name</span><div className="auth-input"><Leaf size={17}/><input value={name} onChange={e=>setName(e.target.value)} placeholder="Your name" autoComplete="name" required={!isLogin}/></div></motion.label>}</AnimatePresence>
            <AnimatePresence initial={false}>{!isLogin && <motion.div className="auth-signup-location" initial={{opacity:0,height:0}} animate={{opacity:1,height:'auto'}} exit={{opacity:0,height:0}}>
              <label className="auth-field"><span>Garden name</span><div className="auth-input"><Sprout size={17}/><input value={gardenName} onChange={e=>setGardenName(e.target.value)} placeholder="e.g. My Green Paradise" required={!isLogin} maxLength={80}/></div></label>
              <label className="auth-field"><span>Province</span><div className="auth-input"><MapPin size={17}/><input value="Punjab, Pakistan" readOnly/></div></label>
              <label className="auth-field"><span>District</span><div className="auth-input"><MapPin size={17}/><select value={district} onChange={e=>setDistrict(e.target.value)} required={!isLogin}><option value="">Select Punjab district</option>{punjabDistricts.map(d=><option key={d} value={d}>{d}</option>)}</select></div></label>
              <label className="auth-field"><span>City / Town</span><div className="auth-input"><MapPin size={17}/><input value={city} onChange={e=>setCity(e.target.value)} placeholder="Your city or town" required={!isLogin}/></div></label>
              <p className="auth-region-note">GREENMATE AI is currently available for residents of Punjab, Pakistan.</p>
            </motion.div>}</AnimatePresence>
            <label className="auth-field"><span>Email address</span><div className="auth-input"><Mail size={17}/><input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@example.com" autoComplete="email" required/></div></label>
            <label className="auth-field"><span>Password</span><div className="auth-input"><LockKeyhole size={17}/><input type={showPassword?'text':'password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters" autoComplete={isLogin?'current-password':'new-password'} minLength={8} required/><button className="password-toggle" type="button" onClick={()=>setShowPassword(v=>!v)} aria-label={showPassword?'Hide password':'Show password'}>{showPassword?<EyeOff size={17}/>:<Eye size={17}/>}</button></div></label>
            {isLogin && <button type="button" className="forgot-link" onClick={forgotPassword} disabled={busy}>Forgot password?</button>}
            {!isSupabaseConfigured && <div className="auth-notice error">{supabaseConfigError || 'Supabase setup required before accounts can be created or used.'}</div>}
            {notice.text && <motion.div className={`auth-notice ${notice.type}`} role="status" initial={{opacity:0,y:5}} animate={{opacity:1,y:0}}>{notice.text}</motion.div>}
            <button className="auth-submit" type="submit" disabled={busy}>{busy?'Connecting securely…':isLogin?'Enter My Plants':'Create my account'}<ArrowRight size={17}/></button>
          </form>
          <div className="auth-secure-note"><ShieldCheck size={14}/> Encrypted sign-in, powered by Supabase</div>
        </div>
        <p className="auth-legal">By continuing, you agree to use GREENMATE AI responsibly. <span>·</span> <Link to="/welcome">Discover the project</Link></p>
      </motion.div>
    </section>
    <footer className="auth-footer">© {new Date().getFullYear()} GREENMATE AI <span>·</span> Grow smarter, live greener.</footer>
  </main>;
}
