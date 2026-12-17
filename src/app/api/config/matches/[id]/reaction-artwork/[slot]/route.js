import { reactionArtworkRoute } from '../../../../../../../modules/config/routes/reaction-artwork-route';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export const { GET, PUT, DELETE } = reactionArtworkRoute('match');
