

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-api-version, x-region, x-requested-with',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
};

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

import { requireAuthenticatedUser } from './shared/auth.js';

export default async (req, context) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Only POST requests are supported.' }, 405);
  const auth = await requireAuthenticatedUser(req);
  if (!auth.ok) return json({ error: auth.error }, auth.status);

  // Supabase's gateway validates the signed-in user's JWT because verify_jwt=true.
  // Gemini is primary; Cloudflare Workers AI is the text-generation fallback.
  const apiKey = process.env.GEMINI_API_KEY || '';
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const cloudflareAccountId = process.env.CLOUDFLARE_ACCOUNT_ID || '';
  const cloudflareApiToken = process.env.CLOUDFLARE_API_TOKEN || '';
  const cloudflareTextModel = process.env.CLOUDFLARE_TEXT_MODEL || '@cf/meta/llama-3.3-70b-instruct-fp8-fast';

  async function callCloudflare(prompt) {
    if (!cloudflareAccountId || !cloudflareApiToken) {
      throw new Error('Cloudflare fallback is not configured. Add CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN to .env file.');
    }
    const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cloudflareAccountId)}/ai/run/${cloudflareTextModel}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 50_000);
    let response;
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cloudflareApiToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: [
            { role: 'system', content: 'You are Mate AI, the focused flower-care assistant inside GREENMATE AI for home gardeners in Punjab, Pakistan. Give flower-specific, concise and actionable answers rather than generic gardening essays. Start with the direct answer, then give only the most useful steps. Use the supplied flower name, local season and weather when available; do not assume a different species. Prefer the provided flower facts and user context over generic statements. If a fact is not known, say so briefly instead of inventing it. Never fabricate weather, diagnoses, prices or sources, and never recommend hazardous chemical mixtures. Keep the reply practical, beginner-friendly and in the requested language.' },
            { role: 'user', content: prompt },
          ],
          max_tokens: 2200,
          temperature: 0.25,
        }),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeout);
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data?.success === false) {
      const detail = data?.errors?.map((item) => item.message).filter(Boolean).join('; ')
        || data?.error?.message || `Cloudflare returned HTTP ${response.status}.`;
      throw new Error(detail.slice(0, 350));
    }
    const result = data?.result;
    const text = typeof result?.response === 'string' ? result.response
      : typeof result?.output_text === 'string' ? result.output_text
      : Array.isArray(result?.choices) ? result.choices.map((choice) => choice.message?.content || '').join('\n')
      : '';
    if (!text.trim()) throw new Error('Cloudflare returned an empty text response.');
    return text.trim();
  }

  try {
    let body;
    try {
      body = await req.json();
    } catch {
      return json({ error: 'Request body must be valid JSON.' }, 400);
    }

    const isDiagnosis = body.action === 'diagnose';
    const isGardenDesign = body.action === 'garden_design';
    const isLawnDiagnosis = body.action === 'lawn_diagnose';
    const isSoilAdvisor = body.action === 'soil_advisor';
    const language = typeof body.language === 'string' ? body.language : 'roman';
    const languageInstruction = language === 'urdu'
      ? 'Reply entirely in natural Urdu script (اردو), using clear everyday Pakistani Urdu.'
      : language === 'english'
        ? 'Reply in clear, simple English.'
        : 'Reply in natural Roman Urdu (Urdu written using English/Latin letters). Do not switch to Urdu script unless the user specifically asks.';
    let parts;

    if (isLawnDiagnosis) {
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType : '';
      const image = typeof body.image === 'string' ? body.image : '';
      if (!/^image\/(jpeg|png|webp)$/.test(mimeType) || !image) return json({ error: 'Please upload a JPG, PNG, or WEBP garden/lawn photo.' }, 400);
      if (image.length > 4_500_000) return json({ error: 'Image is too large. Please use a photo under 3 MB.' }, 413);
      const context = body.lawn && typeof body.lawn === 'object' ? body.lawn : {};
      const safe = (value, max = 300) => typeof value === 'string' ? value.trim().slice(0, max) : 'Not provided';
      const details = JSON.stringify({ spaceType: safe(context.spaceType), city: safe(context.city), sunlight: safe(context.sunlight), watering: safe(context.watering), soil: safe(context.soil), duration: safe(context.duration), observations: safe(context.observations, 900) });
      parts = [{ text: `You are GREENMATE AI Lawn Health Diagnostician, a professional turf and home-garden assessment assistant for Pakistan. ${languageInstruction} This task is DIAGNOSIS ONLY, NOT landscaping, decoration or redesign. Examine the uploaded photo and report only what is visually supported. User context: ${details}. Return a structured professional report with these exact sections: A) LAWN CONDITION SUMMARY — overall visible condition and confidence (High/Medium/Low); B) VISUAL FINDINGS — grass density/colour/coverage, bare patches, weeds, mowing pattern, visible waterlogging/dryness, edges and any visible pest/disease-like signs; distinguish observed facts from assumptions; C) POSSIBLE CAUSES — rank up to three causes with evidence and confidence, considering watering, drainage, sunlight/heat, mowing height, compaction, nutrition, pests/fungal disease; do not diagnose root or soil conditions from an image alone; D) ISSUE SEVERITY — Low/Moderate/High with reasons and urgency; if no clear issue is visible, say so; E) ACTION PLAN — immediate next 48 hours, next 7 days, next 2–4 weeks; safe practical steps; F) WATERING & MOWING GUIDANCE — conditional guidance based on grass type and season, do not invent a grass species; G) PREVENTION & MONITORING — signs to track and when to reassess; H) INFORMATION NEEDED — ask up to three focused questions if needed (grass type, watering frequency, sunlight hours, patch spread, recent fertilizer/pesticide). Do not provide garden layout ideas, flower placement, pathways, furniture or image generation prompts. Do not claim exact species, disease, pest or nutrient deficiency unless clearly supported. No laboratory certainty, no guaranteed recovery, no hazardous chemical mixtures or unlabelled pesticide dosing. Recommend local turf/agriculture expert or soil test for severe, spreading or persistent symptoms. A photo cannot reliably reveal soil pH, roots, drainage underground or exact measurements.` }, { inline_data: { mime_type: mimeType, data: image } }];
    } else if (isDiagnosis) {
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType : '';
      const image = typeof body.image === 'string' ? body.image : '';
      if (!/^image\/(jpeg|png|webp)$/.test(mimeType) || !image) {
        return json({ error: 'Please upload a JPG, PNG, or WEBP plant image.' }, 400);
      }
      if (image.length > 4_500_000) {
        return json({ error: 'Image is too large. Please use an image under 3 MB.' }, 413);
      }
      const question = typeof body.question === 'string' ? body.question.trim().slice(0, 1200) : '';
      parts = [
        { text: `You are GREENMATE AI Plant Doctor, a careful multimodal plant-identification and plant-health assistant. Inspect the whole image carefully, including leaves (front and back if visible), stems, flowers, fruit, soil and pot. ${languageInstruction} Produce a practical, detailed report using these exact headings and this order: 1) PLANT IDENTIFICATION — common name; likely scientific name only when supported; confidence High/Medium/Low; visible identification clues; distinguish similar-looking plants if relevant. 2) WHAT I CAN SEE — describe only visible features and symptoms; state when image quality or angle limits inspection. 3) MAIN PLANT PROBLEM — say whether a problem is clearly visible; if yes, name the most likely issue and rank up to three plausible causes; classify as disease/fungus, pest, watering/root stress, nutrient deficiency, sun/heat/cold damage or physical damage where supported; estimate severity as Mild/Moderate/Severe and explain why. If no clear problem is visible, explicitly say 'No clear problem visible in this photo' and do not invent one. 4) WHY IT MAY BE HAPPENING — explain likely causes and alternatives, and clearly separate visual evidence from hypotheses. 5) HOW TO FIX IT — give numbered safe steps in priority order for the next 24-48 hours and the next 1-2 weeks; tailor steps to the identified plant only if identification is reasonably confident; include watering/light/soil/drainage/pruning/isolation actions only when appropriate. 6) WHAT TO AVOID — list harmful or premature actions, including unnecessary fertilizer or pesticide. 7) PREVENTION & RECOVERY — give practical monitoring signs and when to reassess. 8) WHAT I NEED TO CONFIRM — ask at most two focused questions or request a close-up of the affected area if the photo cannot support a confident answer. Do not invent a plant name, species, disease, pest, nutrient issue, severity or treatment. Never present a photo assessment as laboratory confirmation or guarantee recovery. For low-confidence identity, give the best-supported broad plant group and state what extra photo is needed. Never recommend hazardous chemical mixtures or exact pesticide doses; if a pesticide is warranted, tell the user to follow the locally registered product label and consult a local agriculture/horticulture expert for severe or spreading damage. Tailor climate notes to Pakistan only when relevant. User's additional observation/question: ${question || 'None supplied.'}` },
        { inline_data: { mime_type: mimeType, data: image } },
      ];
    } else if (isGardenDesign) {
      const design = body.design && typeof body.design === 'object' ? body.design : {};
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType : '';
      const image = typeof body.image === 'string' ? body.image : '';
      if (image && (!/^image\/(jpeg|png|webp)$/.test(mimeType) || image.length > 7_000_000)) return json({ error: 'Garden photo must be JPG, PNG or WEBP and under 3 MB.' }, 400);
      const safe = (value, max = 300) => typeof value === 'string' ? value.trim().slice(0, max) : 'Not provided';
      const designContext = JSON.stringify({ spaceType: safe(design.spaceType), dimensions: safe(design.dimensions), sunlight: safe(design.sunlight), budget: safe(design.budget), style: safe(design.style), notes: safe(design.notes, 1200), city: safe(design.city) });
      parts = [{ text: `You are GREENMATE AI Garden Designer for Pakistan. ${languageInstruction} Create a practical, dimension-aware garden design based on the user's actual space details. Space details: ${designContext}. ${image ? 'Inspect the attached current garden photo and use only visible evidence about obstacles, walls, light and existing plants. Do not claim exact measurements from the photo.' : 'No garden photo was provided; base your design only on the supplied dimensions and user details.'} Use these headings: 1) DESIGN CONCEPT 2) ZONE-BY-ZONE LAYOUT (give positions relative to entrance/walls and respect the dimensions) 3) PLANT LIST (common name, why suitable, approximate quantity, pot/bed needs) 4) SUNLIGHT & WATER PLAN 5) MATERIALS AND ESTIMATED BUDGET LEVEL (do not invent current market prices; give categories and say local prices vary) 6) SETUP STEPS 7) MAINTENANCE AND SAFETY. Prefer Pakistan-climate-suitable plants, mention city/season uncertainty, avoid overcrowding, consider drainage, heat, wind and safe access. If important details are missing, state assumptions and ask no more than three useful questions. Never guarantee plant survival.` }];
      if (image) parts.push({ inline_data: { mime_type: mimeType, data: image } });
    } else if (isSoilAdvisor) {
      const soil = body.soilQuestion && typeof body.soilQuestion === 'object' ? body.soilQuestion : {};
      const safe = (value, max = 500) => typeof value === 'string' ? value.trim().slice(0, max) : 'Not provided';
      const soilContext = JSON.stringify({ plant: safe(soil.plant, 100), soilType: safe(soil.soilType, 100), pH: Number.isFinite(soil.ph) ? soil.ph : 'Not tested', growingSpace: safe(soil.growingSpace, 100), symptoms: safe(soil.symptoms, 1200) });
      parts = [{ text: `You are GREENMATE AI Soil and Fertilizer Advisor for home gardeners in Pakistan. ${languageInstruction} Use this information: ${soilContext}. Give cautious evidence-based guidance with headings: 1) WHAT THE DETAILS SUGGEST 2) SOIL IMPROVEMENT 3) FERTILIZER OPTIONS (explain organic/inorganic options and nutrient purpose; do not invent product brands, prices or exact dosing without label/soil test) 4) HOW TO APPLY SAFELY 5) WHAT TO AVOID 6) WHAT TO TEST NEXT. Explain that pH alone cannot identify nutrient levels and symptoms can have multiple causes. If pH or soil test is missing, clearly state that recommendations are provisional. Do not prescribe fertilizer if symptoms suggest root rot, waterlogging or pests without addressing that first. Recommend a local soil test for serious issues. Do not recommend hazardous chemical mixtures.` }];
    } else {
      const message = typeof body.message === 'string' ? body.message.trim().slice(0, 4000) : '';
      if (!message) return json({ error: 'Please enter a gardening question.' }, 400);
      const history = Array.isArray(body.history)
        ? body.history.slice(-8).map((item) => {
            const speaker = item?.role === 'user' ? 'Gardener' : 'GardenMate';
            return `${speaker}: ${String(item?.text || '').slice(0, 1200)}`;
          }).join('\n')
        : '';
      const rawWeather = body.weather && typeof body.weather === 'object' ? body.weather : null;
      const weather = rawWeather ? JSON.stringify({
        location: typeof rawWeather.location === 'string' ? rawWeather.location.slice(0, 120) : 'Unknown',
        observedAt: typeof rawWeather.observedAt === 'string' ? rawWeather.observedAt.slice(0, 50) : null,
        timezone: typeof rawWeather.timezone === 'string' ? rawWeather.timezone.slice(0, 60) : null,
        temperatureC: Number.isFinite(rawWeather.temperatureC) ? rawWeather.temperatureC : null,
        feelsLikeC: Number.isFinite(rawWeather.feelsLikeC) ? rawWeather.feelsLikeC : null,
        humidityPercent: Number.isFinite(rawWeather.humidityPercent) ? rawWeather.humidityPercent : null,
        windKmh: Number.isFinite(rawWeather.windKmh) ? rawWeather.windKmh : null,
        precipitationMm: Number.isFinite(rawWeather.precipitationMm) ? rawWeather.precipitationMm : null,
        weatherCode: Number.isFinite(rawWeather.weatherCode) ? rawWeather.weatherCode : null,
        forecast: Array.isArray(rawWeather.forecast) ? rawWeather.forecast.slice(0, 7) : [],
      }) : 'Unavailable';
      parts = [{ text: `You are Mate AI, GREENMATE's focused flower-care assistant for home gardeners in Punjab, Pakistan. ${languageInstruction} Give concise, flower-specific, locally relevant and season-aware advice. Avoid generic filler and long textbook explanations. Start with the direct answer, then list the 3–6 most useful actions. If the species or local conditions are unclear, state the uncertainty rather than guessing. When the user asks how to grow, plant, sow, or cultivate a named plant, provide a complete actionable grow plan with: plant overview and suitability for Punjab; best sowing/transplanting season; seed/seedling/propagation method; pot size or spacing; soil preparation and drainage; sunlight; watering frequency guided by soil moisture; safe fertilizer approach; week-by-week stages from sowing through establishment and harvest/flowering; common pests/diseases and safe prevention; expected timeline with uncertainty; and beginner mistakes to avoid. Use clear numbered headings and practical detail. If city, pot/ground or season changes the answer, state assumptions and ask one focused follow-up after giving a useful starter plan. Be accurate, explain uncertainty, and ask one focused follow-up when a key detail is missing (plant species, pot/ground, sunlight, soil or symptom duration). Never invent sources, weather, plant facts, prices or diagnoses. Distinguish general horticultural guidance from verified live data.

LIVE WEATHER CONTEXT (from Open-Meteo; use only if present; cite its location and observation time in natural language when relevant): ${weather}
If weather is unavailable, say you do not have current weather and do not guess. Use forecast rain probability and temperature as context, not certainty. Do not tell the user to water solely from humidity or rain probability; consider soil moisture, pot size, species and drainage. Do not recommend hazardous chemical mixtures or unsafe pesticide use.

Recent conversation:
${history}

Gardener: ${message}` }];
    }

    const textPrompt = parts
      .filter((part) => typeof part.text === 'string')
      .map((part) => String(part.text))
      .join('\n\n');
    const hasImageInput = parts.some((part) => Boolean(part.inline_data));
    let reply = '';
    let geminiFailure = '';

    if (apiKey) {
      // Retry only transient overload/rate-limit/server responses once.
      for (let attempt = 0; attempt < 2; attempt += 1) {
        const endpoint = new URL(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`);
        endpoint.searchParams.set('key', apiKey);
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 45_000);
        let providerResponse;
        try {
          providerResponse = await fetch(endpoint.toString(), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ role: 'user', parts }],
              generationConfig: { temperature: 0.2, maxOutputTokens: (isDiagnosis || isLawnDiagnosis) ? 2600 : (isGardenDesign || isSoilAdvisor) ? 2200 : 2600 },
            }),
            signal: controller.signal,
          });
        } catch (requestError) {
          geminiFailure = requestError instanceof Error
            ? (requestError.name === 'AbortError' ? 'Gemini request timed out.' : requestError.message)
            : 'Gemini network request failed.';
          console.error('Gemini request failed:', geminiFailure);
          break;
        } finally {
          clearTimeout(timeout);
        }

        const providerData = await providerResponse.json().catch(() => ({}));
        if (providerResponse.ok) {
          reply = providerData?.candidates?.[0]?.content?.parts
            ?.map((part) => part.text || '')
            .join('\n')
            .trim() || '';
          if (!reply) {
            const reason = providerData?.promptFeedback?.blockReason;
            geminiFailure = reason ? `Gemini blocked the request (${reason}).` : 'Gemini returned an empty answer.';
          }
          break;
        }

        const status = providerResponse.status;
        const providerMessage = providerData?.error?.message || `Gemini returned HTTP ${status}.`;
        console.error('Gemini provider error:', status, providerMessage);
        geminiFailure = providerMessage;
        if (status === 400 || status === 401 || status === 403) {
          return json({ error: `Gemini rejected the request: ${providerMessage}. Check the API key, model access and Generative Language API.` }, 502);
        }
        const transient = status === 408 || status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
        if (!transient) break;
        if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 900));
      }
    } else {
      geminiFailure = 'GEMINI_API_KEY is not configured.';
    }

    let provider = 'gemini';
    if (!reply) {
      // Cloudflare's text model cannot inspect uploaded images. Do not pretend it did.
      if (hasImageInput) {
        return json({
          error: `Gemini is currently unavailable (${geminiFailure}). This request includes an image, and the configured Cloudflare text fallback cannot inspect images. Please retry shortly or check Gemini quota/model availability.`,
          provider: 'unavailable',
        }, 503);
      }
      try {
        reply = await callCloudflare(textPrompt);
        provider = 'cloudflare';
        console.warn('GardenMate used Cloudflare fallback after Gemini failure:', geminiFailure);
      } catch (fallbackError) {
        const fallbackMessage = fallbackError instanceof Error ? fallbackError.message : 'Unknown Cloudflare fallback error.';
        console.error('Both AI providers failed. Gemini:', geminiFailure, 'Cloudflare:', fallbackMessage);
        return json({
          error: `Gemini is temporarily unavailable and Cloudflare fallback also failed. Gemini: ${geminiFailure.slice(0, 180)} Cloudflare: ${fallbackMessage.slice(0, 220)}`,
          provider: 'unavailable',
        }, 503);
      }
    }

    if (isGardenDesign) {
      // Image generation is handled by the dedicated Cloudflare-backed
      // garden-image-designer function. Keep GardenMate focused on the written plan.
      return json({ reply, provider });
    }

    return json({ reply, provider });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      console.error('GardenMate provider request timed out.');
      return json({ error: 'AI providers took too long to respond. Please try again.' }, 504);
    }
    console.error('GardenMate local API error:', error);
    return json({ error: 'GardenMate encountered a server error. Check the VS Code terminal for details.' }, 500);
  }
};
