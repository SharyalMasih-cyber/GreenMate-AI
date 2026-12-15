

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-api-version, x-region, x-requested-with',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
};

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

function decodeBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Only POST requests are supported.' }, 405);

  // The Supabase gateway checks the signed-in user's JWT (verify_jwt=true).
  const accountId = Deno.env.get('CLOUDFLARE_ACCOUNT_ID');
  const apiToken = Deno.env.get('CLOUDFLARE_API_TOKEN');
  if (!accountId || !apiToken) {
    console.error('Cloudflare Workers AI secrets are missing.');
    return json({ error: 'Cloudflare image generation is not configured. Add CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN in Supabase Edge Function Secrets.' }, 503);
  }

  try {
    let body: Record<string, unknown>;
    try {
      body = await req.json();
    } catch {
      return json({ error: 'Request body must be valid JSON.' }, 400);
    }

    const prompt = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, 3500) : '';
    if (!prompt) return json({ error: 'A garden design prompt is required.' }, 400);

    const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64 : '';
    const mimeType = typeof body.mimeType === 'string' ? body.mimeType : 'image/jpeg';
    if (imageBase64 && !/^image\/(jpeg|png|webp)$/.test(mimeType)) {
      return json({ error: 'Reference image must be JPG, PNG, or WEBP.' }, 400);
    }
    if (imageBase64.length > 2_500_000) {
      return json({ error: 'Compressed reference image is too large. Please select a smaller photo.' }, 413);
    }

    const form = new FormData();
    form.append('prompt', prompt);
    form.append('width', '1024');
    form.append('height', '768');
    if (imageBase64) {
      const bytes = decodeBase64(imageBase64);
      const imageBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
      form.append('input_image_0', new Blob([imageBuffer], { type: mimeType }), `garden-reference.${mimeType.split('/')[1] || 'jpg'}`);
    }

    const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/@cf/black-forest-labs/flux-2-klein-4b`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 110_000);
    let providerResponse: Response;
    try {
      providerResponse = await fetch(endpoint, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiToken}` },
        body: form,
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeout);
    }

    const providerData = await providerResponse.json().catch(() => ({}));
    if (!providerResponse.ok || providerData?.success === false) {
      const providerMessage = providerData?.errors?.map((item: { message?: string }) => item.message).filter(Boolean).join('; ')
        || providerData?.messages?.map((item: { message?: string }) => item.message).filter(Boolean).join('; ')
        || `Cloudflare Workers AI returned HTTP ${providerResponse.status}.`;
      console.error('Cloudflare image generation error:', providerResponse.status, providerMessage);
      if (providerResponse.status === 401 || providerResponse.status === 403) {
        return json({ error: 'Cloudflare rejected the API token. Check its Workers AI permissions and Supabase secret value.' }, 502);
      }
      if (providerResponse.status === 429) {
        return json({ error: 'Cloudflare Workers AI rate limit or usage allowance reached. Check your Cloudflare AI usage and try again later.' }, 429);
      }
      return json({ error: `Cloudflare image generation failed: ${providerMessage.slice(0, 350)}` }, 502);
    }

    const image = providerData?.result?.image || providerData?.result?.data?.[0] || providerData?.image;
    if (typeof image !== 'string' || !image.length) {
      console.error('Cloudflare returned no image field in its response.');
      return json({ error: 'Cloudflare completed the request but returned no image data. Check the model response in Supabase function logs.' }, 502);
    }

    return json({ imageBase64: image, imageMimeType: 'image/png' });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      return json({ error: 'Cloudflare image generation timed out. Please try again with a smaller photo.' }, 504);
    }
    console.error('Garden image designer function error:', error);
    return json({ error: error instanceof Error ? error.message : 'Garden image generation failed.' }, 500);
  }
});
