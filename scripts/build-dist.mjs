import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import JSZip from 'jszip';

const root = process.cwd();
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const version = pkg.version || '1.0.0';
const versionTag = `v${version}`;

const outDir = path.join(root, 'out');
const distRoot = path.join(root, 'dist');
const versionedDir = path.join(distRoot, versionTag);
const zipPath = path.join(distRoot, `word-online-${versionTag}.zip`);

if (!fs.existsSync(outDir)) {
  console.error('Error: out/ directory does not exist. Run "npm run build" first.');
  process.exit(1);
}

fs.mkdirSync(distRoot, { recursive: true });
if (fs.existsSync(versionedDir)) {
  fs.rmSync(versionedDir, { recursive: true, force: true });
}
fs.cpSync(outDir, versionedDir, { recursive: true });

// Remove macOS .DS_Store files if any exist inside output
function cleanDsStore(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.name === '.DS_Store') {
      fs.unlinkSync(full);
    } else if (entry.isDirectory()) {
      cleanDsStore(full);
    }
  }
}
cleanDsStore(versionedDir);

let gitCommit = 'unknown';
try {
  gitCommit = execSync('git rev-parse --short HEAD', { cwd: root, encoding: 'utf8' }).trim();
} catch {
  // ignore if not in git repo
}

const builtAtIso = new Date().toISOString();
const versionInfo = {
  name: 'ورد آنلاین (Online Word)',
  version,
  tag: versionTag,
  commit: gitCommit,
  builtAtIso,
  staticExport: true,
  entryPoint: 'index.html',
};

fs.writeFileSync(
  path.join(versionedDir, 'version.json'),
  JSON.stringify(versionInfo, null, 2),
  'utf8'
);

// Update dist/versions.json registry
const versionsRegistryPath = path.join(distRoot, 'versions.json');
let registry = { latest: versionTag, releases: [] };
if (fs.existsSync(versionsRegistryPath)) {
  try {
    registry = JSON.parse(fs.readFileSync(versionsRegistryPath, 'utf8'));
  } catch {
    registry = { latest: versionTag, releases: [] };
  }
}
registry.latest = versionTag;
registry.releases = [
  versionInfo,
  ...(registry.releases || []).filter((r) => r.tag !== versionTag),
];
fs.writeFileSync(versionsRegistryPath, JSON.stringify(registry, null, 2), 'utf8');

// Package versioned release into ZIP archive for easy deployment
const zip = new JSZip();
function addDirToZip(baseDir, currentDir) {
  for (const entry of fs.readdirSync(currentDir, { withFileTypes: true })) {
    const full = path.join(currentDir, entry.name);
    const rel = path.relative(baseDir, full);
    if (entry.isDirectory()) {
      addDirToZip(baseDir, full);
    } else {
      zip.file(rel, fs.readFileSync(full));
    }
  }
}
addDirToZip(versionedDir, versionedDir);
const zipBuf = await zip.generateAsync({
  type: 'nodebuffer',
  compression: 'DEFLATE',
  compressionOptions: { level: 9 },
});
fs.writeFileSync(zipPath, zipBuf);

console.log(`Built local versioned release:`);
console.log(`  Folder: dist/${versionTag}/`);
console.log(`  Archive: dist/word-online-${versionTag}.zip (${(zipBuf.length / (1024 * 1024)).toFixed(2)} MB)`);
console.log(`  Registry: dist/versions.json`);
