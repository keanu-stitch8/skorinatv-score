import 'server-only';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { isOperator, operatorPassword, sessionCookie } from './operator-auth';

/** Sends visitors who are not operators to the login page (or the read-only /score graphic locally). */
export async function requireOperatorPage() {
  const host = (await headers()).get('host');
  const token = (await cookies()).get(sessionCookie)?.value;
  if (!isOperator({ host, token })) redirect(operatorPassword() ? '/login' : '/score');
}
