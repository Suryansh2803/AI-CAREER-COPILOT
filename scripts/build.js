// The backend shares .env with Vite and may set NODE_ENV=development there.
process.env.NODE_ENV = 'production';
const { build } = await import('vite');
await build();
