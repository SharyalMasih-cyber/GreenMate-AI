import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Link, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { Sprout, LayoutDashboard, Flower2, Bot, Activity, ScanSearch, CloudSun, Plus, Search, LogOut, Menu, X, Leaf, Droplets, Sun, Trash2, Send, ImagePlus, MapPin, Wind, ThermometerSun, ChevronRight, LoaderCircle, Mic, MicOff, Volume2, VolumeX, CloudRain, Camera, RefreshCw, FlaskConical, UserRound } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { invokeGardenmate } from '../services/gardenmate';
import { useAuth } from '../context/AuthContext';
import { plantCatalog } from '../data/plantCatalog';
import { createFileId } from '../utils/fileId';
import { SoilAdvisor, CareReminders } from '../features/gardening-tools/GardeningTools';
import FlowerDesigner from '../features/gardening-tools/FlowerDesigner';
import ProfilePage from './ProfilePage';
import Autopilot from '../features/growth-tracker/Autopilot';
import FlowerStudio from '../features/growth-tracker/FlowerStudio';

const languageOptions = [
  { value: 'roman', label: 'Roman Urdu' },
  { value: 'urdu', label: 'Urdu' },
  { value: 'english', label: 'English' },
];
function speechLocale(language) { return language === 'english' ? 'en-US' : 'ur-PK'; }
function chooseAylaVoice(voices, language) {
  // Prefer an explicitly feminine, natural voice; available voices depend on the user's OS/browser.
  const languagePreferences = language === 'english'
    ? ['en-us', 'en-gb', 'en-in', 'en']
    : language === 'urdu'
      ? ['ur-pk', 'ur', 'hi-in', 'hi', 'en-in', 'en']
      : ['hi-in', 'en-in', 'ur-pk', 'hi', 'ur', 'en'];
  const femaleNames = /ayla|aria|jenny|zira|samantha|susan|karen|victoria|moira|tessa|ava|sara|sarah|sonia|heera|priya|neerja|veena|female|woman/i;
  const maleNames = /male|david|mark|daniel|james|guy|ryan/i;
  const score = (voice) => {
    const lang = (voice.lang || '').toLowerCase();
    const name = (voice.name || '').toLowerCase();
    const languageRank = languagePreferences.findIndex(prefix => lang === prefix || lang.startsWith(`${prefix}-`));
    let points = languageRank < 0 ? 60 : languageRank * 8;
    if (femaleNames.test(name)) points -= 35;
    if (maleNames.test(name)) points += 35;
    if (/natural|neural|online|premium/i.test(name)) points -= 5;
    if (voice.default) points -= 1;
    return points;
  };
  return [...voices].sort((a, b) => score(a) - score(b))[0] || null;
}
function loadSpeechVoices(synth) {
  const current = synth.getVoices();
  if (current.length) return Promise.resolve(current);
  return new Promise(resolve => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      synth.removeEventListener?.('voiceschanged', finish);
      resolve(synth.getVoices());
    };
    synth.addEventListener?.('voiceschanged', finish, { once: true });
    window.setTimeout(finish, 1600);
  });
}
async function speakText(text, language, onState) {
  if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
    throw new Error('Ayla voice is not supported in this browser. Please use the latest Google Chrome or Microsoft Edge.');
  }
  const cleanText = String(text || '').trim();
  if (!cleanText) throw new Error('There is no reply to play yet.');
  const synth = window.speechSynthesis;
  synth.cancel();
  const voices = await loadSpeechVoices(synth);
  const selectedVoice = chooseAylaVoice(voices, language);
  const utterance = new SpeechSynthesisUtterance(cleanText);
  utterance.voice = selectedVoice;
  utterance.lang = selectedVoice?.lang || (language === 'english' ? 'en-US' : language === 'urdu' ? 'ur-PK' : 'hi-IN');
  utterance.rate = 0.91;
  utterance.pitch = 1.12;
  utterance.volume = 1;
  return new Promise((resolve, reject) => {
    utterance.onstart = () => onState?.('speaking');
    utterance.onend = () => { onState?.('idle'); resolve(); };
    utterance.onerror = event => {
      onState?.('idle');
      if (event.error === 'canceled' || event.error === 'interrupted') resolve();
      else reject(new Error(`Ayla could not play this reply (${event.error || 'speech error'}). Try another reply language or check your device voices.`));
    };
    onState?.('loading');
    synth.speak(utterance);
  });
}
function useVoiceInput(language, onText) {
  const recognitionRef = useRef(null);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  function start() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) { setVoiceError('Voice input is not supported in this browser. Please use the latest Google Chrome.'); return; }
    setVoiceError('');
    const recognition = new SpeechRecognition();
    recognition.lang = speechLocale(language);
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = event => { const transcript = event.results?.[0]?.[0]?.transcript || ''; if (transcript) onText(transcript); };
    recognition.onerror = event => setVoiceError(event.error === 'not-allowed' ? 'Microphone permission denied. Allow microphone access in your browser.' : `Voice input error: ${event.error}`);
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    try { recognition.start(); setListening(true); } catch { setVoiceError('Could not start the microphone. Please try again.'); setListening(false); }
  }
  function stop() { recognitionRef.current?.stop(); setListening(false); }
  useEffect(() => () => recognitionRef.current?.stop(), []);
  return { listening, voiceError, start, stop };
}

