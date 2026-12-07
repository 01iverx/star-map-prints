import { defineConfig, type Connect, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const BASE = '/star-map-prints/';

/** Redirect "/star-map-prints" to "/star-map-prints/" locally, like GitHub Pages does. */
function trailingSlash(): Plugin {
  const redirect: Connect.NextHandleFunction = (req, res, next) => {
    const [path, query] = (req.url ?? '').split('?');
    if (path === BASE.slice(0, -1) || path === '/') {
      res.statusCode = 301;
      res.setHeader('Location', BASE + (query ? `?${query}` : ''));
      res.end();
      return;
    }
    next();
  };
  return {
    name: 'trailing-slash',
    configureServer: (server) => void server.middlewares.use(redirect),
    configurePreviewServer: (server) => void server.middlewares.use(redirect),
  };
}

// Served from https://01iverx.github.io/star-map-prints/ on GitHub Pages.
export default defineConfig({
  base: BASE,
  plugins: [trailingSlash(), react()],
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
});
