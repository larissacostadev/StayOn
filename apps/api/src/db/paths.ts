import '../lib/config.js';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const API_ROOT = join(here, '..', '..');
export const DATA_DIR = process.env.STAYON_DATA_DIR ?? join(API_ROOT, 'data');
export const DB_PATH = process.env.STAYON_DB ?? join(DATA_DIR, 'stayon.db');
export const UPLOADS_DIR = process.env.STAYON_UPLOADS ?? join(API_ROOT, 'uploads');
