import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const registry = 'https://registry.npmjs.org/';

if (!pkg.name?.startsWith('@cacic-fct/') || !pkg.version) {
  throw new Error('The package must have a CACiC scoped name and a version.');
}
if (pkg.publishConfig?.registry !== registry.slice(0, -1) || pkg.publishConfig?.access !== 'public') {
  throw new Error('The package must publish publicly to npm.');
}

const url = new URL(`${encodeURIComponent(pkg.name)}/${encodeURIComponent(pkg.version)}`, registry);
const response = await fetch(url, { signal: AbortSignal.timeout(15000) });

if (response.status === 404) {
  console.log('unpublished');
} else if (response.ok) {
  console.error(`${pkg.name}@${pkg.version} is already published; skipping publication.`);
  console.log('published');
} else {
  throw new Error(`Could not check ${pkg.name}@${pkg.version}: npm returned ${response.status}.`);
}
