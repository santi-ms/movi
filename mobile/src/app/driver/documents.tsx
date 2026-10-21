import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Camera, CircleCheck, FileText, Image as ImageIcon, ShieldCheck } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/ListRow';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { toast } from '@/components/ui/Toast';
import { errorMessage, Feedback } from '@/driver/components/Feedback';
import { DOCUMENTS_KEY, useDocuments } from '@/driver/features/documents/hooks';
import { api, ApiError } from '@/driver/lib/api';
import { DocumentPickError, documentTitle, pickFromCamera, pickFromLibrary, pickPdf, REQUIRED_DOCUMENTS, type PickedDocument } from '@/driver/lib/documents';
import type { DocumentKind } from '@/driver/lib/types';
import { shortDateTime } from '@/lib/format';
import { radius, useTheme } from '@/theme';

type Source = 'camera' | 'library' | 'pdf';
const pickers: Record<Source, () => Promise<PickedDocument | null>> = { camera: pickFromCamera, library: pickFromLibrary, pdf: pickPdf };

/** Carga de los cuatro documentos que se revisan para aprobar la cuenta. */
export default function Documents() {
  const t = useTheme();
  const client = useQueryClient();
  const docs = useDocuments();
  const [unavailable, setUnavailable] = useState(false);
  const refresh = () => client.invalidateQueries({ queryKey: DOCUMENTS_KEY });

  const upload = useMutation({
    mutationFn: async ({ kind, picked }: { kind: DocumentKind; picked: PickedDocument }) => {
      const previous = docs.items.filter((d) => d.kind === kind);
      const created = await api.uploadDocument({ kind, mime: picked.mime, dataBase64: picked.dataBase64 });
      // Un solo archivo por tipo: al reemplazar se borra el anterior (si falla, no pasa nada: el nuevo ya quedó cargado).
      await Promise.all(previous.map((d) => api.deleteDocument(d.id).catch(() => null)));
      return created;
    },
    onSuccess: (_, { kind }) => toast.success('Documento cargado', documentTitle(kind)),
    onError: (e) => {
      if (e instanceof ApiError && e.code === 'document_storage_unconfigured') setUnavailable(true);
      else toast.error('No pudimos cargar el documento', errorMessage(e));
    },
    onSettled: () => void refresh(),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.deleteDocument(id),
    onError: (e) => toast.error('No pudimos quitar el documento', errorMessage(e)),
    onSettled: () => void refresh(),
  });

  const choose = async (kind: DocumentKind, source: Source) => {
    try {
      const picked = await pickers[source]();
      if (picked) upload.mutate({ kind, picked });
    } catch (e) {
      toast.error('No pudimos usar ese archivo', e instanceof DocumentPickError ? e.message : 'Probá de nuevo.');
    }
  };

  const confirmRemove = (id: string, title: string) =>
    Alert.alert(`¿Quitar ${title}?`, 'Vas a tener que subirlo de nuevo para que lo revisemos.', [
      { text: 'Volver', style: 'cancel' },
      { text: 'Quitar', style: 'destructive', onPress: () => remove.mutate(id) },
    ]);

  const uploadingKind = upload.isPending ? upload.variables?.kind : null;

  return (
    <Screen
      title="Tus documentos"
      subtitle={`${docs.done} de ${docs.total} cargados. Los revisamos para aprobar tu cuenta.`}
      contentGap={14}
      footer={
        <Button
          title={docs.complete ? 'Listo' : 'Seguir después'}
          variant={docs.complete ? 'accent' : 'secondary'}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/driver/pending'))}
        />
      }>
      <View style={{ flexDirection: 'row', gap: 12, padding: 14, borderRadius: radius.md, backgroundColor: t.bgSubtle }}>
        <ShieldCheck size={22} color={t.text} strokeWidth={2.2} />
        <Text variant="footnote" style={{ flex: 1 }}>
          Se guardan cifrados. Solo los ve el equipo de MOVI para verificar tu cuenta: nunca se comparten con los pasajeros.
        </Text>
      </View>

      {unavailable ? (
        <View style={{ padding: 14, borderRadius: radius.md, backgroundColor: t.accentSoft, gap: 4 }} accessibilityRole="alert">
          <Text variant="headline">Todavía no podemos recibir documentos</Text>
          <Text variant="footnote">Estamos terminando de habilitarlo. Tu registro queda guardado: volvé en un rato y subilos desde “Tu cuenta”.</Text>
        </View>
      ) : null}

      <Feedback loading={docs.query.isPending} error={docs.query.error} retry={() => void docs.query.refetch()} />

      {docs.query.data
        ? REQUIRED_DOCUMENTS.map(({ kind, title, hint }) => {
            const doc = docs.items.find((d) => d.kind === kind);
            const busy = uploadingKind === kind;
            const locked = upload.isPending || remove.isPending;
            return (
              <Card key={kind} style={{ padding: 16, gap: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="headline">{title}</Text>
                    <Text variant="footnote" color="textSecondary">
                      {hint}
                    </Text>
                  </View>
                  {doc ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }} accessibilityLabel={`${title}: cargado`}>
                      <CircleCheck size={18} color={t.success} strokeWidth={2.4} />
                      <Text variant="caption" weight="bold" color="success">
                        Cargado
                      </Text>
                    </View>
                  ) : (
                    <Text variant="caption" weight="bold" color="textTertiary" accessibilityLabel={`${title}: falta`}>
                      Falta
                    </Text>
                  )}
                </View>
                {doc ? (
                  <Text variant="caption" color="textTertiary">
                    {shortDateTime(doc.created_at)} · {Math.max(1, Math.round(doc.size_bytes / 1024))} KB
                  </Text>
                ) : null}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  <Button size="sm" icon={Camera} title="Cámara" variant={doc ? 'secondary' : 'accent'} disabled={locked} loading={busy} onPress={() => void choose(kind, 'camera')} />
                  <Button size="sm" icon={ImageIcon} title="Galería" variant="secondary" disabled={locked} onPress={() => void choose(kind, 'library')} />
                  <Button size="sm" icon={FileText} title="PDF" variant="secondary" disabled={locked} onPress={() => void choose(kind, 'pdf')} />
                  {doc ? <Button size="sm" title="Quitar" variant="danger" disabled={locked} onPress={() => confirmRemove(doc.id, title)} /> : null}
                </View>
              </Card>
            );
          })
        : null}
    </Screen>
  );
}
