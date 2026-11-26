import 'server-only';

import { cookies } from 'next/headers';
import { canRead, isOperator, sameOrigin, sessionCookie } from './operator-auth';

export function json(data, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

/** 401 unless a signed-in operator sent the request. Writes must also come from this origin. */
export async function requireOperator(request, { write = false } = {}) {
  const token = (await cookies()).get(sessionCookie)?.value;
  if ((write && !sameOrigin(request)) || !isOperator({ host: request.headers.get('host'), token })) {
    return json({ error: 'Sesi operator tidak valid. Login ulang di panel operator.' }, 401);
  }
  return null;
}

/** Public reads: anyone on a deployment with a password, otherwise localhost only. */
export function requireReader(request) {
  return canRead(request.headers.get('host')) ? null : json({ error: 'Endpoint ini hanya tersedia di localhost.' }, 403);
}

/** @returns {Promise<{data: any} | {response: Response}>} */
export async function readJson(request) {
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') {
    return { response: json({ error: 'Gunakan application/json.' }, 415) };
  }
  try {
    return { data: await request.json() };
  } catch {
    return { response: json({ error: 'JSON tidak valid.' }, 400) };
  }
}
