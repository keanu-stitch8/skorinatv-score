'use client';

import { AtSignIcon, PencilIcon, PlusIcon, SearchIcon, Trash2Icon, UsersIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/shadcn/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/shadcn/dialog';
import { Input } from '@/components/shadcn/input';
import { Label } from '@/components/shadcn/label';
import { Spinner } from '@/components/shadcn/spinner';
import { filterHosts } from '../lib/hosts';
import { ConfirmButton } from './confirm-button';
import { SettingsCard } from './settings-card';
import { SettingsTable } from './settings-table';
import { useHostAction, useHosts } from './use-hosts';

function HostEditor({ profile, onClose, onSaved }) {
  const save = useHostAction();
  const errors = save.error?.fields;
  function submit(event) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const host = { id: profile.id, name: values.get('name'), ig: values.get('ig') };
    save.mutate({ method: profile.id ? 'PUT' : 'POST', host }, { onSuccess: onSaved });
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !save.isPending) onClose(); }}>
      <DialogContent className="max-w-md" showCloseButton={!save.isPending}>
        <DialogTitle>{profile.id ? 'Edit host' : 'Tambah host'}</DialogTitle>
        <DialogDescription>Profil ini bisa dipilih di tab Live reaction setiap pertandingan.</DialogDescription>
        <form onSubmit={submit} className="grid gap-5">
          <div className="grid gap-2">
            <Label htmlFor="host-name">Nama host</Label>
            <Input id="host-name" name="name" defaultValue={profile.name} required maxLength={24} placeholder="Nama di layar" aria-invalid={Boolean(errors?.name)} />
            {errors?.name && <p className="text-sm text-destructive" role="alert">{errors.name}</p>}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="host-ig">Instagram</Label>
            <div className="relative">
              <AtSignIcon className="pointer-events-none absolute top-3 left-3.5 size-4 text-muted-foreground" aria-hidden="true" />
              <Input id="host-ig" className="pl-10" name="ig" defaultValue={profile.ig} required autoCapitalize="none" spellCheck={false}
                placeholder="Username atau tautan profil" aria-invalid={Boolean(errors?.ig)} />
            </div>
            {errors?.ig && <p className="text-sm text-destructive" role="alert">{errors.ig}</p>}
          </div>
          {save.error && !errors && <p role="alert" className="text-sm text-destructive">{save.error.message}</p>}
          <div className="flex justify-end gap-2">
            <DialogClose asChild><Button type="button" variant="ghost" disabled={save.isPending}>Batal</Button></DialogClose>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending && <Spinner aria-hidden="true" />}{profile.id ? 'Simpan perubahan' : 'Simpan host'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function HostDirectory() {
  const { data, isPending, isError, refetch } = useHosts();
  const remove = useHostAction();
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);
  const hosts = filterHosts(data?.hosts ?? [], search);
  return (
    <SettingsCard title="Database host" icon={UsersIcon}
      description="Pilih host di tab Live reaction. Perubahan profil di sini tidak mengubah susunan host yang sudah disimpan di pertandingan."
      actions={(
        <Button onClick={() => setEditing({})} aria-label="Tambah host" className="max-[390px]:w-action max-[390px]:px-0">
          <PlusIcon aria-hidden="true" /><span className="max-[390px]:hidden">Tambah host</span>
        </Button>
      )}>
      <div className="flex items-center justify-between gap-3">
        <div className="relative w-full max-w-sm">
          <SearchIcon className="pointer-events-none absolute top-3 left-3.5 size-4 text-muted-foreground" aria-hidden="true" />
          <Input type="search" placeholder="Cari nama atau Instagram" aria-label="Cari nama atau Instagram"
            className="rounded-full bg-secondary pl-10" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        {data && <span className="shrink-0 text-sm text-muted-foreground tabular-nums">{hosts.length === data.hosts.length ? hosts.length : `${hosts.length} dari ${data.hosts.length}`} host</span>}
      </div>
      {isPending && <p role="status" className="flex items-center justify-center gap-2 py-10 text-sm"><Spinner aria-hidden="true" />Memuat…</p>}
      {isError && <div role="alert" className="flex items-center justify-center gap-3 py-4 text-sm">Database host gagal dimuat.<Button variant="outline" onClick={() => refetch()}>Coba lagi</Button></div>}
      {data && !hosts.length && (
        <p className="border-t border-border py-10 text-center text-sm text-muted-foreground">
          {data.hosts.length ? 'Tidak ada host yang cocok.' : 'Belum ada host. Tambahkan nama dan Instagram untuk digunakan saat siaran.'}
        </p>
      )}
      {hosts.length > 0 && (
        <SettingsTable label="Database host" headers={['Nama host', 'Instagram', 'Aksi']}
          className="max-sm:[&_tr]:grid max-sm:[&_tr]:grid-cols-[minmax(0,1fr)_auto] max-sm:[&_tr]:items-center max-sm:[&_th:nth-child(2)]:sr-only">
          {hosts.map((host) => (
            <tbody key={host.id}>
              <tr>
                <td className="text-[15px] font-bold wrap-anywhere max-sm:!pb-0 sm:w-2/5">{host.name}</td>
                <td className="text-[15px] wrap-anywhere max-sm:col-start-1 max-sm:!pt-0 max-sm:text-sm">
                  <a className="hover:underline" href={`https://www.instagram.com/${host.ig}/`} target="_blank" rel="noreferrer">@{host.ig}</a>
                </td>
                <td className="max-sm:col-start-2 max-sm:row-span-2 max-sm:row-start-1">
                  <div className="flex justify-end gap-2">
                    <Button size="icon" variant="outline" aria-label={`Edit ${host.name}`} onClick={() => setEditing(host)}><PencilIcon aria-hidden="true" /></Button>
                    <ConfirmButton variant="outline" size="icon" className="text-destructive" label={`Hapus ${host.name}`}
                      title={`Hapus ${host.name}?`} description={`@${host.ig} akan dihapus dari database host. Susunan host yang sudah disimpan di pertandingan tetap sama.`}
                      confirmLabel="Hapus host" onConfirm={() => remove.mutateAsync({ method: 'DELETE', host: { id: host.id } })}>
                      <Trash2Icon aria-hidden="true" />
                    </ConfirmButton>
                  </div>
                </td>
              </tr>
            </tbody>
          ))}
        </SettingsTable>
      )}
      {editing && <HostEditor profile={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); setSearch(''); }} />}
    </SettingsCard>
  );
}
