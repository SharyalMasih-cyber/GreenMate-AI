import { useEffect, useMemo, useState } from 'react';
import { Camera, Sprout, Ruler, Leaf, CalendarDays, Image as ImageIcon, Plus, LoaderCircle, Trash2, ChevronDown, ChevronUp, Flower2, Apple, CircleCheck, Info } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { createFileId } from '../../utils/fileId';
import { generateGardenImage } from '../../services/gardenImageDesigner';


const STAGES = [
  { key:'seed', label:'Seed / Cutting', short:'Seed', icon:Sprout, detail:'Starting point: sowing a seed or planting a cutting.' },
  { key:'germination', label:'Germination', short:'Sprout', icon:Sprout, detail:'The seed begins to sprout. Keep the growing medium appropriately moist.' },
  { key:'seedling', label:'Seedling', short:'Seedling', icon:Leaf, detail:'Young roots and leaves are developing. Protect from harsh conditions.' },
  { key:'vegetative', label:'Vegetative Growth', short:'Growth', icon:Leaf, detail:'Leaves, stems and roots develop. Track height and leaf count.' },
  { key:'budding', label:'Budding', short:'Buds', icon:Flower2, detail:'Flower buds may appear. Observe the plant and avoid sudden care changes.' },
  { key:'flowering', label:'Flowering', short:'Flowers', icon:Flower2, detail:'Flowers open. Record flowering dates and monitor water consistency.' },
  { key:'fruiting', label:'Fruiting', short:'Fruit', icon:Apple, detail:'Fruit or seed pods develop where relevant to this plant.' },
  { key:'mature', label:'Mature / Harvest', short:'Mature', icon:CircleCheck, detail:'The plant reaches maturity. Record harvest or mature-plant condition.' },
];
const STAGE_INDEX = Object.fromEntries(STAGES.map((s,i)=>[s.key,i]));
const BUCKET = 'greenmate-plant-images';
const GROWTH_BUCKET = 'greenmate-growth-images';
const VISUAL_MILESTONES = [
  { day: 1, title: 'Starting point', caption: 'Seed, cutting or newly planted flower' },
  { day: 3, title: 'First changes', caption: 'Early settling and initial root activity' },
  { day: 7, title: 'Early growth', caption: 'First visible signs of establishment' },
  { day: 15, title: 'Young plant', caption: 'New leaves and developing stems' },
  { day: 30, title: 'Vegetative growth', caption: 'More foliage and stronger structure' },
  { day: 45, title: 'Bud development', caption: 'Bud formation where relevant to this flower' },
  { day: 60, title: 'Flowering stage', caption: 'Flower development according to the species' },
  { day: 90, title: 'Mature stage', caption: 'Mature appearance; timing varies by species' },
];

function dateLabel(value) {
  if (!value) return 'Date not set';
  return new Date(`${value}T12:00:00`).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'});
}
function localDate() {
  const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

async function referencePhotoPayload(url) {
  if(!url)return {};
  const response=await fetch(url);
  if(!response.ok)throw new Error('Could not read the saved My Garden photo. Please check its storage access and try again.');
  const source=await createImageBitmap(await response.blob());
  const scale=Math.min(1,768/Math.max(source.width,source.height));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(source.width*scale));
  canvas.height=Math.max(1,Math.round(source.height*scale));
  canvas.getContext('2d').drawImage(source,0,0,canvas.width,canvas.height);
  source.close();
  const compressed=await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('Could not prepare the saved flower photo.')),'image/jpeg',0.78));
  if(compressed.size>1_800_000)throw new Error('Saved flower photo is too large to use as an AI reference. Upload a smaller photo in My Garden.');
  const base64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]||'');reader.onerror=()=>reject(new Error('Could not encode the saved flower photo.'));reader.readAsDataURL(compressed);});
  return {imageBase64:base64,mimeType:'image/jpeg'};
}

