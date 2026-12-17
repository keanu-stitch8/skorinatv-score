'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ImagesIcon, Trash2Icon, UploadIcon } from 'lucide-react';
import { Button } from '@/components/shadcn/button';
import { Spinner } from '@/components/shadcn/spinner';
import { canvas } from '@/modules/reaction/lib/reaction-layout';
import { ConfirmButton } from './confirm-button';
import { SettingsCard } from './settings-card';
import { getJson, sendJson } from './use-matches';

const path = '/api/config/reaction-artwork';
const artworkKey = (matchId) => ['reaction-artwork', matchId ?? 'global'];
const pct = (value, total) => `${(value / total) * 100}%`;

/** The draft preview also watches this cache so replacing the artwork refreshes its frame. */
export function useReactionArtwork(matchId, enabled = true) {
  return useQuery({
    queryKey: artworkKey(matchId),
    queryFn: () => getJson(matchId ? `${path}?match=${encodeURIComponent(matchId)}` : path),
    enabled,
  });
}

/** @param {string} url @param {File | null} file */
async function changeArtwork(url, file) {
  if (!file) return sendJson(url, 'DELETE');
  const response = await fetch(url, { method: 'PUT', headers: { 'Content-Type': file.type || 'application/octet-stream' }, body: file });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.error || 'Upload gagal.');
  return body;
}

/** Camera numbers follow the same left-to-right order as the host picker. */
function Thumbnail({ artwork, slot, matchId }) {
  return (
    <div className="relative aspect-video overflow-hidden rounded-xl border border-border bg-secondary">
      {artwork ? (
        <>
          <img src={artwork.url} alt={`Artwork ${slot} host`} className="absolute inset-0 size-full" />
          {artwork.boxes.map((box, index) => (
            <span key={index} className="absolute grid place-items-center border-2 border-cool" style={{
              left: pct(box.x, canvas.width), top: pct(box.y, canvas.height),
              width: pct(box.width, canvas.width), height: pct(box.height, canvas.height),
            }}>
              <span className="grid size-6 place-items-center rounded-full bg-cool text-sm font-bold text-background">{index + 1}</span>
            </span>
          ))}
        </>
      ) : (
        <div className="absolute inset-0 grid place-items-center p-3 text-center text-sm">
          {matchId
            ? <span className="text-warn">Belum ada artwork {slot} host. /reaction kosong.</span>
            : <span className="text-muted-foreground">Belum ada artwork {slot} host.</span>}
        </div>
      )}
    </div>
  );
}

function ArtworkSlot({ matchId, slot, info }) {
  const client = useQueryClient();
  const queryKey = artworkKey(matchId);
  const own = matchId ? info.match[slot] : info.global[slot];
  const fallback = matchId && !own ? info.global[slot] : null;
  const url = matchId ? `/api/config/matches/${matchId}/reaction-artwork/${slot}` : `${path}/${slot}`;
  const change = useMutation({
    // Both writes return both slots. Apply their responses in order.
    scope: { id: queryKey.join('/') },
    mutationFn: (file) => changeArtwork(url, file),
    onSuccess: async (result) => {
      await client.cancelQueries({ queryKey });
      client.setQueryData(queryKey, result);
    },
  });

  return (
    <div className="grid min-w-0 content-start gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <b>{slot} host</b>
        {fallback && <span className="text-sm text-muted-foreground">Memakai artwork global</span>}
      </div>
      <Thumbnail artwork={own ?? fallback} slot={slot} matchId={matchId} />
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="outline">
          <label className={change.isPending ? 'pointer-events-none opacity-50' : 'cursor-pointer'}>
            {change.isPending && change.variables ? <Spinner aria-hidden="true" /> : <UploadIcon aria-hidden="true" />}
            {own ? 'Ganti' : 'Upload'}
            <input
              type="file"
              accept="image/png"
              className="sr-only"
              aria-label={`Upload artwork ${slot} host`}
              disabled={change.isPending}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) change.mutate(file);
              }}
            />
          </label>
        </Button>
        {own && (
          <ConfirmButton
            label={`Hapus artwork ${slot} host`}
            title={`Hapus artwork ${slot} host?`}
            description={matchId
              ? info.global[slot] ? 'Laga ini akan memakai artwork global.' : 'Tampilan /reaction untuk laga ini akan kosong.'
              : `/reaction akan kosong untuk laga ${slot} host yang memakai artwork global ini.`}
            confirmLabel="Hapus"
            className="text-destructive"
            disabled={change.isPending}
            onConfirm={() => change.mutateAsync(null)}
          >
            <Trash2Icon aria-hidden="true" />Hapus
          </ConfirmButton>
        )}
      </div>
      {change.error && <p className="m-0 text-sm text-destructive" role="alert">{change.error.message}</p>}
    </div>
  );
}

/** Global uploads cover both layouts. A match overrides only the slot for its saved hosts. */
export function ReactionArtworkCard({ matchId, hostCount }) {
  const slots = matchId ? [hostCount] : [3, 4];
  const enabled = !matchId || hostCount === 3 || hostCount === 4;
  const { data, error, isPending } = useReactionArtwork(matchId, enabled);
  if (!enabled) return null;

  return (
    <SettingsCard icon={ImagesIcon} title={matchId ? 'Artwork khusus laga ini' : 'Artwork live reaction'}
      description="PNG 16:9 (1920×1080), maks 4 MB. Kotak kamera harus transparan dan tidak menyentuh tepi.">
      {isPending && <p role="status" className="m-0 text-sm text-muted-foreground">Memuat…</p>}
      {error && <p role="alert" className="m-0 text-sm text-destructive">{error.message}</p>}
      {data && (
        <div className={matchId ? 'grid grid-cols-1' : 'grid grid-cols-1 gap-4 sm:grid-cols-2'}>
          {slots.map((slot) => <ArtworkSlot key={slot} matchId={matchId} slot={slot} info={data} />)}
        </div>
      )}
    </SettingsCard>
  );
}
