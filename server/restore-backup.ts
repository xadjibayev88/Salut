// Zaxirani ochish: BACKUP_PASSWORD='…' node server/restore-backup.ts <yangi-baza.db> <fayl.vlbk | bo'laklar…>
// Mavjud faylni hech qachon ustidan yozmaydi.
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { backupPassword, inspect, MIN_PASSWORD, unseal } from './backup.ts';

const [out, ...files] = process.argv.slice(2);
try {
  if (!out || !files.length) throw new Error("Ishlatish: BACKUP_PASSWORD='…' node server/restore-backup.ts <yangi-baza.db> <fayl.vlbk…>");
  const password = backupPassword();
  if (!password) throw new Error(`BACKUP_PASSWORD berilmagan yoki ${MIN_PASSWORD} belgidan qisqa`);
  if (existsSync(out)) throw new Error(`${out} allaqachon bor — boshqa nom bering`);
  const data = await unseal(Buffer.concat(await Promise.all(files.sort().map((f) => readFile(f)))), password);
  await writeFile(out, data, { mode: 0o600, flag: 'wx' });
  const info = inspect(out);
  console.log(`Tayyor: ${out} · ${info.users} foydalanuvchi · ${info.progress} progress · baza butun`);
} catch (e) {
  console.error((e as Error).message);
  process.exitCode = 1;
}
