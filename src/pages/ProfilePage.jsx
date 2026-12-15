import { useEffect, useState } from 'react';
import { Camera, MapPin, Save, LocateFixed, UserRound, Sprout, LoaderCircle, LogOut } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { punjabDistricts } from '../data/punjabDistricts';

export default function ProfilePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ full_name:'', garden_name:'', province:'Punjab', district:'', city:'', location_text:'' });
  const [avatarUrl,setAvatarUrl]=useState('');
  const [avatarFile,setAvatarFile]=useState(null);
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [message,setMessage]=useState('');
  const [error,setError]=useState('');
  const [coords,setCoords]=useState({latitude:null,longitude:null});

  useEffect(()=>{ let active=true; (async()=>{
    const {data,error}=await supabase.from('profiles').select('*').eq('id',user.id).maybeSingle();
    if(!active)return;
    if(error){setError(error.message);setLoading(false);return;}
    if(data){
      setForm({full_name:data.full_name||user.user_metadata?.full_name||'',garden_name:data.garden_name||'',province:data.province||'Punjab',district:data.district||user.user_metadata?.district||'',city:data.city||'',location_text:data.location_text||''});
      setAvatarUrl(data.avatar_url||'');
      setCoords({latitude:data.latitude??null,longitude:data.longitude??null});
    } else setForm(v=>({...v,full_name:user.user_metadata?.full_name||'',district:user.user_metadata?.district||''}));
    setLoading(false);
  })(); return()=>{active=false};},[user]);
  function update(key,value){setForm(v=>({...v,[key]:value}));}
  async function logout(){ await supabase.auth.signOut(); navigate('/login',{replace:true}); }
  function useCurrentLocation(){
    setError('');setMessage('');
    if(!navigator.geolocation){setMessage('GPS is unavailable in this browser. Your manually entered city and area can still be saved and used for local weather.');return;}
    navigator.geolocation.getCurrentPosition(pos=>{
      setCoords({latitude:pos.coords.latitude,longitude:pos.coords.longitude});
      setMessage('GPS location captured. Save your profile to keep it.');
    },(geoError)=>{
      const reason=geoError?.code===1?'Location permission was denied.':'GPS could not be read right now.';
      setMessage(`${reason} Your manually entered city and area will still be saved and used for local weather.`);
    },{enableHighAccuracy:false,timeout:12000,maximumAge:300000});
  }
  async function save(event){
    event.preventDefault();setError('');setMessage('');
    if(!form.full_name.trim()||!form.garden_name.trim()||!form.city.trim()||!form.district){setError('Please complete your name, garden name, district and city.');return;}
    if(!punjabDistricts.includes(form.district)){setError('GREENMATE AI is currently available only in Punjab, Pakistan.');return;}
    setSaving(true);
    try{
      let nextAvatar=avatarUrl;
      if(avatarFile){
        const ext=(avatarFile.name.split('.').pop()||'jpg').toLowerCase().replace(/[^a-z0-9]/g,'')||'jpg';
        const path=`${user.id}/profile-${Date.now()}.${ext}`;
        const {error:uploadError}=await supabase.storage.from('greenmate-avatars').upload(path,avatarFile,{upsert:true,contentType:avatarFile.type||'image/jpeg'});
        if(uploadError)throw uploadError;
        const {data}=supabase.storage.from('greenmate-avatars').getPublicUrl(path);
        nextAvatar=data.publicUrl;
      }
      const payload={id:user.id,full_name:form.full_name.trim(),garden_name:form.garden_name.trim(),province:'Punjab',district:form.district,city:form.city.trim(),location_text:form.location_text.trim()||null,latitude:coords.latitude,longitude:coords.longitude,avatar_url:nextAvatar||null,updated_at:new Date().toISOString()};
      const {error:saveError}=await supabase.from('profiles').update(payload).eq('id',user.id);
      if(saveError)throw saveError;
      setAvatarUrl(nextAvatar);setAvatarFile(null);window.dispatchEvent(new Event('greenmate-profile-updated'));setMessage('Your profile has been saved successfully.');
    }catch(e){setError(e.message||'Could not save profile.');}
    finally{setSaving(false);}
  }
  if(loading)return <div className="profile-loading"><LoaderCircle className="spin"/> Loading your profile…</div>;
  return <section className="profile-page">
    <div className="dash-page-title"><div><span>YOUR ACCOUNT</span><h1>Garden profile</h1><p>Make this space yours. Your details stay linked to your account.</p></div><button type="button" className="profile-logout" onClick={logout}><LogOut size={16}/> Sign out</button></div>
    <form className="profile-card" onSubmit={save}>
      <div className="profile-avatar-row">
        <div className="profile-avatar-large">{avatarUrl?<img src={avatarUrl} alt="Profile"/>:<UserRound size={38}/>}</div>
        <div className="profile-avatar-copy"><b>Your profile photo</b><small>JPG, PNG or WEBP · up to 5 MB</small><label className="profile-upload"><Camera size={15}/> Choose photo<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{const f=e.target.files?.[0];if(f){if(f.size>5*1024*1024){setError('Image must be smaller than 5 MB.');return;}setAvatarFile(f);setAvatarUrl(URL.createObjectURL(f));setError('');}}}/></label></div>
      </div>
      <div className="profile-fields">
        <label>Full name<input value={form.full_name} onChange={e=>update('full_name',e.target.value)} required maxLength={80}/></label>
        <label>Garden name<input value={form.garden_name} onChange={e=>update('garden_name',e.target.value)} placeholder="e.g. My Green Paradise" required maxLength={80}/></label>
        <label>Country<input value="Pakistan" readOnly/></label>
        <label>Province<input value="Punjab" readOnly/></label>
        <label>District<select value={form.district} onChange={e=>update('district',e.target.value)} required><option value="">Select Punjab district</option>{punjabDistricts.map(d=><option key={d}>{d}</option>)}</select></label>
        <label>City / Town<input value={form.city} onChange={e=>update('city',e.target.value)} placeholder="Your city" required maxLength={80}/></label>
        <label className="profile-field-wide">Area / address (optional)<input value={form.location_text} onChange={e=>update('location_text',e.target.value)} placeholder="Neighbourhood or nearby area"/></label>
      </div>
      <div className="profile-location"><div><b><MapPin size={16}/> Location coordinates</b><small>{coords.latitude!=null?`GPS coordinates: ${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`:form.city.trim()?`Manual location: ${[form.city,form.district,form.location_text].filter(Boolean).join(', ')} · GPS not required`:'Add your city and area below; GPS is optional.'}</small></div><button type="button" onClick={useCurrentLocation}><LocateFixed size={15}/> Use my location</button></div>
      {error&&<div className="profile-message error">{error}</div>}{message&&<div className="profile-message success">{message}</div>}
      <div className="profile-actions"><span><Sprout size={15}/> Punjab, Pakistan gardening community</span><button type="submit" disabled={saving}>{saving?<LoaderCircle className="spin" size={16}/>:<Save size={16}/>} {saving?'Saving…':'Save profile'}</button></div>
    </form>
  </section>;
}
