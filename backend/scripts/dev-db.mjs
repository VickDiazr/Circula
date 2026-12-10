import { spawn } from 'node:child_process';
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';

const port = Number(process.env.PGLITE_PORT ?? 5433);
const db = await PGlite.create({ extensions: { btree_gist } });
const server = new PGLiteSocketServer({ db, port, host: '127.0.0.1', maxConnections: 5 });
await server.start();

const url = `postgresql://postgres:postgres@127.0.0.1:${port}/postgres?sslmode=disable`;
const env = { ...process.env, DATABASE_URL: url };
const run = (args) =>
  new Promise((resolve, reject) => {
    spawn('npx', args, { env, stdio: 'inherit' }).on('exit', (code) =>
      code === 0 ? resolve() : reject(new Error(`npx ${args.join(' ')} terminó con código ${code}`)),
    );
  });

await run(['prisma', 'migrate', 'deploy']);
await run(['tsx', 'prisma/seed.ts']);

console.log(`\nPGlite listo. DATABASE_URL=${url}`);

const stop = async () => {
  await server.stop();
  await db.close();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
