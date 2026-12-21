export function isDeployed() {
  return process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
}
