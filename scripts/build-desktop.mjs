import { spawnSync } from 'node:child_process';

const env = {
  ...process.env,
  ELECTRON_BUILD: 'true',
};

const cmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const result = spawnSync(cmd, ['vite', 'build'], {
  stdio: 'inherit',
  env,
  shell: process.platform === 'win32',
});

if (result.status !== 0) {
  process.exit(result.status ?? 1);
}
