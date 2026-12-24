// server/scripts/makeCert.js
// Makes a self-signed TLS certificate for local HTTPS: server/certs/key.pem and cert.pem,
// valid for localhost and 127.0.0.1 for one year. Needs the openssl command (it comes with
// Git for Windows, macOS and most Linux systems).
//
//   npm run certs
//   SSL_KEY_FILE=certs/key.pem SSL_CERT_FILE=certs/cert.pem npm start
//
// Browsers warn about a self-signed certificate. For a real server use one from a certificate
// authority such as Let's Encrypt (see docs/DEPLOYMENT.md). The certs folder is git-ignored:
// never commit a private key.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

function makeCert(dir = path.resolve(__dirname, '../certs'), { quiet = false } = {}) {
  fs.mkdirSync(dir, { recursive: true });
  const keyFile = path.join(dir, 'key.pem');
  const certFile = path.join(dir, 'cert.pem');
  execFileSync(
    'openssl',
    [
      'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-sha256', '-days', '365',
      '-keyout', keyFile, '-out', certFile,
      '-subj', '/CN=localhost',
      '-addext', 'subjectAltName=DNS:localhost,IP:127.0.0.1',
    ],
    // MSYS_NO_PATHCONV stops Git Bash on Windows from rewriting "/CN=localhost" as a file path.
    { stdio: quiet ? 'ignore' : 'inherit', env: { ...process.env, MSYS_NO_PATHCONV: '1' } }
  );
  if (!quiet) {
    console.log(`\nMade ${keyFile}\n and ${certFile}`);
    console.log('Start the API with HTTPS:');
    console.log('  SSL_KEY_FILE=certs/key.pem SSL_CERT_FILE=certs/cert.pem npm start');
  }
  return { keyFile, certFile };
}

if (require.main === module) {
  try {
    makeCert();
  } catch (err) {
    console.error('Could not run openssl. Install it (or use Git Bash on Windows) and try again.');
    console.error(err.message);
    process.exit(1);
  }
}

module.exports = makeCert;
