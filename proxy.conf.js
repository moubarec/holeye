/**
 * Dev proxy: forwards /api to the local backend.
 * Change BACKEND_URL to point to another backend (e.g. staging/prod) without
 * editing source code:
 *   BACKEND_URL=https://api.example.com npm start
 */
const target = process.env.BACKEND_URL || 'http://localhost:8888';

module.exports = {
  '/api': {
    target,
    secure: false,
    changeOrigin: true,
    // The back allow-lists CORS origins (localhost:4200 in dev). When the app is opened from
    // another device (http://192.168.x.x:4200), the browser sends that LAN origin and the back
    // answers "Invalid CORS request" on POST/PUT/DELETE. The proxy makes the call same-origin,
    // so it presents the allowed dev origin instead. Override with PROXY_ORIGIN if needed.
    headers: { Origin: process.env.PROXY_ORIGIN || 'http://localhost:4200' },
    logLevel: 'info'
  }
};
