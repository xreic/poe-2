// Starts the dev server with on-page edit mode (see lib/edit-api.js). Usage: npm run edit -- --port=3000
// `npm run edit --port=3000` (without the `--` separator) also works: npm keeps that flag for itself and
// passes it on as the npm_config_port environment variable, so it is forwarded here.
const { spawn } = require('child_process');
const path = require('path');

const bin = path.join(__dirname, '..', 'node_modules', '@11ty', 'eleventy', 'cmd.cjs');
const args = process.argv.slice(2);
const hasPort = args.some((a) => /^--port(=|$)/.test(a));
if (!hasPort && process.env.npm_config_port) args.push('--port=' + process.env.npm_config_port);

const child = spawn(process.execPath, [bin, '--serve'].concat(args), {
  stdio: 'inherit',
  env: Object.assign({}, process.env, { POE_EDIT: '1' }),
});
console.log(
  'Edit mode: click a step, note or cue on the page to edit it. Saves write src/content/*.json.',
);
child.on('exit', (code) => process.exit(code === null ? 1 : code));