export default function PlantLifeCycle() {
  const [plants,setPlants]=useState([]);
  const [selectedId,setSelectedId]=useState('');
  const [logs,setLogs]=useState([]);
  const [visualImages,setVisualImages]=useState([]);
  const [visualBusyDay,setVisualBusyDay]=useState(null);
  const [visualError,setVisualError]=useState('');
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [expanded,setExpanded]=useState(true);
  const [stage,setStage]=useState('seed');
  const [recordDate,setRecordDate]=useState(localDate());
  const [height,setHeight]=useState('');
  const [leaves,setLeaves]=useState('');
  const [notes,setNotes]=useState('');
  const [photo,setPhoto]=useState(null);
  const [preview,setPreview]=useState('');

  const selected=plants.find(p=>p.id===selectedId)||null;
  const latest=logs[0]||null;
  const currentStage=latest?.stage||'seed';
  const currentIndex=STAGE_INDEX[currentStage]??0;
  const progress=Math.round((currentIndex/(STAGES.length-1))*100);
  const nextStage=STAGES[Math.min(currentIndex+1,STAGES.length-1)];
  const measurements=[...logs].filter(item=>item.height_cm!==null&&item.height_cm!==undefined).reverse();
  const firstPhoto=[...logs].reverse().find(item=>item.image_url)||null;
  const latestPhoto=logs.find(item=>item.image_url)||null;
  const firstMeasured=[...logs].reverse().find(item=>item.height_cm!==null&&item.height_cm!==undefined)||null;
  const latestMeasured=logs.find(item=>item.height_cm!==null&&item.height_cm!==undefined)||null;
  const heightGain=firstMeasured&&latestMeasured?Number(latestMeasured.height_cm)-Number(firstMeasured.height_cm):null;
  const maxHeight=Math.max(1,...measurements.map(item=>Number(item.height_cm)));
  const chartPoints=measurements.map((item,index)=>`${measurements.length<2?10:10+(index/(measurements.length-1))*280},${92-(Number(item.height_cm)/maxHeight)*78}`).join(' ');

  async function loadPlants() {
    setLoading(true); setError('');
    const {data,error:err}=await supabase.from('garden_plants').select('id,name,species,image_url,created_at,age_value,age_unit,planted_on').order('created_at',{ascending:false});
    if(err){setError(`Could not load your plants: ${err.message}`);setPlants([]);}
    else {setPlants(data||[]); if(!selectedId&&data?.length)setSelectedId(data[0].id); else if(selectedId&&!data?.some(p=>p.id===selectedId))setSelectedId(data?.[0]?.id||'');}
    setLoading(false);
  }
  async function loadLogs(id) {
    if(!id){setLogs([]);return;}
    const {data,error:err}=await supabase.from('plant_growth_logs').select('*').eq('plant_id',id).order('recorded_on',{ascending:false}).order('created_at',{ascending:false});
    if(err){setError(`Growth history is not ready. Run the Plant Life Cycle SQL migration. Details: ${err.message}`);setLogs([]);return;}
    setLogs(data||[]);
    setStage(data?.[0]?.stage||'seed');
  }
  useEffect(()=>{loadPlants();},[]);
  useEffect(()=>{loadLogs(selectedId);loadVisualImages(selectedId);},[selectedId]);
  useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview);},[preview]);

  function pickPhoto(file) {
    if(!file)return;
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)){setError('Choose a JPG, PNG or WEBP photo.');return;}
    if(file.size>5*1024*1024){setError('Photo must be smaller than 5 MB.');return;}
    if(preview)URL.revokeObjectURL(preview);
    setPhoto(file);setPreview(URL.createObjectURL(file));setError('');
  }
  async function saveRecord(e) {
    e.preventDefault();
    if(!selected){setError('Add a plant in My Garden first.');return;}
    setSaving(true);setError('');setNotice('');
    let uploadedPath='';
    try {
      const {data:{user}}=await supabase.auth.getUser();
      if(!user)throw new Error('Your session expired. Please sign in again.');
      let imageUrl=null;
      if(photo){
        const ext=photo.type==='image/png'?'png':photo.type==='image/webp'?'webp':'jpg';
        uploadedPath=`${user.id}/${createFileId()}.${ext}`;
        const {error:uploadError}=await supabase.storage.from(BUCKET).upload(uploadedPath,photo,{cacheControl:'3600',upsert:false,contentType:photo.type});
        if(uploadError)throw new Error(`Photo upload failed: ${uploadError.message}. Check the plant photo storage setup.`);
        imageUrl=supabase.storage.from(BUCKET).getPublicUrl(uploadedPath).data.publicUrl;
      }
      const {error:insertError}=await supabase.from('plant_growth_logs').insert({
        plant_id:selected.id, user_id:user.id, stage, recorded_on:recordDate,
        height_cm:height===''?null:Number(height), leaf_count:leaves===''?null:Number(leaves),
        notes:notes.trim()||null, image_url:imageUrl
      });
      if(insertError)throw new Error(insertError.message);
      setHeight('');setLeaves('');setNotes('');setPhoto(null);if(preview)URL.revokeObjectURL(preview);setPreview('');
      await loadLogs(selected.id);setNotice('Growth milestone saved with your plant photo and measurements.');
    } catch(err) {
      if(uploadedPath)await supabase.storage.from(BUCKET).remove([uploadedPath]);
      setError(err.message||'Could not save this growth record.');
    } finally {setSaving(false);}
  }

  async function loadVisualImages(id) {
    if(!id){setVisualImages([]);return;}
    const {data,error:err}=await supabase.from('plant_growth_images').select('id,plant_id,stage_day,stage_label,image_url,prompt,created_at').eq('plant_id',id).order('stage_day',{ascending:true}).order('created_at',{ascending:false});
    if(err){setVisualImages([]);setVisualError(`Visual Growth Guide database is not ready. Run the Flower Studio database setup. ${err.message}`);return;}
    const latestByDay=new Map();
    for(const item of (data||[])){if(!latestByDay.has(item.stage_day))latestByDay.set(item.stage_day,item);}
    setVisualImages([...latestByDay.values()]);setVisualError('');
  }

  async function generateVisualMilestone(day) {
    if(!selected)return;
    setVisualBusyDay(day);setVisualError('');setNotice('');
    let uploadedPath='';
    try {
      const prompt=`Create one photorealistic botanical growth-stage image of ${selected.name} (${selected.species||'species not confirmed'}), a home-grown flower in Punjab, Pakistan. Show a plausible individual ${selected.name} plant around day ${day} after planting. This is one panel only, with a single plant, natural daylight, realistic leaves, stem and flower development appropriate to this species, neutral simple garden or pot background, consistent front three-quarter camera view. The flower colour and leaf shape should be botanically plausible for ${selected.name}. This is an illustrative concept, not a guaranteed timeline or a photo of the user's actual plant. Do not add text, dates, labels, watermark, collage or multiple panels.`;
      const reference=await referencePhotoPayload(selected.image_url);
      const {data:sessionData}=await supabase.auth.getSession();
      const result=await generateGardenImage({prompt,...reference},sessionData?.session?.access_token);
      if(!result?.imageBase64)throw new Error('Image service returned no image.');
      const bytes=Uint8Array.from(atob(result.imageBase64),(c)=>c.charCodeAt(0));
      const blob=new Blob([bytes],{type:result.imageMimeType||'image/png'});
      const {data:auth}=await supabase.auth.getUser();
      if(!auth?.user)throw new Error('Please sign in again.');
      uploadedPath=`${auth.user.id}/${selected.id}/${day}-${createFileId()}.png`;
      const {error:uploadError}=await supabase.storage.from(GROWTH_BUCKET).upload(uploadedPath,blob,{contentType:'image/png',cacheControl:'3600',upsert:false});
      if(uploadError)throw new Error(`Could not save generated image. Check the Flower Studio storage setup. ${uploadError.message}`);
      const imageUrl=supabase.storage.from(GROWTH_BUCKET).getPublicUrl(uploadedPath).data.publicUrl;
      const milestone=VISUAL_MILESTONES.find(item=>item.day===day);
      const {error:insertError}=await supabase.from('plant_growth_images').insert({user_id:auth.user.id,plant_id:selected.id,stage_day:day,stage_label:`Day ${day} · ${milestone?.title||'Growth stage'}`,image_url:imageUrl,prompt});
      if(insertError)throw new Error(`Image uploaded but could not be linked to this plant: ${insertError.message}`);
      await loadVisualImages(selected.id);setNotice(`${selected.name}: Day ${day} growth illustration generated and saved.`);
    } catch(err) {
      if(uploadedPath)await supabase.storage.from(GROWTH_BUCKET).remove([uploadedPath]);
      setVisualError(err.message||'Could not generate this growth-stage image.');
    } finally {setVisualBusyDay(null);}
  }

  async function deleteLog(log) {
    if(!window.confirm('Delete this growth record?'))return;
    const {error:err}=await supabase.from('plant_growth_logs').delete().eq('id',log.id);
    if(err){setError(err.message);return;}
    if(log.image_url){const marker=`/${BUCKET}/`;const path=log.image_url.split(marker)[1];if(path)await supabase.storage.from(BUCKET).remove([decodeURIComponent(path)]);}
    await loadLogs(selectedId);setNotice('Growth record deleted.');
  }

  const plantAge=useMemo(()=>{
    if(!selected?.created_at)return '—';
    const unitDays={days:1,weeks:7,months:30.4375,years:365.25};
    const elapsedStart=selected.planted_on?new Date(`${selected.planted_on}T12:00:00`):new Date(selected.created_at);
    const elapsed=Math.max(0,(Date.now()-elapsedStart.getTime())/86400000);
    const entered=selected.planted_on?0:Math.max(0,Number(selected.age_value||0)*(unitDays[selected.age_unit]||30.4375));
    const days=Math.floor(entered+elapsed);
    return `${days} day${days===1?'':'s'} estimated age`;
  },[selected?.created_at,selected?.age_value,selected?.age_unit,selected?.planted_on,logs.length]);

  return <div className="plc-page">
    <div className="plc-heading"><div><span className="plc-eyebrow"><Sprout size={15}/> GREENMATE PLANT INTELLIGENCE</span><h1>Flower Studio · Growth Journal</h1><p>Follow your plant from its first seed or cutting to flowering, fruiting and maturity — with real photos and measurements from your garden.</p></div><div className="plc-heading-mark"><Sprout size={30}/><span>GROWTH<br/>JOURNAL</span></div></div>
    {error&&<div className="plc-alert error">{error}</div>}{notice&&<div className="plc-alert success">{notice}</div>}
    {loading?<div className="plc-empty"><LoaderCircle className="plc-spin"/> Loading your garden…</div>:plants.length===0?<div className="plc-empty"><Sprout size={34}/><h3>Your growth journey starts with one plant</h3><p>Add a plant and its starting photo in My Garden, then return here to record every life-cycle milestone.</p></div>:<>
      <section className="plc-selector-panel">
        <label htmlFor="plc-plant-select">SELECT A PLANT</label>
        <select id="plc-plant-select" value={selectedId} onChange={e=>setSelectedId(e.target.value)}>{plants.map(p=><option key={p.id} value={p.id}>{p.name}{p.species?` · ${p.species}`:''}</option>)}</select>
        {selected&&<div className="plc-selected-plant">{selected.image_url?<img src={selected.image_url} alt={selected.name}/>:<div className="plc-no-photo"><ImageIcon/></div>}<div><b>{selected.name}</b><span>{selected.species||'Species not specified'}</span><small>{plantAge}</small></div></div>}
      </section>
      {selected&&<><section className="plc-progress-card">
        <div className="plc-progress-top"><div><span className="plc-eyebrow">YOUR PLANT'S JOURNEY</span><h2>{STAGES[currentIndex].label}</h2><p>{STAGES[currentIndex].detail}</p></div><div className="plc-progress-number"><strong>{progress}%</strong><span>stage progress</span></div></div>
        <div className="plc-progress-track"><span style={{width:`${progress}%`}}/></div>
        <div className="plc-stage-track">{STAGES.map((s,i)=>{const Icon=s.icon;return <div className={`plc-stage ${i<currentIndex?'done':''} ${i===currentIndex?'active':''}`} key={s.key}><span className="plc-stage-icon"><Icon size={17}/></span><small>{s.short}</small></div>})}</div>
        <div className="plc-next-step"><Info size={17}/><span><b>Next milestone:</b> {currentIndex===STAGES.length-1?'Your plant is at the final tracked stage. Keep recording seasonal changes.':nextStage.label+' — '+nextStage.detail}</span></div>
      </section>
      {firstPhoto&&latestPhoto&&firstPhoto.id!==latestPhoto.id&&<section className="plc-photo-compare"><div className="plc-compare-heading"><span className="plc-eyebrow">REAL PLANT PROGRESS</span><h2>Then & now comparison</h2><p>Compare the earliest and latest photos you have uploaded for this plant.</p></div><div className="plc-compare-images"><figure><img src={firstPhoto.image_url} alt={`${selected.name} earliest growth photo`}/><figcaption><b>First photo</b><span>{dateLabel(firstPhoto.recorded_on)} · {STAGES[STAGE_INDEX[firstPhoto.stage]??0].label}</span></figcaption></figure><figure><img src={latestPhoto.image_url} alt={`${selected.name} latest growth photo`}/><figcaption><b>Latest photo</b><span>{dateLabel(latestPhoto.recorded_on)} · {STAGES[STAGE_INDEX[latestPhoto.stage]??0].label}</span></figcaption></figure></div>{heightGain!==null&&<div className="plc-compare-gain"><Ruler size={16}/><span>Recorded height change: <b>{heightGain>0?'+':''}{heightGain.toFixed(1)} cm</b></span></div>}</section>}
      {measurements.length>=2&&<section className="plc-growth-chart"><div><span className="plc-eyebrow">MEASURED PROGRESS</span><h2>Height growth trend</h2><p>Based on the measurements you have entered.</p></div><svg viewBox="0 0 300 110" role="img" aria-label="Plant height growth trend"><line x1="10" y1="94" x2="290" y2="94" stroke="#dfe8da" strokeWidth="1"/><polyline points={chartPoints} fill="none" stroke="#5e8958" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>{measurements.map((item,index)=><circle key={item.id} cx={measurements.length<2?10:10+(index/(measurements.length-1))*280} cy={92-(Number(item.height_cm)/maxHeight)*78} r="3.5" fill="#315f43"/> )}</svg><div className="plc-chart-values"><span>First: {measurements[0].height_cm} cm</span><b>Latest: {measurements[measurements.length-1].height_cm} cm</b></div></section>}
      <div className="plc-columns">
        <section className="plc-record-card">
          <div className="plc-card-heading"><div><span className="plc-eyebrow">ADD A MILESTONE</span><h2>Record growth update</h2></div><Camera size={21}/></div>
          <form onSubmit={saveRecord}>
            <label>Life-cycle stage<select value={stage} onChange={e=>setStage(e.target.value)}>{STAGES.map(s=><option key={s.key} value={s.key}>{s.label}</option>)}</select></label>
            <label>Record date<input type="date" value={recordDate} max={localDate()} onChange={e=>setRecordDate(e.target.value)} required/></label>
            <div className="plc-measure-grid"><label>Height (cm)<input type="number" min="0" max="100000" step="0.1" value={height} onChange={e=>setHeight(e.target.value)} placeholder="e.g. 12.5"/></label><label>Leaf count<input type="number" min="0" max="100000" step="1" value={leaves} onChange={e=>setLeaves(e.target.value)} placeholder="e.g. 8"/></label></div>
            <label>Growth notes<textarea rows="3" maxLength="1000" value={notes} onChange={e=>setNotes(e.target.value)} placeholder="New leaves, buds, colour changes, care actions…"/></label>
            <div className="plc-photo-field"><span>Progress photo (recommended)</span><label className="plc-photo-button"><Camera size={17}/> {photo?'Change photo':'Upload plant photo'}<input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e=>pickPhoto(e.target.files?.[0])}/></label>{preview&&<div className="plc-photo-preview"><img src={preview} alt="Growth update preview"/><button type="button" onClick={()=>{setPhoto(null);URL.revokeObjectURL(preview);setPreview('')}}>Remove</button></div>}</div>
            <button className="plc-submit" disabled={saving}>{saving?<><LoaderCircle className="plc-spin"/> Saving record…</>:<><Plus size={17}/> Save growth milestone</>}</button>
          </form>
        </section>
        <section className="plc-history-card">
          <div className="plc-card-heading"><div><span className="plc-eyebrow">START TO END · VISUAL RECORD</span><h2>Growth timeline</h2></div><button className="plc-collapse" onClick={()=>setExpanded(v=>!v)} aria-label="Toggle timeline">{expanded?<ChevronUp/>:<ChevronDown/>}</button></div>
          {expanded&&<div className="plc-timeline">{logs.length===0?<div className="plc-timeline-empty"><ImageIcon size={26}/><b>No milestones recorded yet</b><span>Save your first stage above. Add a photo at each stage to build a start-to-end visual story.</span></div>:logs.map(log=>{const item=STAGES[STAGE_INDEX[log.stage]??0];const Icon=item.icon;return <article className="plc-log" key={log.id}><div className="plc-log-marker"><Icon size={16}/></div><div className="plc-log-body"><div className="plc-log-meta"><b>{item.label}</b><time>{dateLabel(log.recorded_on)}</time></div>{log.image_url&&<img className="plc-log-photo" src={log.image_url} alt={`${selected.name} at ${item.label}`}/>}<div className="plc-log-stats">{log.height_cm!=null&&<span><Ruler size={13}/>{log.height_cm} cm</span>}{log.leaf_count!=null&&<span><Leaf size={13}/>{log.leaf_count} leaves</span>}</div>{log.notes&&<p>{log.notes}</p>}<button className="plc-delete" onClick={()=>deleteLog(log)}><Trash2 size={13}/> Delete record</button></div></article>})}</div>}
        </section>
      </div>
      <section className="plc-guide-card plc-personal-guide"><div className="plc-guide-title"><div><span className="plc-eyebrow">VISUAL GROWTH GUIDE · {selected.name.toUpperCase()}</span><h2>{selected.name}: From start to maturity</h2><p>Each picture below is generated for the flower selected from My Garden and saved to its own growth gallery. Generate the missing milestones one by one. The day labels are visual reference points, not a promise that every flower reaches each stage on that exact day.</p></div></div>{visualError&&<div className="plc-alert error">{visualError}</div>}<div className="plc-guide-grid">{VISUAL_MILESTONES.map((milestone)=>{const image=visualImages.find(item=>Number(item.stage_day)===milestone.day);const busy=visualBusyDay===milestone.day;return <article className={`plc-guide-stage plc-personal-stage ${image?'reached':''}`} key={milestone.day}><div className="plc-guide-number">DAY {milestone.day}</div>{image?<img className="plc-guide-photo" src={image.image_url} alt={`${selected.name} visual growth concept at day ${milestone.day}`} loading="lazy"/>:<div className="plc-guide-placeholder"><Sprout size={30}/><span>{selected.name}</span><small>Image not generated yet</small></div>}<b>{milestone.title}</b><p>{milestone.caption}</p>{image&&<small className="plc-guide-saved">Saved · {dateLabel(image.created_at.slice(0,10))}</small>}<button type="button" className="plc-guide-generate" disabled={visualBusyDay!==null} onClick={()=>generateVisualMilestone(milestone.day)}>{busy?<><LoaderCircle className="plc-spin" size={13}/> Generating…</>:image?'Regenerate image':'Generate this stage'}</button></article>})}</div><p className="plc-guide-note">AI-generated pictures are illustrative concepts. The AI cannot guarantee the same exact plant identity, growth speed, flower count or final appearance in every image. Upload real dated photos in “Record growth update” to compare actual progress.</p></section>
      <p className="plc-disclaimer">Growth percentage represents the selected milestone position in this general life-cycle guide, not a biological measurement or AI-verified prediction. Use dated photos and measurements to compare actual growth over time.</p>
      </>}
    </>}
  </div>;
}
