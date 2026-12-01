import { supabase } from '../lib/supabaseClient'
import type { BookEntry, BookSummary, OutlineUnit } from '../types'
import { rpc, offlineStore } from './rpc'
import { cacheGet, cachePut, downloadBook, isNetworkError, isPinned, pinnedBooks, removeOfflineBook } from '../lib/offlineCache'

export interface Language {
  code: string
  name: string
}

export const listLanguages = async (): Promise<Language[]> => {
  const { data, error } = await supabase.from('languages').select('code,name').order('name')
  if (error) throw error
  return data ?? []
}

export const listBooks = () => rpc<BookSummary[]>('get_book_summaries')

export async function getBook(id: string) {
  type Row = { id: string; name: string; language: string; description: string | null; is_public: boolean; owner_id: string } | null
  const kv = offlineStore()
  try {
    const { data, error } = await supabase.from('books').select('id,name,language,description,is_public,owner_id').eq('id', id).maybeSingle()
    if (error) throw error
    if (kv && isPinned(kv, id)) cachePut(kv, 'book_row', { id }, data)
    return data as Row
  } catch (e) {
    if (kv && isNetworkError(e)) { const c = cacheGet<Row>(kv, 'book_row', { id }); if (c.found) return c.data as Row }
    throw e
  }
}

/** Offline-Buch: einmal herunterladen (Gliederung + Einträge), danach ohne Netz nutzbar. Liefert die Zahl der Einträge. */
export async function downloadBookOffline(id: string): Promise<number> {
  const kv = offlineStore(); if (!kv) throw new Error('Dieser Browser kann nichts offline speichern.')
  return downloadBook(kv, id, {
    row: async () => { const { data, error } = await supabase.from('books').select('id,name,language,description,is_public,owner_id').eq('id', id).maybeSingle(); if (error) throw error; return data },
    outline: () => getOutline(id), entries: () => getBookEntries(id),
  })
}
export const isBookOffline = (id: string): boolean => { const kv = offlineStore(); return !!kv && isPinned(kv, id) }
export const offlineBookIds = (): string[] => { const kv = offlineStore(); return kv ? pinnedBooks(kv) : [] }
export const removeBookOffline = (id: string): void => { const kv = offlineStore(); if (kv) removeOfflineBook(kv, id) }

export async function createBook(name: string, language: string, description: string): Promise<string> {
  const { data, error } = await supabase
    .from('books')
    .insert({ name: name.trim(), language, description: description.trim() || null })
    .select('id')
    .single()
  if (error) throw error
  return data.id as string
}

export async function updateBook(id: string, name: string, description: string, language: string): Promise<void> {
  const { error } = await supabase
    .from('books')
    .update({ name: name.trim(), description: description.trim() || null, language })
    .eq('id', id)
  if (error) throw error
}

export async function deleteBook(id: string): Promise<void> {
  const { error } = await supabase.from('books').delete().eq('id', id)
  if (error) throw error
}

export const getOutline = (bookId: string) => rpc<OutlineUnit[]>('get_book_outline', { p_book_id: bookId })
export const getBookEntries = (bookId: string) => rpc<BookEntry[]>('get_book_entries', { p_book_id: bookId })

export const deletePage = (bookId: string, page: number) => rpc<void>('delete_page', { p_book_id: bookId, p_page_number: page })
export const deleteUnit = (bookId: string, unit: number) => rpc<void>('delete_unit', { p_book_id: bookId, p_unit_number: unit })
export const movePageToUnit = (bookId: string, page: number, unit: number) =>
  rpc<void>('move_page_to_unit', { p_book_id: bookId, p_page_number: page, p_unit_number: unit })
