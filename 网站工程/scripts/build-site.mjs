import { access, cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';

// The public street assets are served outside the Worker script.
const manifest = JSON.parse(await readFile('.openai/hosting.json', 'utf8'));
if (manifest.static || manifest.d1 !== 'DB') throw new Error('Worker hosting must declare DB');
await access('public/index.html');
await mkdir('dist/server', { recursive: true });
await mkdir('dist/.openai', { recursive: true });
await cp('worker/index.js', 'dist/server/index.js');
await cp('.openai/hosting.json', 'dist/.openai/hosting.json');
await cp('drizzle', 'dist/.openai/drizzle', { recursive: true });
await rm('dist/client', { recursive: true, force: true });
await cp('public', 'dist/client', { recursive: true });
const wrangler = {
  name: 'kadai-town',
  main: 'index.js',
  compatibility_date: '2026-05-15',
  assets: {
    directory: '../client',
    binding: 'ASSETS',
    html_handling: 'none',
    run_worker_first: ['/api/*'],
  },
  d1_databases: [{
    binding: 'DB',
    database_name: 'site-creator-d1',
    database_id: '00000000-0000-4000-8000-000000000000',
  }],
};
await writeFile('dist/server/wrangler.json', JSON.stringify(wrangler, null, 2) + '\n');
