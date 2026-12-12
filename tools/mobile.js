import { spawnSync } from 'node:child_process';
import { networkInterfaces } from 'node:os';
import { renderUnicodeCompact } from 'uqr';
import { createServer } from 'vite';

// Bind only to a private interface, never to all network adapters.
const addresses = Object.entries(networkInterfaces())
  .sort(([a], [b]) => Number(b === 'en0') - Number(a === 'en0'))
  .flatMap(([, entries]) => entries)
  .filter(entry => !entry.internal && entry.family === 'IPv4' && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(entry.address))
  .map(entry => entry.address);
const host = process.env.MOBILE_HOST || addresses[0];
if (!addresses.includes(host)) {
  console.error('Join a private Wi-Fi network first. Available MOBILE_HOST addresses:', addresses.join(', ') || 'none');
  process.exit(1);
}

if (process.platform === 'darwin') {
  // macOS returns status 0 for both allowed and blocked apps. Check the running
  // executable, not the node shim on PATH, and only stop on an explicit denial.
  const firewall = (...args) => spawnSync('/usr/libexec/ApplicationFirewall/socketfilterfw', args, {
    encoding: 'utf8', timeout: 2000,
  }).stdout ?? '';
  if (firewall('--getglobalstate').includes('Firewall is enabled') &&
      firewall('--getappblocked', process.execPath).includes('is blocked.')) {
    console.error(`macOS Firewall blocks incoming connections to ${process.execPath}.`);
    console.error('In System Settings → Network → Firewall → Options, allow incoming connections for node.');
    console.error('If the setting is managed, ask your administrator for an exception. Then rerun npm run dev:mobile.');
    process.exit(1);
  }
}

const server = await createServer({ server: { host, port: 5175, strictPort: true } });
await server.listen();
const url = `http://${host}:5175/`;
console.log(`On the same trusted Wi-Fi, scan with Camera or open ${url} in Safari.`);
for (const row of renderUnicodeCompact(url, { border: 4 }).split('\n')) {
  console.log(`\x1b[97;40m${row}\x1b[0m`);
}
if (addresses.length > 1) console.log('Other interfaces: set MOBILE_HOST to', addresses.slice(1).join(' or '));
console.log('Press Ctrl+C to stop sharing the development server.');
