import { supabase } from '../lib/supabase';
import { invokeGardenmate } from './gardenmate';

const clamp = (value, min, max, fallback) => {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, Math.round(number))) : fallback;
};

function extractJson(text) {
  const source = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try { return JSON.parse(source); } catch { /* model may add a short preface */ }
  const start = source.indexOf('{');
  const end = source.lastIndexOf('}');
  if (start >= 0 && end > start) {
    try { return JSON.parse(source.slice(start, end + 1)); } catch { /* invalid JSON */ }
  }
  throw new Error('AI ne structured care plan return nahi kiya. Dobara Generate AI Plan try karein.');
}

async function getWeather(city) {
  if (!city) return null;
  try {
    const geoResponse = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`);
    if (!geoResponse.ok) return null;
    const place = (await geoResponse.json())?.results?.[0];
    if (!place) return null;
    const url = new URL('https://api.open-meteo.com/v1/forecast');
    url.search = new URLSearchParams({ latitude: place.latitude, longitude: place.longitude, current: 'temperature_2m,relative_humidity_2m,precipitation,weather_code', daily: 'precipitation_probability_max,temperature_2m_max,temperature_2m_min', forecast_days: '3', timezone: 'auto' }).toString();
    const response = await fetch(url);
    if (!response.ok) return null;
    const data = await response.json();
    return { location: [place.name, place.admin1].filter(Boolean).join(', '), temperatureC: data.current?.temperature_2m, humidityPercent: data.current?.relative_humidity_2m, precipitationMm: data.current?.precipitation, forecast: (data.daily?.time || []).map((date, i) => ({ date, rainProbability: data.daily?.precipitation_probability_max?.[i], maxC: data.daily?.temperature_2m_max?.[i], minC: data.daily?.temperature_2m_min?.[i] })) };
  } catch { return null; }
}

export async function generatePlantCarePlan({ plant, userId, language = 'roman' }) {
  if (!plant?.id || !userId) throw new Error('Plant ya user session missing hai.');
  const [doctorResult, growthResult, soilResult, profileResult] = await Promise.all([
    supabase.from('plant_ai_analyses').select('report,created_at').eq('plant_id', plant.id).order('created_at', { ascending: false }).limit(1),
    supabase.from('plant_growth_logs').select('stage,recorded_on,height_cm,leaf_count,notes').eq('plant_id', plant.id).order('recorded_on', { ascending: false }).limit(1),
    supabase.from('soil_advisor_reports').select('soil_type,ph_value,growing_space,symptoms,report,created_at').eq('user_id', userId).ilike('plant_name', plant.name).order('created_at', { ascending: false }).limit(1),
    supabase.from('profiles').select('city,district').eq('id', userId).maybeSingle(),
  ]);
  const failed = [doctorResult, growthResult, soilResult, profileResult].find(item => item.error);
  if (failed) throw new Error(`Care history load nahi ho saki: ${failed.error.message}`);
  const doctor = doctorResult.data?.[0] || null;
  const growth = growthResult.data?.[0] || null;
  const soil = soilResult.data?.[0] || null;
  const city = [profileResult.data?.city, profileResult.data?.district].filter(Boolean).join(', ');
  const weather = await getWeather(city);
  const prompt = `Create a cautious, personalised plant-care plan for a home gardener in Punjab, Pakistan. Return ONLY valid JSON (no markdown) with keys: water_interval_days (integer 1-14), fertilizer_interval_days (integer 21-90), sunlight_hours (number 2-8), condition (Good|Needs attention|Poor), growth_status (Normal|Growing well|Slow growth|New growth), next_actions (array of 2-4 short strings), reasoning (short string), confidence (Low|Medium|High). Use conservative intervals and explain that watering must be based on soil moisture, not a fixed timer alone. Never recommend fertilizer to a stressed/dormant plant; use 45-60 days or longer if condition is Poor/Needs attention. Do not claim sensor data. Treat missing data as unknown. Do not treat AI image diagnosis as confirmed laboratory diagnosis. If forecast rain is present, use it only as context and never schedule watering solely from rain probability. Language for reasoning/actions: ${language}.\nPLANT: ${JSON.stringify({ name: plant.name, species: plant.species, growingSpace: plant.location, ageValue: plant.age_value, ageUnit: plant.age_unit, plantedOn: plant.planted_on, sunlightExposure: plant.sunlight_exposure })}\nLATEST FLOWER DOCTOR REPORT: ${doctor?.report?.slice(0, 900) || 'Not available'}\nLATEST GROWTH LOG: ${JSON.stringify(growth || 'Not available')}\nLATEST SOIL ADVISOR DATA: ${JSON.stringify(soil ? { ...soil, report: soil.report?.slice(0, 900) } : 'Not available')}\nLOCAL WEATHER (Open-Meteo, if available): ${JSON.stringify(weather || 'Not available')}`;
  const ai = await invokeGardenmate({ language, message: prompt });
  const parsed = extractJson(ai?.reply);
  const plan = {
    water_interval_days: clamp(parsed.water_interval_days, 1, 14, 3),
    fertilizer_interval_days: ['Needs attention', 'Poor'].includes(parsed.condition) ? Math.max(45, clamp(parsed.fertilizer_interval_days, 21, 90, 45)) : clamp(parsed.fertilizer_interval_days, 21, 90, 45),
    sunlight_hours: Math.min(8, Math.max(2, Number(parsed.sunlight_hours) || 5)),
    condition: ['Good', 'Needs attention', 'Poor'].includes(parsed.condition) ? parsed.condition : 'Good',
    growth_status: ['Normal', 'Growing well', 'Slow growth', 'New growth'].includes(parsed.growth_status) ? parsed.growth_status : 'Normal',
    next_actions: Array.isArray(parsed.next_actions) ? parsed.next_actions.slice(0, 4).map(x => String(x).slice(0, 180)) : [],
    reasoning: String(parsed.reasoning || 'Based on the available plant records.').slice(0, 600),
    confidence: ['Low', 'Medium', 'High'].includes(parsed.confidence) ? parsed.confidence : 'Low',
    weather,
    sources: { doctor: Boolean(doctor), growth: Boolean(growth), soil: Boolean(soil), weather: Boolean(weather) },
  };
  return plan;
}
