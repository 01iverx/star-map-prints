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

/**
 * Page-view analytics (GoatCounter, dashboard: https://01iverx.goatcounter.com), added to
 * production builds only so local dev is never counted. count.js is served from this site
 * (public/js/goatcounter.js, from arp242/goatcounter, ISC licence) because the official CDN
 * gc.zgo.at is unreachable from mainland China. Same setup as 01iverx.github.io.
 */
function analytics(): Plugin {
  return {
    name: 'goatcounter',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'script',
        attrs: { 'data-goatcounter': 'https://01iverx.goatcounter.com/count', async: true, src: `${BASE}js/goatcounter.js` },
        injectTo: 'head',
      },
    ],
  };
}

// Served from https://01iverx.github.io/star-map-prints/ on GitHub Pages.
export default defineConfig({
  base: BASE,
  plugins: [trailingSlash(), react(), analytics()],
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
});
