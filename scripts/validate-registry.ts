import fs from 'node:fs';
import path from 'node:path';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';

const ROOT = process.cwd();
const REGISTRY_DIR = path.join(ROOT, 'registry');
const SCHEMAS_DIR = path.join(REGISTRY_DIR, 'schemas');

function readJson(filePath: string): unknown {
  const raw = fs.readFileSync(filePath, 'utf-8');
  return JSON.parse(raw);
}

function listFiles(dirPath: string, extensions: string[]): string[] {
  if (!fs.existsSync(dirPath)) return [];
  return fs
    .readdirSync(dirPath)
    .filter((file) => extensions.some((ext) => file.endsWith(ext)))
    .sort()
    .map((file) => path.join(dirPath, file));
}

function main(): void {
  const ajv = new Ajv({ allErrors: true, strict: false });
  addFormats(ajv);

  const nationalSchema = readJson(path.join(SCHEMAS_DIR, 'national-layer.schema.json')) as object;
  const regionSchema = readJson(path.join(SCHEMAS_DIR, 'region.schema.json')) as object;
  const notesSchema = readJson(path.join(SCHEMAS_DIR, 'community-notes.schema.json')) as object;

  const validateNational = ajv.compile(nationalSchema);
  const validateRegion = ajv.compile(regionSchema);
  const validateNotes = ajv.compile(notesSchema);

  let hasErrors = false;
  let checkedFiles = 0;

  const nationalFiles = listFiles(path.join(REGISTRY_DIR, 'national'), ['.json']);
  const seenLayerIds = new Set<string>();

  for (const file of nationalFiles) {
    checkedFiles += 1;
    const data = readJson(file) as { layers?: Array<{ id: string }> };
    const valid = validateNational(data);
    if (!valid) {
      hasErrors = true;
      console.error(`INVALID [national] ${path.relative(ROOT, file)}:`);
      console.error(validateNational.errors);
      continue;
    }
    for (const layer of data.layers ?? []) {
      if (seenLayerIds.has(layer.id)) {
        hasErrors = true;
        console.error(`DUPLICATE layer id "${layer.id}" in ${path.relative(ROOT, file)}`);
      }
      seenLayerIds.add(layer.id);
    }
    console.log(`OK [national] ${path.relative(ROOT, file)} (${data.layers?.length ?? 0} layers)`);
  }

  const regionFiles = listFiles(path.join(REGISTRY_DIR, 'regions'), ['.json']);
  let hasDefault = false;
  for (const file of regionFiles) {
    checkedFiles += 1;
    const base = path.basename(file);
    if (base === '_default.json') {
      hasDefault = true;
    } else if (!/^id-[0-9]{2,4}-[a-z0-9-]+\.json$/.test(base)) {
      hasErrors = true;
      console.error(`INVALID FILENAME [regions] ${base}: harus mengikuti pola id-XX-nama.json`);
    }

    const data = readJson(file);
    const valid = validateRegion(data);
    if (!valid) {
      hasErrors = true;
      console.error(`INVALID [regions] ${path.relative(ROOT, file)}:`);
      console.error(validateRegion.errors);
    } else {
      console.log(`OK [regions] ${path.relative(ROOT, file)}`);
    }
  }

  if (!hasDefault) {
    hasErrors = true;
    console.error('MISSING [regions] registry/regions/_default.json wajib ada sebagai fallback nasional.');
  }

  const noteFiles = listFiles(path.join(REGISTRY_DIR, 'community-notes'), ['.geojson', '.json']);
  const seenNoteIds = new Set<string>();
  for (const file of noteFiles) {
    checkedFiles += 1;
    const data = readJson(file) as { features?: Array<{ properties?: { id?: string } }> };
    const valid = validateNotes(data);
    if (!valid) {
      hasErrors = true;
      console.error(`INVALID [community-notes] ${path.relative(ROOT, file)}:`);
      console.error(validateNotes.errors);
      continue;
    }
    for (const feature of data.features ?? []) {
      const id = feature.properties?.id;
      if (id && seenNoteIds.has(id)) {
        hasErrors = true;
        console.error(`DUPLICATE note id "${id}" in ${path.relative(ROOT, file)}`);
      }
      if (id) seenNoteIds.add(id);
    }
    console.log(`OK [community-notes] ${path.relative(ROOT, file)} (${data.features?.length ?? 0} notes)`);
  }

  if (hasErrors) {
    console.error('\nValidasi registry GAGAL. Perbaiki kesalahan di atas.');
    process.exit(1);
  }

  console.log(`\nValidasi registry LULUS (${checkedFiles} file tervalidasi, ${seenLayerIds.size} layer nasional, ${seenNoteIds.size} catatan warga).`);
}

main();
