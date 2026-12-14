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
    logLevel: 'info'
  }
};
