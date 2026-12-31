import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, Bell, Check, Clock3, LogIn, Mail, Plane, RefreshCw, ShieldCheck, UserPlus } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';

type AccountBooking = { id: string; booking_reference: string; passenger_name: string; passenger_email: string; travel_date: string; total_amount: number; status: string; checkin_status?: string; seat_number?: string | null; flights?: { origin_city: string; destination_city: string; airline: string } | null };

type AuthMode = 'signin' | 'signup';

export function AuthScreen({ mode, onModeChange, onBack, onSuccess }: { mode: AuthMode; onModeChange: (mode: AuthMode) => void; onBack: () => void; onSuccess: (user: User) => void }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email')).trim();
    const password = String(form.get('password'));

    if (forgotMode) {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email);
      setBusy(false);
      if (resetError) { setError(resetError.message); return; }
      setResetSent(true);
      return;
    }

    if (mode === 'signin') {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      setBusy(false);
      if (signInError) { setError(signInError.message); return; }
      if (data.user) { onSuccess(data.user); return; }
      setError('Sign in failed. Please try again.');
    } else {
      const { data, error: signUpError } = await supabase.auth.signUp({ email, password });
      setBusy(false);
      if (signUpError) { setError(signUpError.message); return; }
      if (data.session && data.user) { onSuccess(data.user); return; }
      if (data.user && !data.session) {
        setError('Account created. Please check your email to confirm, then sign in.');
        setTimeout(() => onModeChange('signin'), 100);
        return;
      }
      setError('Sign up failed. Please try again.');
    }
  };

  if (forgotMode && resetSent) {
    return <main className="account-page"><button className="back-link" onClick={onBack}>← Back to explore</button><div className="account-layout"><section><div className="eyebrow coral"><span /> Password reset</div><h1>Check your<br />inbox.</h1><p>We've sent a password reset link to your email. Click the link in the email to set a new password.</p></section><div className="account-card"><div className="account-icon"><Mail /></div><h2>Reset link sent</h2><p>Follow the link in your email to choose a new password.</p><button className="primary-button" onClick={() => { setForgotMode(false); setResetSent(false); onModeChange('signin'); }}><ArrowRight size={17} /> Back to sign in</button></div></div></main>;
  }

  return <main className="account-page"><button className="back-link" onClick={onBack}>← Back to explore</button><div className="account-layout"><section><div className="eyebrow coral"><span /> Your Flyero account</div><h1>{forgotMode ? 'Reset your<br />password.' : mode === 'signin' ? 'Welcome back,<br />traveller.' : 'Start your next<br />journey.'}</h1><p>{forgotMode ? 'Enter your email and we will send you a secure link to reset your password.' : 'Save your trips, check in faster, and keep every boarding pass in one place.'}</p><div className="account-benefits"><span><ShieldCheck size={17} /> Secure booking history</span><span><Plane size={17} /> Upcoming trips at a glance</span><span><Bell size={17} /> Personal price alerts</span></div></section><form className="account-card" onSubmit={submit}><div className="account-icon">{forgotMode ? <Mail /> : mode === 'signin' ? <LogIn /> : <UserPlus />}</div><h2>{forgotMode ? 'Reset password' : mode === 'signin' ? 'Sign in to Flyero' : 'Create your account'}</h2><p>{forgotMode ? 'Enter your registered email address.' : mode === 'signin' ? 'Continue where you left off.' : 'It takes less than a minute.'}</p><label>Email address<input type="email" name="email" placeholder="you@example.com" required /></label>{!forgotMode && <label>Password<input type="password" name="password" placeholder="At least 6 characters" minLength={6} required /></label>}{error && <div className="form-error">{error}</div>}<button className="primary-button" type="submit" disabled={busy}>{busy ? 'Please wait…' : forgotMode ? 'Send reset link' : mode === 'signin' ? 'Sign in' : 'Create account'} <ArrowRight size={17} /></button>{!forgotMode && <button type="button" className="account-switch" onClick={() => setForgotMode(true)}>Forgot password? Reset it here</button>}{!forgotMode && <button type="button" className="account-switch" onClick={() => onModeChange(mode === 'signin' ? 'signup' : 'signin')}>{mode === 'signin' ? 'New to Flyero? Create an account' : 'Already have an account? Sign in'}</button>}{forgotMode && <button type="button" className="account-switch" onClick={() => { setForgotMode(false); setResetSent(false); }}>Back to sign in</button>}</form></div></main>;
}

