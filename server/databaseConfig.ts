function clean(value?: string) {
  return value?.trim().replace(/^(['"])(.*)\1$/, '$2').trim() || undefined;
}

export function databaseConfig(env: Record<string, string | undefined>) {
  const orbit = clean(env.ORBIT_DB_URL);
  const turso = clean(env.TURSO_DATABASE_URL);
  const url = orbit || turso;
  const authToken = clean(orbit ? env.ORBIT_DB_TOKEN : env.TURSO_AUTH_TOKEN);
  if (env.VERCEL && !url) throw Error('Thiếu ORBIT_DB_URL hoặc TURSO_DATABASE_URL trên Vercel');
  if (url && (env.VERCEL || !url.startsWith('file:'))) {
    const key = orbit ? 'ORBIT_DB_URL' : 'TURSO_DATABASE_URL';
    if (!/^(libsql|https):\/\/[^/\s]+/.test(url) || !URL.canParse(url)) {
      throw Error(key + ' không hợp lệ. Dùng URL libSQL hoặc HTTPS của cơ sở dữ liệu');
    }
    if (!authToken) throw Error('Thiếu ' + (orbit ? 'ORBIT_DB_TOKEN' : 'TURSO_AUTH_TOKEN'));
  }
  return { url, authToken };
}
