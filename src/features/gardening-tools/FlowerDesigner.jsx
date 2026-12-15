import { useEffect, useRef, useState } from 'react';
import { Download, Flower2, ImagePlus, LoaderCircle, Palette, Sparkles, Upload, X, Trees, Camera, Lightbulb } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { generateGardenImage } from '../../services/gardenImageDesigner';
import { invokeGardenmate } from '../../services/gardenmate';
import { createFileId } from '../../utils/fileId';

const FLOWERS = ['Rose', 'Marigold', 'Petunia', 'Zinnia', 'Gerbera', 'Chrysanthemum', 'Jasmine', 'Dahlia', 'Tulip', 'Mixed seasonal flowers'];
const PALETTES = ['Soft pink and white', 'Red and cream', 'Yellow and orange', 'Purple and lavender', 'Pastel mix', 'Bright multicolour', 'White and green'];
const STYLES = ['Elegant bouquet', 'Modern floral centerpiece', 'Traditional Pakistani arrangement', 'Balcony pot combination', 'Wedding table arrangement', 'Minimalist vase arrangement'];
const OCCASIONS = ['Everyday home decor', 'Wedding', 'Birthday', 'Eid celebration', 'Gift arrangement', 'Outdoor event'];


function renderGardenReport(report) {
  const lines = String(report || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const blocks = [];
  let listItems = [];
  const flushList = () => {
    if (listItems.length) { blocks.push({ type: 'list', items: listItems }); listItems = []; }
  };
  const inlineText = (value) => value.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).map((part, index) => {
    if ((part.startsWith('**') && part.endsWith('**')) || (part.startsWith('*') && part.endsWith('*'))) {
      const trim = part.startsWith('**') ? 2 : 1;
      return <strong key={index}>{part.slice(trim, -trim)}</strong>;
    }
    return part;
  });
  lines.forEach((line, index) => {
    const heading = line.match(/^#{1,4}\s*(.+)$/) ||
      ( /^[A-Z][.)]\s+[A-Z][A-Z0-9\s/&(),:-]{2,}$/.test(line) ? [line, line] : null );
    const bullet = line.match(/^(?:[-*•]|\d+[.)])\s+(.+)$/);
    if (heading) {
      flushList();
      blocks.push({ type: 'heading', text: heading[1].replace(/\*\*/g, ''), key: index });
    } else if (bullet) {
      listItems.push({ text: bullet[1], key: index });
    } else {
      flushList();
      blocks.push({ type: 'paragraph', text: line, key: index });
    }
  });
  flushList();
  return <div className="garden-report-content">{blocks.map((block, index) => {
    if (block.type === 'heading') return <h3 key={block.key ?? index}>{block.text}</h3>;
    if (block.type === 'list') return <ul key={`list-${index}`}>{block.items.map(item => <li key={item.key}>{inlineText(item.text)}</li>)}</ul>;
    return <p key={block.key ?? index}>{inlineText(block.text)}</p>;
  })}</div>;
}

async function preparePhoto(file) {
  if (!file || !/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('Please JPG, PNG ya WEBP garden photo select karein.');
  const image = await new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Photo open nahi ho saki. Doosri image try karein.')); };
    img.src = url;
  });
  const maxSide = 1500;
  const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext('2d');
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.82));
  if (!blob) throw new Error('Photo compress nahi ho saki.');
  if (blob.size > 2_000_000) throw new Error('Photo 2 MB se choti honi chahiye.');
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Photo read nahi ho saki.'));
    reader.readAsDataURL(blob);
  });
  return { image: dataUrl.split(',')[1], imageBase64: dataUrl.split(',')[1], mimeType: 'image/jpeg', preview: URL.createObjectURL(blob) };
}

