// server/server.js
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const db = require('./config/db');
const initDb = require('./scripts/initDb');
const { verifyToken } = require('./middleware/auth');
const { sanitizeInput } = require('./middleware/sanitize');

const authRoutes = require('./routes/authRoutes');
const adminRoutes = require('./routes/adminRoutes');
const tournamentRoutes = require('./routes/tournamentRoutes');
const playerRoutes = require('./routes/playerRoutes');
const roundRoutes = require('./routes/roundRoutes');

const app = express();
const PORT = process.env.PORT || 5001;
const HTTPS_PORT = Number(process.env.HTTPS_PORT || 5443);

// Query strings are parsed flat (?a[b]=1 stays the text "a[b]"), so they can't smuggle objects.
app.set('query parser', 'simple');

// Only trust X-Forwarded-For when a proxy in front of the API sets it (TRUST_PROXY=1 for one hop).
// Trusting it otherwise lets any client pick its own IP and step around the login rate limit.
if (process.env.TRUST_PROXY) {
  const hops = Number(process.env.TRUST_PROXY);
  app.set('trust proxy', Number.isNaN(hops) ? process.env.TRUST_PROXY : hops);
}

// Browsers may only call the API from the web client's own origins. Apps and tools send no
// Origin header and are not affected. CLIENT_URL takes a comma-separated list, or * for any.
const allowedOrigins = [
  'http://localhost:3000',
  'http://localhost:8081',
  'http://localhost:19006',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:8081',
  ...String(process.env.CLIENT_URL || '').split(',').map((o) => o.trim()),
].filter(Boolean);

// HTTPS only, when the TLS is handled by a proxy in front of the API (FORCE_HTTPS=1 with
// TRUST_PROXY set). With SSL_KEY_FILE and SSL_CERT_FILE the API serves HTTPS itself and the
// plain HTTP port only redirects (see startServer).
if (process.env.FORCE_HTTPS === '1') {
  app.use((req, res, next) => {
    if (req.secure || req.path === '/api/health') return next();
    return res.redirect(308, `https://${req.hostname}${req.originalUrl}`);
  });
}

// Security headers (Helmet): Content-Security-Policy, Strict-Transport-Security, X-Content-Type-Options,
// X-Frame-Options, Referrer-Policy and others, and no X-Powered-By. The API only sends JSON, so the
// strictest content policy fits.
app.use(
  helmet({
    contentSecurityPolicy: { useDefaults: false, directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
    strictTransportSecurity: { maxAge: 31536000, includeSubDomains: true },
  })
);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-access-token'],
  })
);

app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: false, limit: '100kb' }));
app.use(sanitizeInput);

// Token verification middleware applied globally
app.use(verifyToken);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    driver: db.getDriver(),
    version: '1.0.0',
    service: 'Rosetta For All API',
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/admins', adminRoutes);
app.use('/api/tournaments', tournamentRoutes);
app.use('/api/players', playerRoutes);
app.use('/api/rounds', roundRoutes);

// 404 Handler
app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint not found', path: req.originalUrl });
});

// Global Error Handler. Bad JSON and oversized bodies are the client's fault (4xx); anything
// else is logged and answered without internal details.
app.use((err, req, res, next) => {
  const status = err.status || err.statusCode || 500;
  if (status >= 500) console.error('[UnhandledError]', err);
  let message = err.expose || status < 500 ? err.message : 'Internal Server Error';
  if (err.type === 'entity.parse.failed') message = 'The request body is not valid JSON';
  if (err.type === 'entity.too.large') message = 'The request body is too large';
  res.status(status).json({ error: message });
});

// TLS files from SSL_KEY_FILE and SSL_CERT_FILE (paths relative to server/ are fine).
// `npm run certs` makes a self-signed pair in server/certs for local use.
function loadTls() {
  const keyFile = process.env.SSL_KEY_FILE;
  const certFile = process.env.SSL_CERT_FILE;
  if (!keyFile && !certFile) return null;
  if (!keyFile || !certFile) throw new Error('Set both SSL_KEY_FILE and SSL_CERT_FILE to serve HTTPS.');
  const read = (f) => fs.readFileSync(path.resolve(__dirname, f));
  return { key: read(keyFile), cert: read(certFile) };
}

// Plain HTTP when HTTPS is on: every request is sent to the same path on HTTPS. 308 keeps the
// method and body, so a POST stays a POST.
const redirectApp = express();
redirectApp.disable('x-powered-by');
redirectApp.use((req, res) => {
  const portPart = HTTPS_PORT === 443 ? '' : `:${HTTPS_PORT}`;
  res.redirect(308, `https://${req.hostname}${portPart}${req.originalUrl}`);
});

const servers = [];

function listen(server, port) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '0.0.0.0', () => resolve(server));
  });
}

async function startServer() {
  await initDb();
  const tls = loadTls();
  let main;
  if (tls) {
    main = await listen(https.createServer(tls, app), HTTPS_PORT);
    servers.push(main, await listen(http.createServer(redirectApp), PORT));
  } else {
    main = await listen(http.createServer(app), PORT);
    servers.push(main);
  }
  const base = tls ? `https://localhost:${HTTPS_PORT}` : `http://localhost:${PORT}`;
  console.log(`=========================================`);
  console.log(`🚀 Rosetta For All Server running on ${base}`);
  if (tls) console.log(`🔒 HTTPS on port ${HTTPS_PORT}; http://localhost:${PORT} redirects to it`);
  console.log(`📡 Health Check: ${base}/api/health`);
  console.log(`🗄️ Database Driver: ${db.getDriver()}`);
  console.log(`🛡️ Rate Limiting: 10 requests / 3 minutes on /api/auth/login`);
  console.log(`=========================================`);
  // Closing the main server also closes the HTTP redirect server, if there is one.
  const close = main.close.bind(main);
  main.close = (cb) => {
    servers.filter((s) => s !== main).forEach((s) => s.close());
    return close(cb);
  };
  return main;
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error('Fatal startup error:', err);
    process.exit(1);
  });
}

module.exports = {
  app,
  startServer,
};

