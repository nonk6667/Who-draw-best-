import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const id = process.env.STEAM_APP_ID || '480';
if (!/^[1-9]\d{0,9}$/.test(id) || Number(id) > 0xffffffff) {
  console.error('STEAM_APP_ID must be a positive Steam AppID.');
  process.exit(1);
}

const cli = require.resolve('electron-builder/cli.js');
const result = spawnSync(process.execPath, [
  cli, '--win', 'dir', '--x64', '--publish', 'never',
  '-c.directories.output=release/steam',
  `-c.extraMetadata.steamAppId=${id}`,
], { stdio: 'inherit' });
if (result.status !== 0) process.exit(result.status ?? 1);

const depot = path.join('release', 'steam', 'win-unpacked');
const unpacked = path.join(depot, 'resources', 'app.asar.unpacked', 'node_modules');
for (const filename of [
  path.join(unpacked, 'steamworks.js', 'dist', 'win64', 'steam_api64.dll'),
  path.join(unpacked, 'steamworks.js', 'dist', 'win64', 'steamworksjs.win32-x64-msvc.node'),
  path.join(unpacked, '@koromix', 'koffi-win32-x64', 'win32_x64', 'koffi.node'),
]) {
  if (!existsSync(filename)) {
    console.error('Missing native Steam depot file:', filename);
    process.exit(1);
  }
}
if (existsSync(path.join(depot, 'steam_appid.txt'))) {
  console.error('steam_appid.txt must not be included in the depot.');
  process.exit(1);
}
