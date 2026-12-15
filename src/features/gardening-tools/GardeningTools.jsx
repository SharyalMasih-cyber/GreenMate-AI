import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Clock3, Droplets, FlaskConical, LoaderCircle, Plus, RefreshCw, Save, Sprout, Trash2, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { invokeGardenmate } from '../../services/gardenmate';

const inputClass = 'tool-input';

function getNextReminderDate(currentDue, recurrence, now = new Date()) {
  const next = new Date(currentDue);
  const originalDay = next.getDate();
  const advance = () => {
    if (recurrence === 'Daily') next.setDate(next.getDate() + 1);
    else if (recurrence === 'Weekly') next.setDate(next.getDate() + 7);
    else if (recurrence === 'Monthly') {
      const targetMonth = next.getMonth() + 1;
      next.setDate(1);
      next.setMonth(targetMonth);
      const lastDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
      next.setDate(Math.min(originalDay, lastDay));
    }
  };
  advance();
  while (next.getTime() <= now.getTime()) advance();
  return next;
}
function Title({ eyebrow, title, description }) { return <div className="dash-page-title"><div><span>{eyebrow}</span><h1>{title}</h1><p>{description}</p></div></div>; }
function Notice({ error, success }) { return <>{error && <div className="dash-error">{error}</div>}{success && <div className="tool-success">{success}</div>}</>; }
export function SoilAdvisor() {
  const { user } = useAuth();
  const [plant, setPlant] = useState('');
  const [soil, setSoil] = useState('Garden soil');
  const [ph, setPh] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [space, setSpace] = useState('Pot');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [report, setReport] = useState('');
  const [history, setHistory] = useState([]);
  const [lastSubmitted, setLastSubmitted] = useState(null);

  async function load() {
    const { data, error: loadError } = await supabase.from('soil_advisor_reports')
      .select('id,plant_name,soil_type,ph_value,growing_space,symptoms,created_at,report')
      .order('created_at', { ascending: false }).limit(8);
    if (loadError) setError(loadError.message);
    else setHistory(data || []);
  }
  useEffect(() => { load(); }, []);

  async function submit(e) {
    e.preventDefault();
    const submitted = {
      plant: plant.trim(),
      soilType: soil,
      ph: ph.trim() === '' ? null : Number(ph),
      growingSpace: space,
      symptoms: symptoms.trim(),
    };
    if (!submitted.plant) { setError('Plant ka naam enter karein.'); return; }
    if (submitted.ph !== null && (!Number.isFinite(submitted.ph) || submitted.ph < 3.5 || submitted.ph > 9.5)) {
      setError('Soil pH 3.5 se 9.5 ke darmiyan enter karein. Agar pH maloom nahi to field blank chhor dein.');
      return;
    }
    setBusy(true);
    setError('');
    setSuccess('');
    setReport('');
    setLastSubmitted(submitted);
    try {
      const result = await invokeGardenmate({ action: 'soil_advisor', language: 'roman', soilQuestion: submitted });
      if (!result?.reply) throw new Error('AI advisor ne report return nahi ki.');
      setReport(result.reply);
      const { error: saveError } = await supabase.from('soil_advisor_reports').insert({
        user_id: user.id,
        plant_name: submitted.plant,
        soil_type: submitted.soilType,
        ph_value: submitted.ph,
        growing_space: submitted.growingSpace,
        symptoms: submitted.symptoms || null,
        report: result.reply,
      });
      if (saveError) throw new Error(`Report generate ho gayi, lekin save nahi hui: ${saveError.message}`);
      setSuccess('Yehi submitted plant, pH aur symptoms Supabase mein save hue hain.');
      await load();
    } catch (err) {
      setError(err.message || 'Soil advice generate nahi ho saki.');
    } finally {
      setBusy(false);
    }
  }

  return <>
    <Title eyebrow="SOIL & NUTRIENT CARE" title="Fertilizer & Soil Advisor" description="Submit karne se pehle neeche live preview mein wohi details check karein jo AI aur Supabase ko bheji jayengi. Agar pH maloom nahi to blank chhor dein." />
    <form className="tool-panel" onSubmit={submit}>
      <div className="tool-grid">
        <label>Plant name<input className={inputClass} value={plant} onChange={e => setPlant(e.target.value)} placeholder="e.g. Tomato, Rose, Mango" required maxLength={100} /></label>
        <label>Soil type<select className={inputClass} value={soil} onChange={e => setSoil(e.target.value)}>{['Garden soil', 'Clay soil', 'Sandy soil', 'Loamy soil', 'Potting mix', 'Coco peat mix', 'Unknown'].map(x => <option key={x}>{x}</option>)}</select></label>
        <label>Soil pH (optional)<input className={inputClass} type="number" min="3.5" max="9.5" step="0.1" value={ph} onChange={e => setPh(e.target.value)} placeholder="e.g. 6.5" /></label>
        <label>Growing space<select className={inputClass} value={space} onChange={e => setSpace(e.target.value)}><option>Pot</option><option>Ground</option><option>Raised bed</option><option>Hydroponic</option></select></label>
      </div>
      <label className="tool-field">Symptoms / current soil problem<textarea className={inputClass} rows="4" value={symptoms} onChange={e => setSymptoms(e.target.value)} placeholder="e.g. Leaves yellow hain, growth slow hai, soil hard rehti hai…" /></label>
      <div className="soil-input-review"><b>Information being submitted</b><span>Plant: {plant.trim() || 'Not entered'}</span><span>Soil: {soil}</span><span>pH: {ph.trim() || 'Not tested'}</span><span>Growing space: {space}</span><span>Symptoms: {symptoms.trim() || 'None provided'}</span></div>
      <button className="dash-primary-btn" disabled={busy}><FlaskConical size={16} />{busy ? 'Advice tayar ho rahi hai…' : 'Analyze these exact details'}</button>
      <p className="tool-muted">Natural garden soil ka pH aam tor par is allowed range ke andar hota hai; agar meter reading unusual ho to dobara test karein. AI estimate lab soil test ka replacement nahi.</p>
    </form>
    <Notice error={error} success={success} />
    {lastSubmitted && <div className="tool-result soil-submitted-summary"><b>Last submitted values</b><span>{lastSubmitted.plant} · {lastSubmitted.soilType} · pH {lastSubmitted.ph ?? 'not tested'} · {lastSubmitted.growingSpace}</span><span>Symptoms: {lastSubmitted.symptoms || 'None'}</span></div>}
    {busy && <div className="tool-result"><LoaderCircle className="spin" /> Soil information analyse ho rahi hai…</div>}
    {report && <section className="tool-result"><h3><FlaskConical size={18} /> Your soil-care report</h3><div className="tool-report">{report}</div></section>}
    <section className="tool-panel"><h3>Previous soil reports</h3>{history.length ? history.map(item => <details className="tool-saved" key={item.id}><summary>{item.plant_name} · {item.soil_type} · pH {item.ph_value ?? 'not tested'} · {new Date(item.created_at).toLocaleDateString()}</summary><p>Growing space: {item.growing_space} · Symptoms: {item.symptoms || 'None'}</p><p>{item.report}</p></details>) : <p className="tool-muted">No previous reports.</p>}</section>
  </>;
}

