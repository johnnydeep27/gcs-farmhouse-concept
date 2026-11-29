export function getReleaseConfig(env = process.env) {
  const mode = env.RELEASE_MODE ?? 'concept';
  if (mode !== 'concept') {
    throw new Error('This site supports concept mode only.');
  }

  const base = (env.SITE_BASE ?? '/').replace(/\/$/, '') || '/';
  if (base !== '/' && base !== '/gcs-farmhouse-concept') {
    throw new Error('Use the root or the farmhouse project base.');
  }

  return { mode, base };
}
