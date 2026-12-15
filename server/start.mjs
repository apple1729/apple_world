import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

mkdirSync('.local', {recursive:true});
const file = '.local/postgres-password';
if (!existsSync(file)) writeFileSync(file, randomBytes(32).toString('hex'), {flag:'wx', mode:0o600});
process.env.POSTGRES_PASSWORD = readFileSync(file,'utf8').trim();
process.env.DATABASE_URL = 'postgresql://desk:' + process.env.POSTGRES_PASSWORD + '@127.0.0.1:55437/desk';
const options = {stdio:'inherit'};
execFileSync('docker', ['compose','up','-d','--wait','db'], options);
delete process.env.POSTGRES_PASSWORD;
execFileSync(process.execPath, ['node_modules/prisma/build/index.js','migrate','deploy'], options);
await import('../server-build/main.js');