export function TripsScreen({ user, bookings, onBack, onCheckIn, onSignOut }: { user: User; bookings: AccountBooking[]; onBack: () => void; onCheckIn: () => void; onSignOut: () => void }) { const upcoming = bookings.filter((booking) => booking.travel_date >= new Date().toISOString().slice(0, 10)); return <main className="trips-page"><div className="trips-header"><div><button className="back-link" onClick={onBack}>← Back to explore</button><div className="eyebrow coral"><span /> My Flyero</div><h1>Your trips,<br />all together.</h1><p>{user.email}</p></div><button className="outline-button" onClick={onSignOut}>Sign out</button></div><div className="trip-tabs"><span className="active">Upcoming trips <b>{upcoming.length}</b></span><span>Past trips <b>{bookings.length - upcoming.length}</b></span></div>{bookings.length === 0 ? <div className="no-trips"><Plane size={30} /><h2>Your next adventure starts here.</h2><p>Search for a flight to see it appear in your trip list.</p><button className="primary-button" onClick={onBack}>Explore flights</button></div> : <div className="trip-list">{bookings.map((booking) => <article className="trip-card" key={booking.id}><div className="trip-route"><span><small>From</small><strong>{booking.flights?.origin_city ?? 'Origin'}</strong></span><ArrowRight size={18} /><span><small>To</small><strong>{booking.flights?.destination_city ?? 'Destination'}</strong></span></div><div className="trip-meta"><span><Clock3 size={15} /> {booking.travel_date}</span><span><strong>{booking.booking_reference}</strong></span><span>{booking.flights?.airline ?? 'Airline'}</span></div><div className="trip-status"><span className={`status-dot ${booking.status}`}>{booking.status}</span>{booking.checkin_status === 'checked_in' ? <span className="checked"><Check size={14} /> Checked in · seat {booking.seat_number}</span> : <button className="outline-button small-button" onClick={onCheckIn}>Check in</button>}</div></article>)}</div>}</main>; }

export function AlertsScreen({ user, onBack }: { user: User; onBack: () => void }) {
  const [alerts, setAlerts] = useState<Array<{ id: string; origin_code: string; destination_code: string; departure_date: string; target_price: number; latest_price?: number | null }>>([]);
  const [message, setMessage] = useState('');
  const [checking, setChecking] = useState(false);

  useEffect(() => { void supabase.from('price_alerts').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).then(({ data }) => setAlerts(data ?? [])); }, [user.id]);

  const addAlert = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload = { origin_code: String(form.get('origin')).toUpperCase(), destination_code: String(form.get('destination')).toUpperCase(), departure_date: String(form.get('date')), target_price: Number(form.get('price')) };
    const { data } = await supabase.from('price_alerts').insert(payload).select().maybeSingle();
    if (data) { setAlerts((current) => [data, ...current]); setMessage('Price alert created.'); event.currentTarget.reset(); }
  };

  const checkPricesNow = async () => {
    setChecking(true);
    setMessage('');
    try {
      const result = await supabase.functions.invoke('check-price-alerts', { body: { user_id: user.id } });
      if (result.error) { setMessage('Could not check prices right now. Try again later.'); }
      else { setMessage('Price check complete. Latest fares updated below.'); const { data } = await supabase.from('price_alerts').select('*').eq('user_id', user.id).order('created_at', { ascending: false }); setAlerts(data ?? []); }
    } catch { setMessage('Price check is temporarily unavailable.'); }
    setChecking(false);
  };

  return <main className="alerts-page"><button className="back-link" onClick={onBack}>← Back to explore</button><div className="alerts-layout"><section><div className="eyebrow coral"><span /> Price watch</div><h1>Know when<br />fares move.</h1><p>Set a route and target fare. Flyero will keep watch for a better price.</p><form className="alert-form" onSubmit={addAlert}><label>From<input name="origin" placeholder="LOS" maxLength={3} required /></label><label>To<input name="destination" placeholder="LHR" maxLength={3} required /></label><label>Travel date<input name="date" type="date" required /></label><label>Alert below<input name="price" type="number" min="1" placeholder="500" required /></label><button className="primary-button" type="submit"><Bell size={17} /> Set price alert</button></form>{message && <div className="alert-success"><Check size={16} /> {message}</div>}</section><section className="alert-list"><div className="alert-list-header"><h2>Your active alerts</h2><button className="outline-button small-button check-now-btn" onClick={checkPricesNow} disabled={checking}><RefreshCw size={15} className={checking ? 'spinning' : ''} /> {checking ? 'Checking…' : 'Check prices now'}</button></div>{alerts.length === 0 ? <p className="empty-small">No alerts yet. Add a route to start watching.</p> : alerts.map((alert) => <div className="alert-row" key={alert.id}><span className="alert-route">{alert.origin_code} <ArrowRight size={14} /> {alert.destination_code}</span><span>Below ${alert.target_price}{alert.latest_price != null && <small className="latest-price"> · Now ${alert.latest_price}</small>}</span><small>{alert.departure_date}</small></div>)}</section></div></main>;
}
