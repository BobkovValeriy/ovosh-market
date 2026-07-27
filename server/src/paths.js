import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const projectRoot = path.resolve(__dirname, '../..');

dotenv.config({ path: path.join(projectRoot, '.env') });

// На Railway сюда автоматически подставится путь подключённого Volume.
// Локально используется ./storage в корне проекта.
export const storageDir = path.resolve(
  process.env.STORAGE_DIR || process.env.RAILWAY_VOLUME_MOUNT_PATH || path.join(projectRoot, 'storage')
);

export const uploadsDir = path.join(storageDir, 'uploads');
export const storePath = path.join(storageDir, 'store.json');
export const storeTempPath = path.join(storageDir, 'store.json.tmp');
export const clientDistDir = path.join(projectRoot, 'client/dist');
