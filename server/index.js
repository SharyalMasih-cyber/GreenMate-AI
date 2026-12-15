import 'dotenv/config';
import express from 'express';
import gardenmateHandler from './handlers/gardenmate.mjs';
import gardenImageHandler from './handlers/garden-image-designer.mjs';

const app = express();
app.use(express.json({ limit: '8mb' }));

async function runHandler(handler, req, res) {
  try {
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (Array.isArray(value)) headers.set(key, value.join(', '));
      else if (value !== undefined) headers.set(key, String(value));
    }
    const request = new Request(`http://localhost${req.originalUrl}`, {
      method: req.method,
      headers,
      body: ['GET', 'HEAD'].includes(req.method) ? undefined : JSON.stringify(req.body ?? {}),
    });
    const result = await handler(request, {});
    res.status(result.status);
    result.headers.forEach((value, key) => res.setHeader(key, value));
    res.send(Buffer.from(await result.arrayBuffer()));
  } catch (error) {
    console.error('Local API error:', error);
    res.status(500).json({ error: 'Local API server error. Check the VS Code terminal for details.' });
  }
}

app.all('/api/gardenmate', (req, res) => runHandler(gardenmateHandler, req, res));
app.all('/api/garden-image-designer', (req, res) => runHandler(gardenImageHandler, req, res));
app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'GreenMate local API' }));

const port = Number(process.env.PORT || process.env.API_PORT || 8787);

app.listen(port, '0.0.0.0', () => {
  console.log(`GreenMate API running on port ${port}`);
});
