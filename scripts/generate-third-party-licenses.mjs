import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lockfilePath = path.join(projectRoot, 'package-lock.json');
const outputPath = path.join(projectRoot, 'src', 'lib', 'third-party-licenses.generated.ts');
const lockfile = JSON.parse(await readFile(lockfilePath, 'utf8'));

if (!lockfile.packages || typeof lockfile.packages !== 'object') {
  throw new Error('package-lock.json does not contain package metadata.');
}

const licenses = Object.entries(lockfile.packages)
  .filter(([packagePath, metadata]) => packagePath.startsWith('node_modules/') && !metadata.dev)
  .map(([packagePath, metadata]) => {
    const packagePathSuffix = packagePath.slice(packagePath.lastIndexOf('node_modules/') + 'node_modules/'.length);
    const segments = packagePathSuffix.split('/');
    const name = segments[0].startsWith('@') ? `${segments[0]}/${segments[1]}` : segments[0];
    const license = typeof metadata.license === 'string'
      ? metadata.license
      : metadata.license?.type;

    if (!metadata.version || !license) {
      throw new Error(`Missing version or license metadata for ${packagePath}.`);
    }

    return { name, version: metadata.version, license };
  })
  .sort((left, right) => (left.name < right.name ? -1 : left.name > right.name ? 1 : 0));

await mkdir(path.dirname(outputPath), { recursive: true });
await writeFile(
  outputPath,
  `export const THIRD_PARTY_LICENSES = ${JSON.stringify(licenses, null, 2)} as const;\n`,
  'utf8'
);

console.log(`Generated license metadata for ${licenses.length} production dependencies.`);