export default function FlowerDesigner() {
  const { user, session } = useAuth();
  const [mode, setMode] = useState('garden');
  const [flower, setFlower] = useState('Rose');
  const [palette, setPalette] = useState(PALETTES[0]);
  const [style, setStyle] = useState(STYLES[0]);
  const [occasion, setOccasion] = useState(OCCASIONS[0]);
  const [container, setContainer] = useState('Glass vase');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [saved, setSaved] = useState([]);

  const [gardenFile, setGardenFile] = useState(null);
  const [gardenPhoto, setGardenPhoto] = useState('');
  const [gardenPhotoData, setGardenPhotoData] = useState(null);
  const [spaceType, setSpaceType] = useState('Lawn');
  const [dimensions, setDimensions] = useState('');
  const [sunlight, setSunlight] = useState('Full sun');
  const [budget, setBudget] = useState('Medium');
  const [gardenStyle, setGardenStyle] = useState('Modern and low maintenance');
  const [city, setCity] = useState('');
  const [gardenNotes, setGardenNotes] = useState('');
  const [gardenReport, setGardenReport] = useState('');
  const [lawnDiagnosis, setLawnDiagnosis] = useState('');
  const [diagnosisBusy, setDiagnosisBusy] = useState(false);
  const [watering, setWatering] = useState('Not sure');
  const [soilCondition, setSoilCondition] = useState('Not sure');
  const [issueDuration, setIssueDuration] = useState('Not sure');
  const [gardenResultUrl, setGardenResultUrl] = useState('');
  const [gardenStage, setGardenStage] = useState('');
  const [gardenHistory, setGardenHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const fileInput = useRef(null);

  async function loadSaved() {
    if (!user?.id) return;
    const { data, error: loadError } = await supabase.from('flower_arrangement_designs')
      .select('id,flower_name,style,palette,occasion,image_path,created_at')
      .order('created_at', { ascending: false }).limit(8);
    if (loadError) { setError(`Saved designs are not ready. Apply the included Flower Designer SQL setup. ${loadError.message}`); return; }
    const rows = await Promise.all((data || []).map(async row => {
      const { data: signed } = await supabase.storage.from('garden-design-images').createSignedUrl(row.image_path, 3600);
      return { ...row, url: signed?.signedUrl || '' };
    }));
    setSaved(rows);
  }
  useEffect(() => { loadSaved(); }, [user?.id]);

  async function loadGardenHistory() {
    if (!user?.id) { setGardenHistory([]); return; }
    setHistoryLoading(true);
    const { data, error: historyError } = await supabase.from('garden_makeover_history')
      .select('id,action_type,space_type,report,diagnosis,image_path,created_at')
      .eq('user_id', user.id).order('created_at', { ascending: false }).limit(12);
    if (historyError) {
      setGardenHistory([]);
      setHistoryLoading(false);
      if (!/does not exist|schema cache/i.test(historyError.message || '')) setError(`Garden history load nahi ho saki: ${historyError.message}`);
      return;
    }
    const rows = await Promise.all((data || []).map(async row => {
      if (!row.image_path) return { ...row, url: '' };
      const { data: signed } = await supabase.storage.from('garden-design-images').createSignedUrl(row.image_path, 3600);
      return { ...row, url: signed?.signedUrl || '' };
    }));
    setGardenHistory(rows);
    setHistoryLoading(false);
  }
  useEffect(() => { loadGardenHistory(); }, [user?.id]);

  async function saveGardenHistory({ actionType, report = '', diagnosis = '', imageBlob = null }) {
    let imagePath = null;
    if (imageBlob) {
      const ext = imageBlob.type?.split('/')[1] || 'png';
      imagePath = `${user.id}/garden-makeovers/${createFileId()}.${ext}`;
      const { error: uploadError } = await supabase.storage.from('garden-design-images').upload(imagePath, imageBlob, { contentType: imageBlob.type || 'image/png', upsert: false });
      if (uploadError) throw new Error(`History image save nahi hui: ${uploadError.message}`);
    }
    const { error: saveError } = await supabase.from('garden_makeover_history').insert({
      user_id: user.id, action_type: actionType, space_type: spaceType,
      report: report || null, diagnosis: diagnosis || null, image_path: imagePath,
      design_details: { dimensions, sunlight, budget, style: gardenStyle, city, notes: gardenNotes, watering, soilCondition, issueDuration }
    });
    if (saveError) {
      if (imagePath) await supabase.storage.from('garden-design-images').remove([imagePath]);
      throw new Error(`History database mein save nahi hui: ${saveError.message}`);
    }
    await loadGardenHistory();
  }

  async function selectGardenPhoto(file) {
    setError(''); setGardenReport(''); setLawnDiagnosis(''); setGardenResultUrl(''); setGardenPhotoData(null); setGardenPhoto('');
    if (!file) return;
    try {
      const prepared = await preparePhoto(file);
      setGardenFile(file);
      setGardenPhotoData(prepared);
      setGardenPhoto(prepared.preview);
    } catch (err) { setGardenFile(null); setError(err.message); }
  }

  async function diagnoseLawn() {
    if (!user?.id || !session?.access_token) { setError('Please sign in again to use Lawn Diagnosis.'); return; }
    if (!gardenPhotoData?.image) { setError('Pehle apne lawn ya garden ki clear photo upload karein.'); return; }
    setDiagnosisBusy(true); setError(''); setNotice(''); setLawnDiagnosis('');
    try {
      const result = await invokeGardenmate({
        action: 'lawn_diagnose', language: 'roman',
        image: gardenPhotoData.image, mimeType: gardenPhotoData.mimeType,
        lawn: { spaceType, city, sunlight, watering, soil: soilCondition, duration: issueDuration, observations: gardenNotes },
      });
      if (!result?.reply) throw new Error('AI ne lawn diagnosis return nahi ki. Dobara try karein.');
      setLawnDiagnosis(result.reply);
      try { await saveGardenHistory({ actionType: 'lawn_diagnosis', diagnosis: result.reply }); setNotice('Lawn diagnosis complete aur history mein save ho gayi.'); }
      catch (historyErr) { setNotice('Diagnosis complete hai, lekin history save nahi hui. ' + historyErr.message); }
    } catch (err) { setError(err.message || 'Lawn diagnosis complete nahi ho saka.'); }
    finally { setDiagnosisBusy(false); }
  }

  async function createGardenDesign(event) {
    event.preventDefault();
    if (!user?.id || !session?.access_token) { setError('Please sign in again to use AI Designer.'); return; }
    if (!gardenPhotoData?.image) { setError('Pehle apne garden ya lawn ki photo upload karein.'); return; }
    setBusy(true); setError(''); setNotice(''); setGardenReport(''); setGardenResultUrl('');
    try {
      setGardenStage('Aapki photo analyze ho rahi hai aur improvement suggestions ban rahi hain…');
      const design = { spaceType, dimensions, sunlight, budget, style: gardenStyle, notes: gardenNotes, city };
      const advice = await invokeGardenmate({ action: 'garden_design', language: 'roman', design, image: gardenPhotoData.image, mimeType: gardenPhotoData.mimeType });
      if (!advice?.reply) throw new Error('AI ne garden analysis return nahi ki.');
      setGardenReport(advice.reply);
      setGardenStage('Ab aapki original photo par redesign visual ban raha hai…');
      const visualPrompt = `Redesign the uploaded real ${spaceType.toLowerCase()} photo in Punjab, Pakistan as a realistic, achievable garden makeover. Preserve the same camera viewpoint, overall property boundaries, walls, doors, windows, major fixed structures and recognizable layout. Improve planting beds, lawn edges, seasonal flowers, shrubs, pots, pathway, seating and lighting only where appropriate. Space dimensions: ${dimensions || 'Not provided'}. Sunlight: ${sunlight}. Budget level: ${budget}. Preferred style: ${gardenStyle}. City: ${city || 'Punjab, Pakistan'}. Additional requests: ${gardenNotes || 'Choose practical, climate-suitable and low-maintenance improvements.'}. Keep the result photorealistic and buildable, avoid luxury features inconsistent with the budget, do not add text, labels, collage panels or watermark.`;
      const visual = await generateGardenImage({ prompt: visualPrompt, imageBase64: gardenPhotoData.image, mimeType: gardenPhotoData.mimeType });
      const mime = visual.imageMimeType || 'image/png';
      const bytes = Uint8Array.from(atob(visual.imageBase64), c => c.charCodeAt(0));
      const blob = new Blob([bytes], { type: mime });
      setGardenResultUrl(URL.createObjectURL(blob));
      try { await saveGardenHistory({ actionType: 'garden_makeover', report: advice.reply, imageBlob: blob }); setNotice('Garden makeover aur report aapki history mein save ho gaye.'); }
      catch (historyErr) { setNotice('Makeover ready hai, lekin history save nahi hui. ' + historyErr.message); }
    } catch (err) {
      setError(err.message || 'Garden design generate nahi ho saka.');
    } finally { setBusy(false); setGardenStage(''); }
  }

  async function createFlowerDesign(event) {
    event.preventDefault();
    if (!user?.id) { setError('Please sign in again to create and save a design.'); return; }
    setBusy(true); setError(''); setNotice(''); setImageUrl('');
    let uploadedPath = '';
    let recordSaved = false;
    try {
      const prompt = `Create one premium, photorealistic floral arrangement concept for a home gardener in Punjab, Pakistan. Main flowers: ${flower}. Colour palette: ${palette}. Arrangement style: ${style}. Occasion: ${occasion}. Container: ${container}. Extra preferences: ${notes.trim() || 'Use balanced proportions and realistic locally familiar flowers.'}. Make the flower species visually recognizable, use believable stems and leaves, harmonious colour placement, realistic florist composition, natural soft daylight and a clean tasteful background. Show one complete arrangement only, no collage, no split panels, no text, no labels, no logo and no watermark. This is an artistic design concept, not a botanical guarantee.`;
      const result = await generateGardenImage({ prompt }, session?.access_token);
      const mime = result.imageMimeType || 'image/png';
      const bytes = Uint8Array.from(atob(result.imageBase64), c => c.charCodeAt(0));
      const blob = new Blob([bytes], { type: mime });
      const localUrl = URL.createObjectURL(blob);
      setImageUrl(localUrl);
      const extension = mime.split('/')[1] || 'png';
      uploadedPath = `${user.id}/flower-arrangements/${createFileId()}.${extension}`;
      const { error: uploadError } = await supabase.storage.from('garden-design-images').upload(uploadedPath, blob, { contentType: mime, upsert: false });
      if (uploadError) throw new Error(`Image generated but could not be saved: ${uploadError.message}`);
      const { error: saveError } = await supabase.from('flower_arrangement_designs').insert({
        user_id: user.id, flower_name: flower, palette, style, occasion, container, notes: notes.trim() || null, prompt, image_path: uploadedPath,
      });
      if (saveError) throw new Error(`Image uploaded but design record could not be saved: ${saveError.message}`);
      recordSaved = true;
      setNotice('Your flower arrangement has been generated and saved to your account.');
      await loadSaved();
    } catch (err) {
      if (uploadedPath && !recordSaved) await supabase.storage.from('garden-design-images').remove([uploadedPath]);
      setError(err.message || 'Could not generate the flower arrangement.');
    } finally { setBusy(false); }
  }

  return <>
    <div className="dash-page-title"><div><span>AI-POWERED GARDEN & FLOWER MAKEOVERS</span><h1>AI Designer</h1><p>Apne garden ya lawn ki photo upload karein, practical AI suggestions lein aur redesigned preview banayein.</p></div></div>
    <div className="flower-studio-tabs" role="tablist" aria-label="AI Designer modes">
      <button type="button" className={mode === 'garden' ? 'active' : ''} onClick={() => { setMode('garden'); setError(''); }}> <Trees size={15}/> Garden / Lawn Makeover</button>
      <button type="button" className={mode === 'flowers' ? 'active' : ''} onClick={() => { setMode('flowers'); setError(''); }}> <Flower2 size={15}/> Flower Arrangement</button>
    </div>

    {mode === 'garden' ? <>
      <div className="flower-designer-layout garden-designer-layout">
        <form className="tool-panel flower-designer-form garden-photo-form" onSubmit={createGardenDesign}>
          <div className="dash-section-heading"><div><span>01 / YOUR GARDEN PHOTO</span><h2>Upload your space</h2></div><Camera/></div>
          <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e => selectGardenPhoto(e.target.files?.[0])}/>
          <button type="button" className="garden-photo-upload" onClick={() => fileInput.current?.click()}>
            {gardenPhoto ? <img src={gardenPhoto} alt="Your uploaded garden or lawn"/> : <><Upload size={26}/><b>Upload garden / lawn photo</b><small>JPG, PNG or WEBP · compressed to under 2 MB</small></>}
          </button>
          {gardenFile && <div className="garden-photo-file"><span>{gardenFile.name}</span><button type="button" aria-label="Remove photo" onClick={() => { setGardenFile(null); setGardenPhotoData(null); setGardenPhoto(''); setGardenReport(''); setGardenResultUrl(''); }}><X size={15}/></button></div>}
          <label>Space type<select className="tool-input" value={spaceType} onChange={e => setSpaceType(e.target.value)}><option>Lawn</option><option>Home garden</option><option>Front yard</option><option>Backyard</option><option>Terrace</option><option>Balcony</option><option>Small courtyard</option></select></label>
          <label>Approximate dimensions (optional)<input className="tool-input" value={dimensions} onChange={e => setDimensions(e.target.value)} placeholder="e.g. 20 x 30 feet" maxLength={100}/></label>
          <label>Sunlight<select className="tool-input" value={sunlight} onChange={e => setSunlight(e.target.value)}><option>Full sun</option><option>Partial sun</option><option>Mostly shade</option><option>Not sure</option></select></label>
          <label>Budget level<select className="tool-input" value={budget} onChange={e => setBudget(e.target.value)}><option>Low</option><option>Medium</option><option>High</option></select></label>
          <div className="dash-section-heading"><div><span>LAWN HEALTH CONTEXT</span><h2>Help AI diagnose accurately</h2></div><Lightbulb/></div>
          <label>Watering routine<select className="tool-input" value={watering} onChange={e => setWatering(e.target.value)}><option>Not sure</option><option>Daily</option><option>Every 2–3 days</option><option>Once a week</option><option>Only when soil looks dry</option><option>Rain / automatic irrigation</option></select></label>
          <label>Visible soil condition<select className="tool-input" value={soilCondition} onChange={e => setSoilCondition(e.target.value)}><option>Not sure</option><option>Usually dry / hard</option><option>Often wet / muddy</option><option>Loose and well drained</option><option>Compacted / hard to dig</option></select></label>
          <label>How long has the issue been visible?<select className="tool-input" value={issueDuration} onChange={e => setIssueDuration(e.target.value)}><option>Not sure</option><option>Just noticed</option><option>Less than 1 week</option><option>1–4 weeks</option><option>More than a month</option></select></label>
          <label>Preferred look<select className="tool-input" value={gardenStyle} onChange={e => setGardenStyle(e.target.value)}><option>Modern and low maintenance</option><option>Traditional Pakistani garden</option><option>Flower-rich colourful garden</option><option>Minimalist green lawn</option><option>Natural and eco-friendly</option><option>Family-friendly garden</option></select></label>
          <label>City (optional)<input className="tool-input" value={city} onChange={e => setCity(e.target.value)} placeholder="e.g. Lahore, Faisalabad" maxLength={80}/></label>
          <label>What would you like to improve?<textarea className="tool-input" rows="3" maxLength={1000} value={gardenNotes} onChange={e => setGardenNotes(e.target.value)} placeholder="e.g. add flower beds, sitting area, pathway, low-maintenance plants…"/></label>
          <button type="button" className="dash-secondary-btn" disabled={diagnosisBusy || busy || !gardenPhotoData} onClick={diagnoseLawn}>{diagnosisBusy ? <><LoaderCircle className="spin"/> Diagnosing lawn health…</> : <><Lightbulb size={16}/> Diagnose lawn health</>}</button>
          <button className="dash-primary-btn" disabled={busy || diagnosisBusy || !gardenPhotoData}>{busy ? <><LoaderCircle className="spin"/> {gardenStage || 'Working on your garden…'}</> : <><Sparkles size={16}/> Create garden / lawn makeover</>}</button>
          <p className="tool-muted">Diagnosis checks visible lawn health problems and solutions. Makeover creates a separate redesigned visual. You can run either action independently.</p>
          <p className="tool-muted">AI photo analysis and redesign are suggestions. Photo se exact measurements ya underground conditions confirm nahi ki ja sakti.</p>
        </form>
        <section className="tool-result flower-designer-preview garden-photo-preview">
          <div className="dash-section-heading"><div><span>02 / AI MAKEOVER</span><h2>Redesigned preview</h2></div><Trees/></div>
          {busy && <div className="dash-empty"><LoaderCircle className="spin"/><h3>{gardenStage || 'Analyzing your garden…'}</h3><p>Photo analysis ke baad redesigned image tayar hogi.</p></div>}
          {!busy && gardenResultUrl && <><img className="flower-designer-image" src={gardenResultUrl} alt="AI redesigned garden preview"/><a className="dash-secondary-btn" href={gardenResultUrl} download="greenmate-garden-redesign.png"><Download size={15}/> Download redesign</a></>}
          {!busy && !gardenResultUrl && !gardenReport && <div className="dash-empty"><ImagePlus size={34}/><h3>Your garden makeover will appear here</h3><p>Apni current lawn ya garden ki clear photo upload karein.</p></div>}
          {lawnDiagnosis && <div className="garden-ai-report"><div className="dash-section-heading"><div><span>03 / PROFESSIONAL HEALTH CHECK</span><h2><Lightbulb size={17}/> Lawn diagnosis report</h2></div></div><div className="garden-ai-report-text">{renderGardenReport(lawnDiagnosis)}</div></div>}
          {gardenReport && <div className="garden-ai-report"><div className="dash-section-heading"><div><span>03 / PERSONALIZED FEEDBACK</span><h2><Lightbulb size={17}/> AI improvement suggestions</h2></div></div><div className="garden-ai-report-text">{renderGardenReport(gardenReport)}</div></div>}
          {notice && <div className="tool-success">{notice}</div>}{error && <div className="dash-error">{error}</div>}
        </section>
      </div>
      <section className="tool-panel garden-history-panel">
        <div className="dash-section-heading"><div><span>YOUR PREVIOUS WORK</span><h2>Garden Designer History</h2></div></div>
        {historyLoading ? <p className="tool-muted">History load ho rahi hai…</p> : gardenHistory.length ? <div className="garden-history-list">{gardenHistory.map(item => <article className="garden-history-item" key={item.id}>
          {item.url && <img src={item.url} alt="Saved garden makeover"/>}
          <div><b>{item.action_type === 'lawn_diagnosis' ? 'Lawn health diagnosis' : 'Garden / lawn makeover'}</b><small>{item.space_type} · {new Date(item.created_at).toLocaleString()}</small>
          {item.diagnosis && <details><summary>View diagnosis report</summary><div className="garden-history-report">{renderGardenReport(item.diagnosis)}</div></details>}
          {item.report && <details><summary>View makeover suggestions</summary><div className="garden-history-report">{renderGardenReport(item.report)}</div></details>}</div>
        </article>)}</div> : <p className="tool-muted">Abhi koi saved garden history nahi hai. Naya diagnosis ya makeover yahan automatically save hoga.</p>}
      </section>
    </> : <>
      <div className="flower-designer-layout">
        <form className="tool-panel flower-designer-form" onSubmit={createFlowerDesign}>
          <div className="dash-section-heading"><div><span>01 / DESIGN BRIEF</span><h2>Your arrangement idea</h2></div><Palette/></div>
          <label>Main flower<select className="tool-input" value={flower} onChange={e => setFlower(e.target.value)}>{FLOWERS.map(x => <option key={x}>{x}</option>)}</select></label>
          <label>Colour palette<select className="tool-input" value={palette} onChange={e => setPalette(e.target.value)}>{PALETTES.map(x => <option key={x}>{x}</option>)}</select></label>
          <label>Arrangement style<select className="tool-input" value={style} onChange={e => setStyle(e.target.value)}>{STYLES.map(x => <option key={x}>{x}</option>)}</select></label>
          <label>Occasion<select className="tool-input" value={occasion} onChange={e => setOccasion(e.target.value)}>{OCCASIONS.map(x => <option key={x}>{x}</option>)}</select></label>
          <label>Vase / container<select className="tool-input" value={container} onChange={e => setContainer(e.target.value)}>{['Glass vase', 'Ceramic pot', 'Basket', 'No visible container'].map(x => <option key={x}>{x}</option>)}</select></label>
          <label>Extra preferences<textarea className="tool-input" rows="3" maxLength={500} value={notes} onChange={e => setNotes(e.target.value)} placeholder="e.g. small table, simple budget, more white flowers…"/></label>
          <button className="dash-primary-btn" disabled={busy}>{busy ? <><LoaderCircle className="spin"/> Creating your design…</> : <><Sparkles size={16}/> Generate flower arrangement</>}</button>
          <p className="tool-muted">Requires the configured Cloudflare image Worker and the Flower Designer database setup included with this project.</p>
        </form>
        <section className="tool-result flower-designer-preview"><div className="dash-section-heading"><div><span>02 / YOUR CREATION</span><h2>Arrangement preview</h2></div><Flower2/></div>
          {busy ? <div className="dash-empty"><LoaderCircle className="spin"/><h3>Designing your arrangement…</h3><p>Creating one image from your selected flowers, palette and style.</p></div> : imageUrl ? <><img className="flower-designer-image" src={imageUrl} alt="AI generated flower arrangement"/><a className="dash-secondary-btn" href={imageUrl} download="greenmate-flower-arrangement.png"><Download size={15}/> Download image</a></> : <div className="dash-empty"><ImagePlus size={34}/><h3>Your design will appear here</h3><p>Choose a flower, colours and style, then generate your first arrangement.</p></div>}
          {notice && <div className="tool-success">{notice}</div>}{error && <div className="dash-error">{error}</div>}
        </section>
      </div>
      <section className="tool-panel"><h3>Saved flower arrangements</h3>{saved.length ? <div className="flower-designer-saved">{saved.map(item => <article key={item.id}>{item.url && <img src={item.url} alt={`${item.flower_name} ${item.style}`}/>}<div><b>{item.flower_name}</b><small>{item.style} · {item.palette}</small><small>{new Date(item.created_at).toLocaleDateString()}</small></div></article>)}</div> : <p className="tool-muted">Your saved flower arrangements will appear here.</p>}</section>
    </>}
  </>;
}
