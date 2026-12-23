-- Fotos de progresso do corpo: área privada, uma pasta por pessoa. Só a dona da conta lê, grava e apaga.
-- Limite de 1 MB por arquivo e só JPEG (o app reduz cada foto para 1280 px antes de enviar).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos-corpo', 'fotos-corpo', false, 1048576, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = 1048576, allowed_mime_types = array['image/jpeg'];

drop policy if exists fotos_corpo_own on storage.objects;
create policy fotos_corpo_own on storage.objects for all to authenticated
  using (bucket_id = 'fotos-corpo' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'fotos-corpo' and (storage.foldername(name))[1] = (select auth.uid())::text);
