import { useQuery } from '@tanstack/react-query';

import { api } from '@/driver/lib/api';
import { REQUIRED_DOCUMENTS } from '@/driver/lib/documents';
import type { DocumentKind, DriverDocument } from '@/driver/lib/types';
import { useSession } from '@/driver/store/session';

export const DOCUMENTS_KEY = ['driver', 'documents'] as const;

/** Documentos cargados del conductor y cuántos de los cuatro pedidos ya tiene. */
export function useDocuments() {
  const token = useSession((s) => s.token);
  const query = useQuery({ queryKey: DOCUMENTS_KEY, queryFn: api.documents, enabled: Boolean(token) });
  const items: DriverDocument[] = query.data?.items ?? [];
  const loaded = new Set<DocumentKind>(items.map((d) => d.kind));
  const done = REQUIRED_DOCUMENTS.filter((d) => loaded.has(d.kind)).length;
  return { query, items, done, total: REQUIRED_DOCUMENTS.length, complete: done === REQUIRED_DOCUMENTS.length };
}