function Shell({ children }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [mobile, setMobile] = useState(false);
  const [profile, setProfile] = useState(null);
  const links = [
    {to:'/dashboard',label:'Overview',icon:LayoutDashboard,end:true},
    {to:'/dashboard/garden',label:'My Garden',icon:Flower2},
    {to:'/dashboard/gardenmate',label:'Mate AI',icon:Bot},
    {to:'/dashboard/doctor',label:'Flower Doctor',icon:ScanSearch},
    {to:'/dashboard/flower-studio',label:'Flower Studio',icon:Sprout},
    {to:'/dashboard/autopilot',label:'AI Autopilot',icon:Activity},
    {to:'/dashboard/library',label:'Smart Flower Library',icon:Leaf},
    {to:'/dashboard/flower-designer',label:'AI Designer',icon:ImagePlus},
    {to:'/dashboard/soil-advisor',label:'Soil & Fertilizer Advisor',icon:FlaskConical},
    {to:'/dashboard/reminders',label:'Care Reminder',icon:Droplets},
    {to:'/dashboard/profile',label:'My profile',icon:UserRound},
  ];
  useEffect(() => {
    let active = true;
    const loadProfile = async () => {
      if (!user?.id) { if (active) setProfile(null); return; }
      const {data} = await supabase.from('profiles').select('full_name,garden_name,city,district,avatar_url').eq('id', user.id).maybeSingle();
      if (active && data) setProfile(data);
    };
    loadProfile();
    const refresh = () => loadProfile();
    window.addEventListener('greenmate-profile-updated', refresh);
    return () => { active = false; window.removeEventListener('greenmate-profile-updated', refresh); };
  }, [user?.id]);
  async function logout() {
    await supabase.auth.signOut();
    navigate('/login', {replace:true});
  }
  const displayName = profile?.full_name || user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Gardener';
  const locationLabel = [profile?.city, profile?.district].filter(Boolean).join(', ') || 'Add your location';
  const avatar = profile?.avatar_url;
  const avatarContent = avatar ? <img src={avatar} alt="Profile"/> : (displayName.slice(0,1).toUpperCase());
  return <div className="dashboard-shell">
    <aside className={`dash-sidebar ${mobile?'mobile-open':''}`}>
      <div className="dash-brand"><span className="brand-mark"><Sprout size={22}/></span><span className="brand-copy"><strong>GREENMATE<span> AI</span></strong><small>GROW SMARTER, LIVE GREENER.</small></span><button className="sidebar-close" onClick={()=>setMobile(false)} aria-label="Close sidebar"><X size={18}/></button></div>
      <div className="sidebar-label">YOUR WORKSPACE</div>
      <nav className="dash-nav">{links.map(({to,label,icon:Icon,end})=><NavLink key={to} to={to} end={end} onClick={()=>setMobile(false)}><Icon size={18}/><span>{label}</span>{label==='Mate AI'&&<i className="nav-new">AI</i>}</NavLink>)}</nav>
      <div className="sidebar-bottom">
        <div className="sidebar-tip"><span><Sprout size={17}/></span><b>Small steps,<br/>greener days.</b><p>Your garden journey starts with one plant.</p></div>
        <Link className="dash-user dash-user-link" to="/dashboard/profile" onClick={()=>setMobile(false)}><div className="user-avatar">{avatarContent}</div><div><b>{displayName}</b><small>{locationLabel}</small></div><UserRound size={15}/></Link>
        <button className="dash-logout" onClick={logout}><LogOut size={17}/> Sign out</button>
      </div>
    </aside>
    <main className="dash-main">
      <header className="dash-topbar"><button className="dash-menu" onClick={()=>setMobile(true)} aria-label="Open menu"><Menu size={21}/></button><div className="dash-breadcrumb">MY SPACE <ChevronRight size={13}/> <span>GREENMATE GARDEN</span></div>
        <div className="dash-top-actions"><Link to="/dashboard/profile" className="dash-profile-shortcut" title="Open your profile"><span className="dash-location"><MapPin size={14}/>{locationLabel}</span><span className="dash-top-avatar">{avatarContent}</span></Link></div>
      </header>
      <div className="dash-content">{children}</div>
    </main>
    {mobile&&<button className="dash-scrim" onClick={()=>setMobile(false)} aria-label="Close menu"/>}
  </div>;
}
function PageTitle({eyebrow,title,description,action}) { return <div className="dash-page-title"><div><span>{eyebrow}</span><h1>{title}</h1><p>{description}</p></div>{action}</div>; }

