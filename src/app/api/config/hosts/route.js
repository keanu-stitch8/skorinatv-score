import { json, readJson, requireOperator } from '@/modules/auth/route-guard';
import { parseHost } from '@/modules/config/lib/hosts';
import { getConfigStore } from '@/modules/config/queries/config-query';

export async function GET(request) {
  const denied = await requireOperator(request);
  if (denied) return denied;
  const hosts = await getConfigStore().listHosts();
  return json({ hosts: [...hosts].sort((a, b) => a.name.localeCompare(b.name, 'id') || a.ig.localeCompare(b.ig)) });
}

async function changeHost(request) {
  const denied = await requireOperator(request, { write: true });
  if (denied) return denied;
  const { data, response } = await readJson(request);
  if (response) return response;
  const id = request.method === 'POST' ? null : data?.id;
  if (request.method !== 'POST' && (typeof id !== 'string' || !id)) return json({ error: 'ID host tidak valid.' }, 400);
  const store = getConfigStore();
  const missing = () => json({ error: 'Host sudah tidak ada di database.' }, 404);
  if (request.method === 'DELETE') return await store.removeHost(id) ? json({ ok: true }) : missing();
  const { value, errors } = parseHost(data);
  if (errors) return json({ errors }, 422);
  const host = await store.saveHost(id, value);
  if (!host) return missing();
  if (host.conflict) return json({ errors: { ig: 'Akun Instagram ini sudah terdaftar.' } }, 409);
  return json({ host }, id ? 200 : 201);
}

export { changeHost as POST, changeHost as PUT, changeHost as DELETE };
