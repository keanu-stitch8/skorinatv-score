import { connection } from 'next/server';
import { saweriaInfo } from '../../../modules/config/queries/config-query';
import SaweriaGraphic from '../../../modules/reaction/components/saweria-graphic';

export const metadata = { title: 'Saweria | Skorina TV' };

export default async function SaweriaPage() {
  await connection();
  return <SaweriaGraphic initial={await saweriaInfo()} />;
}