function useLiveWeather(savedCity = '') {
  const locationRef=useRef(null);
  const [weather,setWeather]=useState(null); const [weatherError,setWeatherError]=useState(''); const [loading,setLoading]=useState(true);
  async function load(lat,lon,label='Your location') {
    locationRef.current={lat,lon,label};
    setLoading(true); setWeatherError('');
    try {
      const url=`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m,weather_code,precipitation,cloud_cover&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code,sunrise,sunset&timezone=auto&forecast_days=7`;
      const res=await fetch(url); if(!res.ok) throw new Error('Weather service is temporarily unavailable.');
      const data=await res.json(); let place=label;
      try { const geo=await fetch(`https://geocoding-api.open-meteo.com/v1/reverse?latitude=${lat}&longitude=${lon}&language=en&format=json`); if(geo.ok){const g=await geo.json();const x=g.results?.[0];if(x)place=[x.name,x.admin1].filter(Boolean).join(', ');} } catch {}
      setWeather({...data,label:place});
    } catch(e) { setWeatherError(e.message||'Could not load weather.'); } finally { setLoading(false); }
  }
  function refresh() {
    if(locationRef.current){const {lat,lon,label}=locationRef.current;load(lat,lon,label);return;}
    if(!navigator.geolocation){if(savedCity.trim()){loadCity(savedCity);return;}setWeatherError('This browser does not provide location access. Enter your city below to load weather.');setLoading(false);return;}
    navigator.geolocation.getCurrentPosition(p=>load(p.coords.latitude,p.coords.longitude),error=>{if(savedCity.trim()){loadCity(savedCity);return;}setWeatherError(error.code===1?'Location permission was denied. Enter your city below to load local weather.':'Could not determine your location. Enter your city below to load weather.');setLoading(false);},{enableHighAccuracy:false,timeout:10000,maximumAge:300000});
  }
  async function loadCity(city) {
    const term=city.trim();if(!term)return;setLoading(true);setWeatherError('');
    try {
      const response=await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(term)}&count=1&language=en&format=json`);
      if(!response.ok)throw new Error('Could not search for that city. Please try again.');
      const data=await response.json();const place=data.results?.[0];
      if(!place)throw new Error(`No city found for “${term}”. Try a nearby city name.`);
      await load(place.latitude,place.longitude,[place.name,place.admin1,place.country].filter(Boolean).join(', '));
    } catch(error) {setWeatherError(error.message||'Could not load weather for this city.');setLoading(false);}
  }
  useEffect(()=>{if(savedCity.trim()) { /* manual location is used only if GPS is unavailable or denied */ } refresh();const interval=window.setInterval(refresh,15*60*1000);return()=>window.clearInterval(interval);},[savedCity]);
  return {weather,weatherError,loading,refresh,loadCity};
}
function weatherLabel(code) { if(code===0)return 'Clear sky'; if([1,2,3].includes(code))return 'Partly cloudy'; if([45,48].includes(code))return 'Fog'; if([51,53,55,56,57].includes(code))return 'Drizzle'; if([61,63,65,66,67,80,81,82].includes(code))return 'Rain'; if([71,73,75,77,85,86].includes(code))return 'Snow'; if([95,96,99].includes(code))return 'Thunderstorm'; return 'Current conditions'; }
function Overview(){
 const {user}=useAuth(); const [plants,setPlants]=useState([]); const [loading,setLoading]=useState(true); const [savedCity,setSavedCity]=useState(''); const {weather,weatherError,refresh,loadCity,loading:weatherLoading}=useLiveWeather(savedCity); const [weatherCity,setWeatherCity]=useState('');
 useEffect(()=>{let active=true;(async()=>{const {data}=await supabase.from('profiles').select('city,district').eq('id',user.id).maybeSingle();if(active){const city=[data?.city,data?.district].filter(Boolean).join(', ');setSavedCity(data?.city||data?.district||'');setWeatherCity(data?.city||'');}})();return()=>{active=false}},[user?.id]);
 useEffect(()=>{let active=true;async function load(){const {data,error}=await supabase.from('garden_plants').select('*').order('created_at',{ascending:false});if(active){if(!error)setPlants(data||[]);setLoading(false);}}load();return()=>{active=false}},[]);
 const firstName=user?.user_metadata?.full_name?.split(' ')[0]||'Gardener';
 return <><div className="dash-welcome"><div><span className="dash-eyebrow"><span/> YOUR GARDEN, YOUR RHYTHM</span><h1>Good day, {firstName}<span> ✳</span></h1><p>A little care today goes a long way. Here's what's growing in your world.</p></div><div className="welcome-illustration"><img src="https://images.unsplash.com/photo-1485955900006-10f4d324d411?auto=format&fit=crop&w=500&q=80" alt="Green potted plant"/></div></div>
 <div className="dash-stat-grid"><div className="dash-stat-card"><span className="stat-icon green"><Sprout size={19}/></span><small>PLANTS IN YOUR GARDEN</small><strong>{loading?'—':plants.length}</strong><span className="stat-foot">Your growing collection</span></div><div className="dash-stat-card"><span className="stat-icon yellow"><Sun size={19}/></span><small>LOCAL WEATHER</small><strong>{weather?`${Math.round(weather.current.temperature_2m)}°C`:'—'}</strong><span className="stat-foot">{weather?weather.label:weatherError||'Fetching live weather'}</span></div><div className="dash-stat-card"><span className="stat-icon blue"><Droplets size={19}/></span><small>CARE ROUTINE</small><strong>{plants.length?'Ready':'Start'}</strong><span className="stat-foot">{plants.length?'Keep your plants thriving':'Add your first plant'}</span></div></div>
 <div className="dash-section-heading"><div><span>YOUR SPACE</span><h2>Make room to grow</h2></div><NavLink to="/dashboard/garden">Open My Garden <ChevronRight size={15}/></NavLink></div>
 <div className="dash-feature-grid"><NavLink to="/dashboard/garden" className="dash-feature-card garden-feature"><div className="feature-card-icon"><Flower2 size={20}/></div><span>01 / PERSONAL GARDEN</span><h3>Your plants,<br/>all in one place.</h3><p>Add plants, photos and keep a simple record of your collection.</p><b>Manage garden <ChevronRight size={16}/></b><div className="feature-plant-art">✿</div></NavLink><NavLink to="/dashboard/gardenmate" className="dash-feature-card ai-feature"><div className="feature-card-icon"><Bot size={20}/></div><span>02 / YOUR AI COMPANION</span><h3>Questions grow<br/>into answers.</h3><p>Chat or speak in English, Urdu or Roman Urdu.</p><b>Talk to Mate AI <ChevronRight size={16}/></b><div className="feature-plant-art">✧</div></NavLink><NavLink to="/dashboard/doctor" className="dash-feature-card doctor-feature"><div className="feature-card-icon"><ScanSearch size={20}/></div><span>03 / PLANT HEALTH</span><h3>Noticing a change<br/>in your plant?</h3><p>Upload a photo and get AI-assisted health guidance.</p><b>Check flower health <ChevronRight size={16}/></b><div className="feature-plant-art">❋</div></NavLink></div>
 <div className="dash-weather-panel"><div><span className="dash-eyebrow"><CloudSun size={15}/> LIVE LOCAL WEATHER</span><h2>{weather?'A quick look outside':'Weather at a glance'}</h2><p>{weather?`${weatherLabel(weather.current.weather_code)} near ${weather.label}. Updated ${weather.current.time?.replace('T',' ')}.`:weatherError||'Getting current weather conditions…'}</p><form className="weather-city-search" onSubmit={e=>{e.preventDefault();loadCity(weatherCity);}}><input value={weatherCity} onChange={e=>setWeatherCity(e.target.value)} placeholder="Check another city (e.g. Multan)" aria-label="Search weather by city"/><button type="submit" disabled={!weatherCity.trim()||weatherLoading}>Check city</button></form>{weather&&<div className="weather-metrics"><span><ThermometerSun size={16}/>{Math.round(weather.current.apparent_temperature)}° feels like</span><span><Droplets size={16}/>{weather.current.relative_humidity_2m}% humidity</span><span><Wind size={16}/>{Math.round(weather.current.wind_speed_10m)} km/h wind</span><span><CloudRain size={16}/>{weather.current.precipitation ?? 0} mm rain now</span><span><Sun size={16}/>Sunrise {weather.daily.sunrise?.[0]?.slice(11,16) || '—'} · Sunset {weather.daily.sunset?.[0]?.slice(11,16) || '—'}</span></div>}{weather&&<div className="weather-forecast">{weather.daily.time.slice(0,7).map((day,i)=><div key={day}><b>{i===0?'Today':new Date(`${day}T12:00:00`).toLocaleDateString('en',{weekday:'short'})}</b><span>{weatherLabel(weather.daily.weather_code[i])}</span><strong>{Math.round(weather.daily.temperature_2m_max[i])}° / {Math.round(weather.daily.temperature_2m_min[i])}°</strong><small><CloudRain size={12}/> {weather.daily.precipitation_probability_max[i]??0}% rain</small></div>)}</div>}</div><div className="weather-big">{weather?<><b>{Math.round(weather.current.temperature_2m)}°</b><small>LIVE · {weather.current.time?.slice(11,16)}</small><button onClick={refresh} title="Refresh weather"><RefreshCw size={15}/></button></>:<><CloudSun size={52}/><button onClick={refresh}><RefreshCw size={15}/> Retry</button></>}</div></div>
 </>;
}
function Garden(){
 const [plants,setPlants]=useState([]);const [loading,setLoading]=useState(true);const [error,setError]=useState('');const [name,setName]=useState('');const [species,setSpecies]=useState('');const [location,setLocation]=useState('Indoor');const [ageValue,setAgeValue]=useState('');const [ageUnit,setAgeUnit]=useState('months');const [sunExposure,setSunExposure]=useState('4-6 hours');const [saving,setSaving]=useState(false);const [showForm,setShowForm]=useState(false);const [photo,setPhoto]=useState(null);const [photoPreview,setPhotoPreview]=useState('');const [uploadingPlantId,setUploadingPlantId]=useState(null);
 async function refresh(){setLoading(true);const {data,error}=await supabase.from('garden_plants').select('*').order('created_at',{ascending:false});if(error)setError(error.message);else{setPlants(data||[]);setError('')}setLoading(false)}
 useEffect(()=>{refresh()},[]);
 function choosePhoto(file){if(!file)return;if(!file.type.startsWith('image/')){setError('Please select a JPG, PNG or WEBP image.');return;}if(file.size>5*1024*1024){setError('Plant image must be smaller than 5 MB.');return;}setPhoto(file);setPhotoPreview(URL.createObjectURL(file));setError('');}
 function addDaysAtMorning(days){const d=new Date();d.setDate(d.getDate()+days);d.setHours(8,0,0,0);return d;}
 function ageInDays(value,unit){const n=Math.max(0,Number(value)||0);return Math.round(n*(unit==='years'?365:unit==='months'?30.4375:unit==='weeks'?7:1));}
 async function createAutomaticCare(plant,ageDays){
   const isSucculent=/portulaca|kalanchoe|lavender|bougainvillea/i.test(`${plant.name} ${plant.species}`);
   let waterDays=isSucculent?5:ageDays<30?2:3;let fertilizerDays=30;let aiSunlight=plant.sunlight_exposure==='6+ hours'?6:plant.sunlight_exposure==='2-4 hours'?3:5;let aiNote='Starter schedule based on the selected flower and its age.';
   try {
     const ai=await invokeGardenmate({language:'english',message:`Create a conservative starter care schedule for this home flower in Pakistan. Flower: ${plant.name}; scientific name: ${plant.species||'unknown'}; age: ${ageDays} days; growing space: ${plant.location}; daily sunlight: ${plant.sunlight_exposure}. Return ONLY one JSON object with keys watering_interval_days (integer 2-14), fertilizer_interval_days (integer 21-60), sunlight_hours (number 2-8), and short_analysis (string). Give watering as a soil-check reminder, not an instruction to water wet soil. Do not recommend fertilizer for a stressed/dormant plant; use a gentle interval and tell the user to follow product label. Do not claim sensors or weather measurements.`});
     const raw=String(ai?.reply||'');const match=raw.match(/\{[\s\S]*\}/);if(match){const parsed=JSON.parse(match[0]);if(Number.isFinite(Number(parsed.watering_interval_days)))waterDays=Math.min(14,Math.max(2,Math.round(Number(parsed.watering_interval_days))));if(Number.isFinite(Number(parsed.fertilizer_interval_days)))fertilizerDays=Math.min(60,Math.max(21,Math.round(Number(parsed.fertilizer_interval_days))));if(Number.isFinite(Number(parsed.sunlight_hours)))aiSunlight=Math.min(8,Math.max(2,Number(parsed.sunlight_hours)));aiNote=String(parsed.short_analysis||aiNote).slice(0,420);}
   } catch { /* AI outage: use conservative flower-specific starter defaults. */ }
   const firstWater=addDaysAtMorning(waterDays);const firstFeed=addDaysAtMorning(fertilizerDays);
   const planPayload={user_id:plant.user_id,plant_id:plant.id,enabled:true,water_interval_days:waterDays,sunlight_hours:aiSunlight,condition:'Good',growth_status:ageDays<30?'New growth':'Normal',notes:`${aiNote} Plant age at addition: ${ageDays} days. Check soil before watering; skip if soil is still wet.`,next_water_at:firstWater.toISOString(),fertilizer_interval_days:fertilizerDays,next_fertilizer_at:firstFeed.toISOString()};
   const {error:planError}=await supabase.from('plant_care_plans').upsert(planPayload,{onConflict:'plant_id'});
   if(planError)throw new Error(`Plant saved, but care plan could not be created: ${planError.message}`);
   const reminders=[{user_id:plant.user_id,plant_id:plant.id,title:`Check soil & water ${plant.name}`,category:'Watering',due_at:firstWater.toISOString(),completed:false,recurrence:'None',notes:`GreenMate automatic starter schedule. Check the topsoil first; do not water if wet.`},{user_id:plant.user_id,plant_id:plant.id,title:`Fertilizer check for ${plant.name}`,category:'Fertilizer',due_at:firstFeed.toISOString(),completed:false,recurrence:'None',notes:'Check active growth and use a suitable balanced flower fertilizer according to its label. Do not feed a stressed or dormant plant.'}];
   const {error:reminderError}=await supabase.from('care_reminders').insert(reminders);
   if(reminderError)throw new Error(`Care plan created, but reminders could not be saved: ${reminderError.message}`);
 }
 async function addPlant(e){e.preventDefault();if(!name.trim())return;if(!photo){setError('Please add a clear plant photo so GreenMate can keep a visual record.');return;}setSaving(true);setError('');let imageUrl=null;try{const user=(await supabase.auth.getUser()).data.user;if(!user)throw new Error('Please sign in again.');const ext=photo.name.split('.').pop()?.toLowerCase()||'jpg';const path=`${user.id}/${createFileId()}.${ext}`;const {error:uploadError}=await supabase.storage.from('greenmate-plant-images').upload(path,photo,{cacheControl:'3600',upsert:false,contentType:photo.type});if(uploadError)throw new Error(`Photo upload failed: ${uploadError.message}. Confirm the GREENMATE storage setup has been run.`);imageUrl=supabase.storage.from('greenmate-plant-images').getPublicUrl(path).data.publicUrl;
   const ageDays=ageInDays(ageValue,ageUnit);const plantedOn=new Date(Date.now()-ageDays*86400000).toISOString().slice(0,10);
   const {data:plant,error:insertError}=await supabase.from('garden_plants').insert({name:name.trim(),species:species.trim()||null,location,image_url:imageUrl,age_value:Number(ageValue)||0,age_unit:ageUnit,planted_on:plantedOn,sunlight_exposure:sunExposure}).select().single();
   if(insertError)throw new Error(insertError.message);
   try{await createAutomaticCare(plant,ageDays);}catch(careError){setError(`${careError.message} Open AI Autopilot and retry the care plan.`);}
   setName('');setSpecies('');setLocation('Indoor');setAgeValue('');setAgeUnit('months');setSunExposure('4-6 hours');setPhoto(null);setPhotoPreview('');setShowForm(false);await refresh();
 }catch(err){if(imageUrl){const path=imageUrl.split('/greenmate-plant-images/')[1];if(path)await supabase.storage.from('greenmate-plant-images').remove([decodeURIComponent(path)]);}setError(err.message||'Could not save this flower.');}finally{setSaving(false)}}
 async function addPhotoToExistingPlant(plant,file){if(!file)return;if(!['image/jpeg','image/png','image/webp'].includes(file.type)){setError('Please choose a JPG, PNG or WEBP image.');return;}if(file.size>5*1024*1024){setError('Plant image must be smaller than 5 MB.');return;}setUploadingPlantId(plant.id);setError('');let uploadedPath='';try{const user=(await supabase.auth.getUser()).data.user;if(!user)throw new Error('Please sign in again.');const ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';uploadedPath=`${user.id}/${createFileId()}.${ext}`;const {error:uploadError}=await supabase.storage.from('greenmate-plant-images').upload(uploadedPath,file,{cacheControl:'3600',upsert:false,contentType:file.type});if(uploadError)throw new Error(`Photo upload failed: ${uploadError.message}. Check the GREENMATE storage SQL setup.`);const imageUrl=supabase.storage.from('greenmate-plant-images').getPublicUrl(uploadedPath).data.publicUrl;const {error:updateError}=await supabase.from('garden_plants').update({image_url:imageUrl}).eq('id',plant.id);if(updateError)throw new Error(`Could not save photo to this plant: ${updateError.message}`);setPlants(current=>current.map(item=>item.id===plant.id?{...item,image_url:imageUrl}:item));}catch(err){if(uploadedPath)await supabase.storage.from('greenmate-plant-images').remove([uploadedPath]);setError(err.message||'Could not upload this plant photo.');}finally{setUploadingPlantId(null);}}
 async function removePlant(plant){const {error}=await supabase.from('garden_plants').delete().eq('id',plant.id);if(error){setError(error.message);return;}if(plant.image_url){const marker='/greenmate-plant-images/';const path=plant.image_url.split(marker)[1];if(path)await supabase.storage.from('greenmate-plant-images').remove([decodeURIComponent(path)]);}setPlants(v=>v.filter(p=>p.id!==plant.id));}
 const ageText=p=>{if(p.age_value==null)return 'Age not entered';const unit=p.age_unit||'months';return `${p.age_value} ${unit} old`;};
 return <><PageTitle eyebrow="PERSONAL GARDEN" title="My Garden" description="Add a flower, tell GreenMate its age and let Autopilot create its first care reminders." action={<button className="dash-primary-btn" onClick={()=>setShowForm(v=>!v)}><Plus size={17}/>{showForm?'Close':'Add a flower'}</button>}/>
 {showForm&&<form className="garden-add-form garden-add-form-v2" onSubmit={addPlant}><div><span className="dash-eyebrow">NEW FLOWER · AUTOMATIC CARE</span><h3>Add a flower to your garden</h3><p>Choose from the 100-flower library. GreenMate will create an individual starter watering and fertilizer schedule.</p></div>
 <label>Choose flower<select value={species} onChange={e=>{const f=plantCatalog.find(p=>p.scientific===e.target.value);setSpecies(e.target.value);if(f)setName(f.name);}} required><option value="">Select a flower from the library</option>{plantCatalog.map(f=><option value={f.scientific} key={f.scientific}>{f.name} — {f.aliases}</option>)}</select></label>
 <label>Flower name<input value={name} onChange={e=>setName(e.target.value)} placeholder="Select a flower or enter its name" required maxLength={80}/></label>
 <label>How long have you had this flower?<input type="number" min="0" max="100" step="0.5" value={ageValue} onChange={e=>setAgeValue(e.target.value)} placeholder="e.g. 2" required/></label>
 <label>Age unit<select value={ageUnit} onChange={e=>setAgeUnit(e.target.value)}><option value="days">Days</option><option value="weeks">Weeks</option><option value="months">Months</option><option value="years">Years</option></select></label>
 <label>Growing space<select value={location} onChange={e=>setLocation(e.target.value)}><option>Indoor</option><option>Balcony</option><option>Terrace</option><option>Garden</option><option>Kitchen</option></select></label>
 <label>Daily sunlight<select value={sunExposure} onChange={e=>setSunExposure(e.target.value)}><option>2-4 hours</option><option>4-6 hours</option><option>6+ hours</option></select></label>
 <div className="garden-photo-field"><span>Flower picture (required)</span><label className="garden-photo-pick"><Camera size={17}/> Choose flower picture<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>choosePhoto(e.target.files?.[0])} hidden/></label>{photoPreview&&<div className="garden-photo-preview"><img src={photoPreview} alt="Flower preview"/><button type="button" onClick={()=>{setPhoto(null);setPhotoPreview('')}}>Remove photo</button></div>}</div><button className="dash-primary-btn" disabled={saving}>{saving?'Saving flower & creating care plan…':'Add flower & activate Autopilot'}</button></form>}
 {error&&<div className="dash-error">{error}</div>}
 {loading?<div className="dash-empty"><LoaderCircle className="spin"/> Loading your flowers…</div>:plants.length===0?<div className="dash-empty"><div className="empty-leaf"><Sprout size={32}/></div><h3>Your garden is ready for its first flower.</h3><p>Add a flower and GreenMate will save its age, create a personal care plan and schedule the first watering and fertilizer checks.</p><button className="dash-primary-btn" onClick={()=>setShowForm(true)}><Plus size={16}/> Add your first flower</button></div>:<div className="garden-grid">{plants.map(p=><article className="garden-plant-card" key={p.id}><div className="garden-plant-art">{p.image_url?<img src={p.image_url} alt={`${p.name} flower`}/>:<div className="garden-no-photo"><Sprout size={31}/><small>Photo not added yet</small></div>}<span>{p.location}</span></div><div className="garden-plant-info"><span>YOUR FLOWER</span><h3>{p.name}</h3><p>{p.species||'Species not added'} · {ageText(p)}</p>{!p.image_url&&<label className="garden-add-missing-photo">{uploadingPlantId===p.id?'Uploading photo…':'Add flower photo'}<input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={uploadingPlantId===p.id} onChange={e=>{addPhotoToExistingPlant(p,e.target.files?.[0]);e.target.value='';}}/></label>}<button onClick={()=>removePlant(p)} aria-label={`Remove ${p.name}`}><Trash2 size={15}/> Remove</button></div></article>)}</div>}
 </>;
}
const plantPhotoCache = new Map();
function PlantPhoto({ plant, className = '' }) {
 const [photo,setPhoto]=useState(plantPhotoCache.get(plant.scientific)||null);
 const [failed,setFailed]=useState(false);
 const hostRef=useRef(null);
 useEffect(()=>{
  if(photo||failed||!plant.scientific)return;
  let active=true;let observer;
  const fetchPhoto=async()=>{
   try{
    let response=await fetch(`https://api.inaturalist.org/v1/taxa/autocomplete?q=${encodeURIComponent(plant.scientific)}&per_page=5`);
    if(!response.ok)throw new Error('Plant photo service unavailable');
    let data=await response.json();
    let exact=(data.results||[]).find(item=>(item.name||'').toLowerCase()===plant.scientific.toLowerCase()) || (data.results||[]).find(item=>item.default_photo);
    if(!exact?.default_photo&&plant.name){response=await fetch(`https://api.inaturalist.org/v1/taxa/autocomplete?q=${encodeURIComponent(plant.name)}&per_page=5`);if(response.ok){data=await response.json();exact=(data.results||[]).find(item=>item.default_photo);}}
    const defaultPhoto=exact?.default_photo;
    const url=defaultPhoto?.medium_url||defaultPhoto?.url||'';
    if(active&&url){const photoData={url,attribution:defaultPhoto.attribution||'iNaturalist contributor',license:defaultPhoto.license_code||''};plantPhotoCache.set(plant.scientific,photoData);setPhoto(photoData);} else if(active)setFailed(true);
   }catch{if(active)setFailed(true);}
  };
  if('IntersectionObserver' in window){observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){observer.disconnect();fetchPhoto();}},{rootMargin:'180px'});if(hostRef.current)observer.observe(hostRef.current);}else fetchPhoto();
  return()=>{active=false;observer?.disconnect();};
 },[plant.scientific,photo,failed]);
 return <div ref={hostRef} className={`library-photo ${className}`}>{photo?<><img src={photo.url} alt={`${plant.name} plant`} loading="lazy" onError={()=>{plantPhotoCache.delete(plant.scientific);setPhoto(null);setFailed(true);}}/><small className="library-photo-credit">Photo: {photo.attribution}{photo.license?` · ${photo.license}`:''}</small></>:<div className="library-photo-placeholder"><Leaf size={30}/><small>{failed?'Photo unavailable':'Loading plant photo…'}</small></div>}</div>;
}
function Library(){
 const [query,setQuery]=useState('');
 const [selectedMonth,setSelectedMonth]=useState(String(new Date().getMonth()));
 const monthOptions=['January','February','March','April','May','June','July','August','September','October','November','December'];
 const [selectedPlant,setSelectedPlant]=useState(null);
 const [detailGuide,setDetailGuide]=useState(''); const [detailLoading,setDetailLoading]=useState(false); const [detailError,setDetailError]=useState('');
 const localPlants=useMemo(()=>plantCatalog.filter(p=>(`${p.name} ${p.scientific} ${p.aliases||''} ${p.family||''}`).toLowerCase().includes(query.trim().toLowerCase()) && p.plantingMonths.includes(Number(selectedMonth))),[query,selectedMonth]);
 useEffect(()=>{
   if(!selectedPlant)return;
   let active=true;
   setDetailGuide('');setDetailError('');setDetailLoading(true);
   invokeGardenmate({message:`Create a complete flower-library care profile and practical growing guide for ${selectedPlant.name} (${selectedPlant.scientific||'scientific name unknown'}) for a home gardener in Punjab, Pakistan. Include a short description, suitable season, propagation, soil and pH, pot size/spacing, sunlight, watering, fertilizer, temperature, humidity, pruning, common pests/diseases and safe remedies, beginner tips, and a week-by-week first 8 week plan. State assumptions and do not invent exact fertilizer doses.`,language:'roman'})
    .then(result=>{if(!result?.reply)throw new Error(result?.error||'Guide could not be generated.');if(active)setDetailGuide(result.reply);})
    .catch(error=>{if(active)setDetailError(error.message||'Could not load the full flower guide.');})
    .finally(()=>{if(active)setDetailLoading(false);});
   return()=>{active=false;};
 },[selectedPlant?.scientific,selectedPlant?.name]);
 const localCards=localPlants.map(p=>({...p,source:'GREENMATE flower care guide',careAvailable:true}));
 const hasQuery=query.trim().length>0;
 return <>
  <PageTitle eyebrow="PUNJAB FLOWER KNOWLEDGE" title="Smart Flower Library" description="Explore flowers by planting month for Punjab. Choose a month to see flowers suitable to start or plant during that period; local weather and variety can shift the ideal window."/>
  <div className="library-month-filter"><label htmlFor="flower-planting-month">Planting month</label><select id="flower-planting-month" value={selectedMonth} onChange={e=>setSelectedMonth(e.target.value)}>{monthOptions.map((month,index)=><option value={index} key={month}>{month}</option>)}</select><span>Showing flowers suitable for {monthOptions[Number(selectedMonth)]} in Punjab</span></div>
  <div className="library-search"><Search size={18}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search flower name, Urdu name or scientific name…" aria-label="Search plant library"/>{query&&<button type="button" className="library-clear" onClick={()=>setQuery('')} aria-label="Clear search">Clear</button>}</div>
  <div className="library-results-bar"><span>{hasQuery?`${localCards.length} matching flowers`: `${localCards.length} flowers suitable for ${monthOptions[Number(selectedMonth)]}`}</span><span>Flower photos load as cards enter view</span></div>
  <div className="library-grid">
   {localCards.map(p=><button type="button" className="library-card library-card-button" key={`local-${p.scientific}`} onClick={()=>{setSelectedPlant(p);setDetailGuide('');setDetailError('')}} aria-label={`Open ${p.name} flower details`}><PlantPhoto plant={p}/><div className="library-card-content"><div className="library-card-top"><span><Flower2 size={19}/></span><small>PLANT IN {monthOptions[Number(selectedMonth)].toUpperCase()}</small></div><h3>{p.name}</h3><i>{p.scientific}</i><p className="library-family">{p.family}{p.aliases?` · Also: ${p.aliases}`:''}</p><span className="library-month-chip">Suitable months: {p.plantingMonthNames.join(', ')}</span><div className="library-care"><p><Sun size={15}/><b>Light</b>{p.light}</p><p><Droplets size={15}/><b>Water</b>{p.water}</p></div><p className="library-note">{p.note}</p><span className="library-open-details">Open plant details <ChevronRight size={14}/></span></div></button>)}
   {hasQuery&&localCards.length===0&&<div className="dash-empty library-empty"><Flower2 size={26}/><h3>No matching flower found</h3><p>Try another flower name, Urdu name or botanical name.</p></div>}
   {!hasQuery&&localCards.length===0&&<div className="dash-empty">Search for a flower to explore the library.</div>}
  </div>
  {selectedPlant&&<div className="plant-detail-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setSelectedPlant(null);}}><section className="plant-detail-modal" role="dialog" aria-modal="true" aria-labelledby="plant-detail-title"><button type="button" className="plant-detail-close" onClick={()=>setSelectedPlant(null)} aria-label="Close plant details"><X size={20}/></button><PlantPhoto plant={selectedPlant} className="plant-detail-photo"/><div className="plant-detail-body"><span className="dash-eyebrow">MATE AI FLOWER GUIDE</span><h2 id="plant-detail-title">{selectedPlant.name}</h2><i>{selectedPlant.scientific}</i><p className="library-family">{selectedPlant.family||'Plant species'}{selectedPlant.aliases?` · Also known as ${selectedPlant.aliases}`:''}</p><div className="plant-detail-facts"><div><Sun size={18}/><b>Light</b><span>{selectedPlant.light||'Ask Mate AI for flower-specific guidance'}</span></div><div><Droplets size={18}/><b>Water</b><span>{selectedPlant.water||'Depends on species and growing conditions'}</span></div></div><p>{selectedPlant.note||'A global taxonomy record. Generate a climate-aware guide for this species.'}</p><p className="library-month-chip">Planting months in Punjab: {selectedPlant.plantingMonthNames.join(', ')}</p><div className="plant-detail-extra"><h3>Growing conditions & care</h3><div className="plant-detail-facts"><div><Sun size={18}/><b>Sunlight</b><span>{selectedPlant.light||'Species-specific guidance pending'}</span></div><div><Droplets size={18}/><b>Watering</b><span>{selectedPlant.water||'Check soil moisture and species needs'}</span></div><div><Leaf size={18}/><b>Soil & drainage</b><span>Use a fertile, well-draining mix suited to this plant; never leave roots waterlogged.</span></div><div><ThermometerSun size={18}/><b>Climate</b><span>Adjust planting time to your Punjab district and seasonal temperature.</span></div></div><button type="button" className="dash-primary-btn" disabled={detailLoading} onClick={async()=>{setDetailLoading(true);setDetailError('');try{const result=await invokeGardenmate({message:`Create a complete flower-library care profile and practical growing guide for ${selectedPlant.name} (${selectedPlant.scientific||'scientific name unknown'}) for a home gardener in Punjab, Pakistan. Include suitable season, propagation, soil and pH, pot size/spacing, sunlight, watering, fertilizer, temperature, humidity, pruning, common pests/diseases and safe remedies, beginner tips, and a week-by-week first 8 week plan. State assumptions and do not invent exact fertilizer doses.`,language:'roman'});if(!result?.reply)throw new Error(result?.error||'Guide could not be generated.');setDetailGuide(result.reply)}catch(e){setDetailError(e.message||'Could not load the full plant guide.')}finally{setDetailLoading(false)}}}>{detailLoading?'Preparing complete guide…':'Generate complete flower care guide'} <ChevronRight size={16}/></button>{detailError&&<div className="dash-error">{detailError}</div>}{detailGuide&&<div className="plant-ai-guide">{detailGuide}</div>}</div></div></section></div>}
  <p className="library-disclaimer">Flower photographs are retrieved from iNaturalist taxon records when available. The curated flower cards provide general starting guidance; care needs vary by cultivar, climate, season, pot size and soil.</p>
  <p className="library-attribution">Photo source: <a href="https://www.inaturalist.org/" target="_blank" rel="noreferrer">iNaturalist</a>.</p>
 </>;
}
function LanguageSelect({language,setLanguage}){return <label className="voice-language">Reply language<select value={language} onChange={e=>setLanguage(e.target.value)}>{languageOptions.map(x=><option value={x.value} key={x.value}>{x.label}</option>)}</select></label>}
function VoiceControls({voice,language,text}){const [speaking,setSpeaking]=useState(false);const [voiceMessage,setVoiceMessage]=useState('');async function say(){setVoiceMessage('');setSpeaking(true);try{await speakText(text,language,state=>{if(state==='speaking')setSpeaking(true)});}catch(e){setVoiceMessage(e.message||'Ayla voice could not start.')}finally{setSpeaking(false)}}function stopSpeaking(){window.speechSynthesis?.cancel();setSpeaking(false)}return <div className="voice-tools"><button type="button" className={voice.listening?'voice-btn listening':'voice-btn'} onClick={voice.listening?voice.stop:voice.start} title="Speak your question">{voice.listening?<MicOff size={16}/>:<Mic size={16}/>} {voice.listening?'Listening…':'Speak'}</button>{text&&<><button type="button" className="voice-btn ayla-listen-btn" onClick={say} disabled={speaking}><Volume2 size={16}/> {speaking?'Ayla is speaking…':'Listen to reply'}<span>Ayla</span></button>{speaking&&<button type="button" className="voice-btn" onClick={stopSpeaking}><VolumeX size={16}/> Stop voice</button>}</>}{voiceMessage&&<small className="ayla-voice-error">{voiceMessage}</small>}</div>}
async function findPlantPhoto(plantName) {
  try {
    const response = await fetch(`https://api.inaturalist.org/v1/taxa/autocomplete?q=${encodeURIComponent(plantName)}&rank=species,genus`);
    if (!response.ok) return '';
    const data = await response.json();
    const taxon = (data.results || []).find(item => item.default_photo?.medium_url) || data.results?.[0];
    return taxon?.default_photo?.medium_url || taxon?.default_photo?.url || '';
  } catch { return ''; }
}
function findPlantInPrompt(prompt) {
  const text = prompt.toLowerCase();
  return plantCatalog.find(plant => [plant.name, plant.aliases, plant.scientific].filter(Boolean).some(name => text.includes(name.toLowerCase()))) || null;
}
function GardenMate(){
 const {weather,weatherError,loading:weatherLoading,refresh:refreshWeather}=useLiveWeather();
 const [messages,setMessages]=useState([{role:'assistant',text:'Assalam-o-alaikum! Main Mate AI hoon. Aap Roman Urdu, Urdu ya English mein apne plant ke baare mein pooch sakte hain.'}]);const [input,setInput]=useState('');const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [language,setLanguage]=useState('roman');const voice=useVoiceInput(language,setInput);const endRef=useRef(null);
 useEffect(()=>{endRef.current?.scrollIntoView({behavior:'smooth',block:'end'});},[messages,busy]);
 async function send(e){e?.preventDefault();const prompt=input.trim();if(!prompt||busy)return;const next=[...messages,{role:'user',text:prompt}];setMessages(next);setInput('');setBusy(true);setError('');try{const weatherContext=weather?{location:weather.label,observedAt:weather.current?.time,timezone:weather.timezone,temperatureC:weather.current?.temperature_2m,feelsLikeC:weather.current?.apparent_temperature,humidityPercent:weather.current?.relative_humidity_2m,windKmh:weather.current?.wind_speed_10m,precipitationMm:weather.current?.precipitation,weatherCode:weather.current?.weather_code,forecast:(weather.daily?.time||[]).slice(0,7).map((date,i)=>({date,conditionCode:weather.daily.weather_code?.[i],maxC:weather.daily.temperature_2m_max?.[i],minC:weather.daily.temperature_2m_min?.[i],rainChancePercent:weather.daily.precipitation_probability_max?.[i]}))}:null;const data=await invokeGardenmate({message:prompt,language,history:messages.slice(-8),weather:weatherContext});const answer=data?.reply;if(!answer)throw new Error(data?.error||'The AI service returned an empty response.');const plant=findPlantInPrompt(prompt);const asksGrow=/grow|growing|plant|ugana|lagana|kasay.*(uga|lag)|kaise.*(uga|lag)|how.*(grow|plant)|cultivat/i.test(prompt);let imageUrl='';if(plant&&asksGrow)imageUrl=await findPlantPhoto(plant.scientific||plant.name);setMessages(m=>[...m,{role:'assistant',text:answer,imageUrl,plantName:plant?.name||''}]);}catch(err){setError(err.message||'Mate AI could not respond. Please try again.')}finally{setBusy(false)}}
 const lastReply=[...messages].reverse().find(m=>m.role==='assistant')?.text||'';
 return <><PageTitle eyebrow="YOUR GARDENING COMPANION" title="Mate AI" description="Chat or speak naturally in Roman Urdu, Urdu and English."/><div className="ai-weather-context"><div><span className="dash-eyebrow"><CloudSun size={14}/> LIVE WEATHER CONTEXT</span><b>{weather?`${Math.round(weather.current.temperature_2m)}°C · ${weather.label}`:weatherLoading?'Getting local weather…':'Weather unavailable'}</b><small>{weather?`${weatherLabel(weather.current.weather_code)} · ${weather.current.relative_humidity_2m}% humidity · Updated ${weather.current.time?.replace('T',' ')}`:weatherError||'Mate AI will not guess current weather.'}</small></div><button type="button" className="voice-btn" onClick={refreshWeather} disabled={weatherLoading}><RefreshCw size={14}/> Refresh</button></div><div className="ai-chat-card"><div className="ai-chat-head"><div className="ai-avatar"><Bot size={20}/></div><div><b>Mate AI</b><small><span/> Ayla – The Garden Companion · Secure AI service</small></div><span className="ai-tag">MULTILINGUAL AI</span></div><div className="ai-chat-settings"><LanguageSelect language={language} setLanguage={setLanguage}/><VoiceControls voice={voice} language={language} text={lastReply}/></div><div className="ai-chat-messages">{messages.map((m,i)=><div className={`chat-message ${m.role}`} key={i}><span>{m.role==='assistant'?<Sprout size={15}/>: 'YOU'}</span><p>{m.text}</p>{m.imageUrl&&<div className="chat-plant-image"><img src={m.imageUrl} alt={`${m.plantName||'Plant'} growing reference`}/><small>{m.plantName||'Plant'} · Reference photo</small></div>}</div>)}{busy&&<div className="chat-message assistant"><span><Sprout size={15}/></span><p className="typing-dots">Mate AI soch raha hai…</p></div>}<div ref={endRef}/></div>{(error||voice.voiceError)&&<div className="dash-error ai-error">{error||voice.voiceError}</div>}<form className="ai-chat-input" onSubmit={send}><input value={input} onChange={e=>setInput(e.target.value)} placeholder="Apna sawal likhein ya mic dabayein…" disabled={busy}/><button type="submit" disabled={busy||!input.trim()}><Send size={17}/></button></form><div className="ai-chat-foot">Weather context is attached to your questions when available. Forecasts can change; verify local conditions before watering or applying treatments. AI advice can be imperfect.</div></div></>;
}
function PlantDoctor(){
 const {user}=useAuth();
 const [file,setFile]=useState(null);const [preview,setPreview]=useState('');const [result,setResult]=useState('');const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [language,setLanguage]=useState('roman');const voice=useVoiceInput(language,setPromptFromVoice);const [prompt,setPrompt]=useState('');const [plants,setPlants]=useState([]);const [selectedPlantId,setSelectedPlantId]=useState('');const [savedReport,setSavedReport]=useState(false);
 function setPromptFromVoice(text){setPrompt(text);}
 useEffect(()=>{let active=true;(async()=>{const {data,error:loadError}=await supabase.from('garden_plants').select('id,name,species').order('name');if(active&&!loadError){setPlants(data||[]);}})();return()=>{active=false};},[user?.id]);
 function choose(f){if(!f)return;if(!['image/jpeg','image/png','image/webp'].includes(f.type)){setError('Please choose a JPG, PNG or WEBP image.');return}if(f.size>5*1024*1024){setError('Image must be smaller than 5 MB.');return}if(preview)URL.revokeObjectURL(preview);setFile(f);setPreview(URL.createObjectURL(f));setResult('');setSavedReport(false);setError('')}
 async function analyse(){if(!file)return;setBusy(true);setError('');setResult('');setSavedReport(false);try{const reader=new FileReader();const base64=await new Promise((resolve,reject)=>{reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(file)});const data=await invokeGardenmate({action:'diagnose',image:base64,mimeType:file.type,language,question:prompt});if(!data?.reply)throw new Error(data?.error||'No diagnosis was returned.');setResult(data.reply);if(selectedPlantId){const {error:saveError}=await supabase.from('plant_ai_analyses').insert({user_id:user.id,plant_id:selectedPlantId,question:prompt.trim()||null,language,report:data.reply,provider:data.provider||'unknown'});if(saveError)throw new Error(`Report mil gayi lekin selected flower ke saath save nahi hui: ${saveError.message}`);setSavedReport(true);}}catch(e){setError(e.message||'Plant analysis failed. Please try again.')}finally{setBusy(false)}}
 return <><PageTitle eyebrow="FLOWER HEALTH CHECK" title="Flower Doctor" description="Upload a clear plant picture, ask a question by voice, and receive a report in your chosen language."/><div className="doctor-panel"><div className="doctor-upload"><div className="doctor-upload-heading"><span className="dash-eyebrow">01 / ADD A PHOTO</span><h3>Show us your flower</h3><p>Take a fresh picture in natural light, focusing on affected leaves.</p></div><input id="plant-photo" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={e=>choose(e.target.files?.[0])} hidden/><label htmlFor="plant-photo" className="doctor-dropzone">{preview?<img src={preview} alt="Selected plant"/>:<><span><ImagePlus size={27}/></span><b>Upload or take a flower photo</b><small>Browse device or use camera · JPG, PNG, WEBP · max 5 MB</small></>}</label>{preview&&<button type="button" className="doctor-remove-photo" onClick={()=>{setFile(null);setPreview('');setResult('')}}>Remove / change photo</button>}<label className="doctor-question-label">Save report to My Garden flower<select className="tool-input" value={selectedPlantId} onChange={e=>setSelectedPlantId(e.target.value)}><option value="">Choose a flower to link this report</option>{plants.map(p=><option key={p.id} value={p.id}>{p.name}{p.species?` · ${p.species}`:''}</option>)}</select></label><label className="doctor-question-label">What have you noticed? (optional)<textarea value={prompt} onChange={e=>setPrompt(e.target.value)} placeholder="e.g. Leaves are turning yellow / Pattay peelay ho rahay hain…" rows={3}/></label><div className="doctor-voice-row"><LanguageSelect language={language} setLanguage={setLanguage}/><VoiceControls voice={voice} language={language} text={result}/></div>{voice.voiceError&&<div className="dash-error">{voice.voiceError}</div>}<button className="dash-primary-btn doctor-analyse-btn" disabled={!file||busy} onClick={analyse}>{busy?'Analysing your plant…':'Analyse flower photo'} <ScanSearch size={16}/></button><p className="doctor-privacy">Your image is sent to the configured AI function for analysis. AI observations are not a confirmed laboratory diagnosis.</p></div><div className="doctor-result"><div className="doctor-report-head"><span className="dash-eyebrow">02 / FLOWER HEALTH REPORT</span><span className="doctor-report-badge"><Sprout size={13}/> GREENMATE AI</span></div>{busy?<div className="dash-empty"><LoaderCircle className="spin"/><h3>Examining your plant…</h3><p>Checking visible symptoms and preparing care suggestions.</p></div>:result?<><div className="doctor-result-text">{result}</div><div className="doctor-result-actions"><button type="button" className="voice-btn" onClick={async()=>{try{await speakText(result,language)}catch(e){setError(e.message)}}}><Volume2 size={16}/> Listen to report</button><button type="button" className="voice-btn" onClick={()=>{setFile(null);setPreview('');setPrompt('');setResult('')}}><RefreshCw size={15}/> New check</button></div></>:<div className="doctor-placeholder"><ScanSearch size={38}/><h3>Your plant report will appear here.</h3><p>Upload a photo and press Analyse. The report will follow your selected language.</p><div className="doctor-steps"><span>01 · Visible symptoms</span><span>02 · Possible causes</span><span>03 · Safe care steps</span></div></div>}{error&&<div className="dash-error">{error}</div>}</div></div></>;
}
export default function Dashboard(){return <Shell><Routes><Route index element={<Overview/>}/><Route path="garden" element={<Garden/>}/><Route path="flower-studio" element={<FlowerStudio/>}/><Route path="autopilot" element={<Autopilot/>}/><Route path="library" element={<Library/>}/><Route path="gardenmate" element={<GardenMate/>}/><Route path="doctor" element={<PlantDoctor/>}/><Route path="flower-designer" element={<FlowerDesigner/>}/><Route path="soil-advisor" element={<SoilAdvisor/>}/><Route path="reminders" element={<CareReminders/>}/><Route path="profile" element={<ProfilePage/>}/><Route path="life-cycle" element={<Navigate to="/dashboard/flower-studio" replace/>}/><Route path="plant-studio" element={<Navigate to="/dashboard/flower-studio" replace/>}/><Route path="designer" element={<Navigate to="/dashboard/flower-designer" replace/>}/><Route path="seasonal-calendar" element={<Navigate to="/dashboard/library" replace/>}/><Route path="*" element={<Navigate to="/dashboard" replace/>}/></Routes></Shell>}
