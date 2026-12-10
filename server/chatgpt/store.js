import { mkdir, readFile, writeFile, rename, chmod, unlink } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

// Outside the served project and all application backups. One local OS user.
export function createStore(directory = join(homedir(), '.language-trainer', 'chatgpt')) {
  const path = join(directory, 'connection.json');
  async function save(data) {
    await mkdir(directory, { recursive: true, mode: 0o700 });
    await chmod(directory, 0o700);
    const temporary = join(directory, randomUUID() + '.tmp');
    try { await writeFile(temporary, JSON.stringify(data), { mode: 0o600, flag: 'wx' }); await rename(temporary, path); await chmod(path, 0o600); }
    finally { await unlink(temporary).catch(() => {}); }
  }
  return { save, async load() {
    try { return JSON.parse(await readFile(path, 'utf8')); }
    catch (error) {
      if (error.code !== 'ENOENT') throw error;
      const data = { hostId: 'urn:uuid:' + randomUUID(), activeId: null, profiles: [] }; await save(data); return data;
    }
  } };
}
