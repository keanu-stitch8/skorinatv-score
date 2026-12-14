import { artworkRoute } from '../../../../../../modules/config/routes/artwork-route';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export const { GET, PUT, DELETE } = artworkRoute('lineup-4x3');