export function CareReminders() {
  const [plants, setPlants] = useState([]);
  const [items, setItems] = useState([]);
  const [title, setTitle] = useState('Watering');
  const [plantId, setPlantId] = useState('');
  const [due, setDue] = useState(() => {
    const d = new Date(Date.now() + 3600000);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });
  const [category, setCategory] = useState('Watering');
  const [recurrence, setRecurrence] = useState('None');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const [alarmEnabled, setAlarmEnabled] = useState(() => (window.localStorage.getItem('greenmate-reminder-alarm-enabled') || window.localStorage.getItem('floriva-reminder-alarm-enabled')) === 'true');
  const [alarmStatus, setAlarmStatus] = useState('Alarm is off. Enable it to hear reminders.');
  const [alarmSound, setAlarmSound] = useState(() => window.localStorage.getItem('greenmate-reminder-sound') || 'classic');
  const [activeAlarm, setActiveAlarm] = useState(null);
  const audioContextRef = useRef(null);
  const alarmIntervalRef = useRef(null);
  const notifiedRef = useRef(new Set());

  async function load() {
    const [p, r] = await Promise.all([
      supabase.from('garden_plants').select('id,name').order('name'),
      supabase.from('care_reminders').select('id,title,due_at,completed,plant_id,category,recurrence,notes').order('due_at')
    ]);
    if (p.error) setError(p.error.message); else setPlants(p.data || []);
    if (r.error) setError(r.error.message); else setItems(r.data || []);
  }

  useEffect(() => { load(); }, []);

  function startAlarmSound(selectedSound = alarmSound) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      setAlarmStatus('This browser does not support alarm audio. Please use the latest Chrome.');
      return;
    }
    try {
      const context = audioContextRef.current || new AudioContextClass();
      audioContextRef.current = context;
      const begin = () => {
        if (alarmIntervalRef.current) window.clearInterval(alarmIntervalRef.current);
        const patterns = {
          classic: [{ f: 880, d: .20 }, { f: 660, d: .20 }],
          gentle: [{ f: 523, d: .30 }, { f: 659, d: .30 }, { f: 784, d: .40 }],
          bell: [{ f: 1046, d: .48 }, { f: 784, d: .48 }],
          urgent: [{ f: 988, d: .14 }, { f: 784, d: .14 }, { f: 988, d: .14 }, { f: 784, d: .14 }]
        };
        const ring = () => {
          if (context.state !== 'running') return;
          const now = context.currentTime;
          let offset = 0;
          (patterns[selectedSound] || patterns.classic).forEach(({ f, d }) => {
            const oscillator = context.createOscillator();
            const gain = context.createGain();
            oscillator.type = selectedSound === 'bell' ? 'sine' : 'triangle';
            oscillator.frequency.setValueAtTime(f, now + offset);
            gain.gain.setValueAtTime(0.0001, now + offset);
            gain.gain.exponentialRampToValueAtTime(0.18, now + offset + .025);
            gain.gain.setValueAtTime(0.18, now + offset + Math.max(.04, d - .06));
            gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + d);
            oscillator.connect(gain);
            gain.connect(context.destination);
            oscillator.start(now + offset);
            oscillator.stop(now + offset + d + .02);
            offset += d + .035;
          });
        };
        ring();
        const patternDuration = (patterns[selectedSound] || patterns.classic).reduce((sum, tone) => sum + tone.d + .035, 0);
        alarmIntervalRef.current = window.setInterval(ring, Math.max(750, patternDuration * 1000 + 220));
      };
      if (context.state === 'suspended') context.resume().then(begin).catch((soundError) => setAlarmStatus(`Tap Enable alarms to allow audio: ${soundError.message}`));
      else begin();
    } catch (soundError) {
      setAlarmStatus(`Could not play alarm sound: ${soundError.message}`);
    }
  }

  function stopAlarmSound() {
    if (alarmIntervalRef.current) {
      window.clearInterval(alarmIntervalRef.current);
      alarmIntervalRef.current = null;
    }
  }

  useEffect(() => () => {
    stopAlarmSound();
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close().catch(() => {});
    }
  }, []);

  async function enableAlarms() {
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        const context = audioContextRef.current || new AudioContextClass();
        audioContextRef.current = context;
        await context.resume();
      }
      if ('Notification' in window && Notification.permission === 'default') {
        await Notification.requestPermission();
      }
      setAlarmEnabled(true);
      window.localStorage.setItem('greenmate-reminder-alarm-enabled', 'true');
      if (!('Notification' in window)) {
        setAlarmStatus('Alarm sound enabled. This browser does not support desktop notifications.');
      } else if (Notification.permission === 'granted') {
        setAlarmStatus('Alarm enabled. Sound repeats until you press Stop alarm while this page is open; notifications are enabled.');
      } else {
        setAlarmStatus('Alarm sound enabled. Browser notifications are blocked; allow them in browser site settings.');
      }
      setSuccess('Reminder alarm enabled. Use Test alarm to check the sound.');
      setError('');
    } catch (permissionError) {
      setError(`Could not enable alarms: ${permissionError.message}`);
    }
  }

  function testAlarm() {
    if (!alarmEnabled) {
      setError('Please enable reminder alarms first.');
      return;
    }
    setActiveAlarm({ title: 'Test alarm', due_at: new Date().toISOString() });
    startAlarmSound();
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification('GREENMATE — Test alarm', { body: 'Your plant care alarm is working.' });
    }
  }

  useEffect(() => {
    if (!alarmEnabled) return undefined;
    const checkDueReminders = () => {
      const now = Date.now();
      const dueItem = items.find((item) => {
        const dueTime = new Date(item.due_at).getTime();
        return !item.completed && Number.isFinite(dueTime) && dueTime <= now && !notifiedRef.current.has(item.id);
      });
      if (!dueItem) return;
      notifiedRef.current.add(dueItem.id);
      setActiveAlarm(dueItem);
      startAlarmSound();
      if ('Notification' in window && Notification.permission === 'granted') {
        const plantName = plants.find((plant) => plant.id === dueItem.plant_id)?.name;
        const notification = new Notification('GREENMATE — Plant care reminder', {
          body: `${dueItem.title}${plantName ? ` · ${plantName}` : ''} is due now.`,
          tag: `greenmate-reminder-${dueItem.id}`,
          requireInteraction: true
        });
        notification.onclick = () => { window.focus(); notification.close(); };
      }
      setAlarmStatus(`Alarm triggered for “${dueItem.title}”. Press Stop alarm when you are ready to stop it.`);
    };
    checkDueReminders();
    const intervalId = window.setInterval(checkDueReminders, 5000);
    return () => window.clearInterval(intervalId);
  }, [alarmEnabled, items, plants, alarmSound]);

  async function add(e) {
    e.preventDefault();
    setBusy(true); setError(''); setSuccess('');
    const dueDate = new Date(due);
    if (!Number.isFinite(dueDate.getTime()) || dueDate.getTime() <= Date.now()) {
      setError('Please select a future date and time for this reminder.');
      setBusy(false);
      return;
    }
    const { error: insertError } = await supabase.from('care_reminders').insert({
      title: title.trim(), plant_id: plantId || null, due_at: dueDate.toISOString(), category, recurrence, notes: notes || null
    });
    if (insertError) setError(insertError.message);
    else {
      setTitle('Watering'); setNotes('');
      setSuccess('Reminder saved. Keep GREENMATE open and alarms enabled to receive the due-time alert.');
      await load();
    }
    setBusy(false);
  }

  async function toggle(item) {
    setError('');
    const { error: updateError } = await supabase.from('care_reminders')
      .update({ completed: !item.completed, completed_at: !item.completed ? new Date().toISOString() : null })
      .eq('id', item.id);
    if (updateError) { setError(updateError.message); return; }
    if (!item.completed && item.recurrence && item.recurrence !== 'None') {
      const next = getNextReminderDate(item.due_at, item.recurrence);
      const { error: repeatError } = await supabase.from('care_reminders').insert({
        title: item.title, plant_id: item.plant_id, due_at: next.toISOString(), category: item.category, recurrence: item.recurrence, notes: item.notes
      });
      if (repeatError) setError(`Reminder completed, but next repeat could not be created: ${repeatError.message}`);
    }
    await load();
  }

  async function remove(id) {
    const { error: deleteError } = await supabase.from('care_reminders').delete().eq('id', id);
    if (deleteError) setError(deleteError.message);
    else { setItems((current) => current.filter((item) => item.id !== id)); }
  }

  const upcoming = items.filter((item) => !item.completed);
  const completed = items.filter((item) => item.completed);

  return <>
    <Title eyebrow="CONSISTENT PLANT CARE" title="Smart Plant Care Reminders" description="Watering, fertilizer, pruning aur repotting tasks schedule karo. Alarm GREENMATE open hone par Stop alarm press karne tak repeat hota hai; browser notifications permission par depend karti hain." />
    <section className="tool-panel">
      <h3><Clock3 size={18} /> Reminder alarm settings</h3>
      <div className="tool-alarm-controls">
        <div>
          <b>{alarmEnabled ? 'Alarm is enabled' : 'Alarm is disabled'}</b>
          <p className="tool-muted">{alarmStatus}</p>
          <p className="tool-muted">Browser notifications: {'Notification' in window ? Notification.permission : 'Not supported'}</p>
          <label className="tool-alarm-sound">Alarm sound<select className={inputClass} value={alarmSound} onChange={(event) => { setAlarmSound(event.target.value); window.localStorage.setItem('greenmate-reminder-sound', event.target.value); if (activeAlarm) { stopAlarmSound(); const nextSound = event.target.value; window.setTimeout(() => startAlarmSound(nextSound), 80); } }}><option value="classic">Classic alert</option><option value="gentle">Gentle chime</option><option value="bell">Bell tone</option><option value="urgent">Urgent alert</option></select></label>
        </div>
        <div className="tool-alarm-actions">
          <button type="button" className="dash-primary-btn" onClick={enableAlarms}>{alarmEnabled ? 'Refresh alarm permission' : 'Enable alarms'}</button>
          <button type="button" className="tool-icon-button" onClick={testAlarm} disabled={!alarmEnabled}>Test Sound</button>
        </div>
      </div>
      <p className="tool-muted">Important: Sound and notifications work while this GREENMATE page is open. For alerts when the browser is completely closed, a push-notification service and server-side scheduler are required.</p>
    </section>
    {activeAlarm && <section className="tool-alarm-banner" role="alert">
      <div><b><Clock3 size={17} /> Plant care alarm</b><p>{activeAlarm.title} is due now. Please complete this task.</p></div>
      <button type="button" onClick={() => { stopAlarmSound(); setActiveAlarm(null); setAlarmStatus('Alarm stopped manually.'); }}>Stop alarm</button>
    </section>}
    <form className="tool-panel" onSubmit={add}>
      <h3><Plus size={18} /> Add a care reminder</h3>
      <div className="tool-grid">
        <label>Task title<input className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={120} /></label>
        <label>Plant (optional)<select className={inputClass} value={plantId} onChange={(e) => setPlantId(e.target.value)}><option value="">General garden task</option>{plants.map((plant) => <option key={plant.id} value={plant.id}>{plant.name}</option>)}</select></label>
        <label>Care type<select className={inputClass} value={category} onChange={(e) => setCategory(e.target.value)}>{['Watering', 'Fertilizer', 'Pruning', 'Repotting', 'Pest check', 'Other'].map((value) => <option key={value}>{value}</option>)}</select></label>
        <label>Due date &amp; time<input className={inputClass} type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} required /></label>
        <label>Repeat<select className={inputClass} value={recurrence} onChange={(e) => setRecurrence(e.target.value)}>{['None', 'Daily', 'Weekly', 'Monthly'].map((value) => <option key={value}>{value}</option>)}</select></label>
      </div>
      <label className="tool-field">Notes (optional)<textarea className={inputClass} rows="2" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Check soil moisture before watering" /></label>
      <button className="dash-primary-btn" disabled={busy}><Save size={16} />{busy ? 'Saving…' : 'Save reminder'}</button>
    </form>
    <Notice error={error} success={success} />
    <section className="tool-panel">
      <h3><Clock3 size={18} /> Upcoming care tasks ({upcoming.length})</h3>
      {upcoming.length ? upcoming.map((item) => <div className="tool-reminder" key={item.id}>
        <div><b>{item.title}</b><small>{plants.find((plant) => plant.id === item.plant_id)?.name || 'General garden'} · {item.category || 'Care'} · {new Date(item.due_at).toLocaleString()} · Repeat: {item.recurrence || 'None'}</small>{item.notes && <p>{item.notes}</p>}</div>
        <button type="button" onClick={() => toggle(item)}><CheckCircle2 size={16} /> Complete</button>
        <button type="button" className="tool-icon-button" onClick={() => remove(item.id)} aria-label="Delete reminder"><Trash2 size={15} /></button>
      </div>) : <p className="tool-muted">No upcoming reminders. Add your first care task above.</p>}
    </section>
    <section className="tool-panel">
      <h3>Completed tasks ({completed.length})</h3>
      {completed.slice(0, 10).map((item) => <div className="tool-reminder done" key={item.id}>
        <div><b>{item.title}</b><small>{new Date(item.due_at).toLocaleString()}</small></div>
        <button type="button" onClick={() => toggle(item)}>Reopen</button>
        <button type="button" className="tool-icon-button" onClick={() => remove(item.id)}><Trash2 size={15} /></button>
      </div>)}
    </section>
  </>;
}

