import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Loader2, RefreshCw, Upload } from 'lucide-react';
import { Header, type NavSection } from './components/Header';
import { SearchToolbar } from './components/SearchToolbar';
import { MasonryBoard } from './components/MasonryBoard';
import { CaptureModal } from './components/CaptureModal';
import { DetailLightbox } from './components/DetailLightbox';
import {
  clearAllLocalData,
  deleteCollection,
  deleteItem,
  getAllCollections,
  getAllItems,
  isStarterSeeded,
  markStarterSeeded,
  saveCollection,
  saveCollectionsBatch,
  saveItem,
  saveItemsBatch,
} from './lib/db';
import { STARTER_COLLECTIONS, STARTER_ITEMS } from './data/starterData';
import {
  requestEmbedding,
  requestEmbeddingBatch,
  type EmbedRequestPayload,
} from './lib/embedClient';
import {
  extractBase64FromDataUrl,
  prepareImageForStorageAndEmbed,
  type ProcessedImage,
} from './lib/imageUtils';
import { cosineSimilarity } from './lib/similarity';
import type {
  BoardItem,
  Collection,
  ScoredBoardItem,
  SearchState,
} from './types/folio';

const INITIAL_SEARCH: SearchState = {
  mode: 'browse',
  queryText: '',
  queryImageUrl: null,
  anchorItemId: null,
  queryEmbedding: null,
};

function buildEmbedPayload(item: BoardItem): EmbedRequestPayload {
  const combinedText = [item.title, item.body].filter(Boolean).join(' — ').trim();
  if (item.kind === 'photo' && item.imageUrl) {
    if (item.imageUrl.startsWith('/src/assets/images/')) {
      return {
        id: item.id,
        imageAssetPath: item.imageUrl,
        text: combinedText || undefined,
      };
    }
    const parsed = extractBase64FromDataUrl(item.imageUrl);
    if (parsed) {
      return {
        id: item.id,
        imageBase64: parsed.base64,
        mimeType: parsed.mimeType,
        text: combinedText || undefined,
      };
    }
  }
  return {
    id: item.id,
    text: combinedText || 'Untitled note',
  };
}

export default function App() {
  const [items, setItems] = useState<BoardItem[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isIndexing, setIsIndexing] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [kindFilter, setKindFilter] = useState<'all' | 'photo' | 'note'>('all');
  const [activeCollectionId, setActiveCollectionId] = useState<string | null>(null);
  const [isCollectionsDrawerOpen, setIsCollectionsDrawerOpen] = useState(false);
  const [searchState, setSearchState] = useState<SearchState>(INITIAL_SEARCH);

  const [isCaptureOpen, setIsCaptureOpen] = useState(false);
  const [droppedFile, setDroppedFile] = useState<File | null>(null);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [isGlobalDragging, setIsGlobalDragging] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const dragDepthRef = useRef(0);

  const indexPendingRecords = useCallback(
    async (currentItems: BoardItem[], currentCollections: Collection[]) => {
      const pendingItems = currentItems.filter((item) => !item.embedding);
      const pendingCollections = currentCollections.filter(
        (col) => col.kind === 'smart' && !col.embedding && col.conceptPrompt
      );

      if (pendingItems.length === 0 && pendingCollections.length === 0) {
        return;
      }

      setIsIndexing(true);
      setErrorBanner(null);

      try {
        const batchInputs: EmbedRequestPayload[] = [
          ...pendingItems.map((item) => buildEmbedPayload(item)),
          ...pendingCollections.map((col) => ({
            id: `col::${col.id}`,
            text: col.conceptPrompt || col.name,
          })),
        ];

        const results = await requestEmbeddingBatch(batchInputs);
        const resultMap = new Map<string, number[]>();
        let firstError: string | null = null;

        for (const r of results) {
          if (Array.isArray(r.embedding)) {
            resultMap.set(r.id, r.embedding);
          } else if (r.error && !firstError) {
            firstError = r.error;
          }
        }

        if (pendingItems.length > 0) {
          const updatedItems = currentItems.map((item) => {
            const vec = resultMap.get(item.id);
            return vec ? { ...item, embedding: vec } : item;
          });
          setItems(updatedItems);
          const changedItems = updatedItems.filter((i) => resultMap.has(i.id));
          if (changedItems.length > 0) {
            await saveItemsBatch(changedItems);
          }
        }

        if (pendingCollections.length > 0) {
          const updatedCols = currentCollections.map((col) => {
            const vec = resultMap.get(`col::${col.id}`);
            return vec ? { ...col, embedding: vec } : col;
          });
          setCollections(updatedCols);
          const changedCols = updatedCols.filter((c) =>
            resultMap.has(`col::${c.id}`)
          );
          if (changedCols.length > 0) {
            await saveCollectionsBatch(changedCols);
          }
        }

        if (firstError) {
          setErrorBanner(firstError);
        }
      } catch (err) {
        setErrorBanner(
          err instanceof Error
            ? err.message
            : 'Unable to index board embeddings.'
        );
      } finally {
        setIsIndexing(false);
      }
    },
    []
  );

  const initializeLibrary = useCallback(async () => {
    try {
      const seeded = await isStarterSeeded();
      let storedItems = await getAllItems();
      let storedCols = await getAllCollections();

      if (!seeded && storedItems.length === 0) {
        await saveCollectionsBatch(STARTER_COLLECTIONS);
        await saveItemsBatch(STARTER_ITEMS);
        await markStarterSeeded();
        storedCols = STARTER_COLLECTIONS;
        storedItems = STARTER_ITEMS;
      }

      setCollections(storedCols);
      setItems(storedItems);
      setIsLoaded(true);

      await indexPendingRecords(storedItems, storedCols);
    } catch (err) {
      setErrorBanner(
        err instanceof Error
          ? err.message
          : 'Failed to load local inspiration library.'
      );
      setIsLoaded(true);
    }
  }, [indexPendingRecords]);

  useEffect(() => {
    void initializeLibrary();
  }, [initializeLibrary]);

  // Global drag-and-drop photo capture onto window
  useEffect(() => {
    const onDragEnter = (e: DragEvent) => {
      if (
        !isCaptureOpen &&
        e.dataTransfer?.types &&
        Array.from(e.dataTransfer.types).includes('Files')
      ) {
        dragDepthRef.current += 1;
        setIsGlobalDragging(true);
      }
    };
    const onDragOver = (e: DragEvent) => {
      if (
        !isCaptureOpen &&
        e.dataTransfer?.types &&
        Array.from(e.dataTransfer.types).includes('Files')
      ) {
        e.preventDefault();
      }
    };
    const onDragLeave = () => {
      if (dragDepthRef.current > 0) {
        dragDepthRef.current -= 1;
        if (dragDepthRef.current === 0) {
          setIsGlobalDragging(false);
        }
      }
    };
    const onDrop = (e: DragEvent) => {
      if (isCaptureOpen) return;
      e.preventDefault();
      dragDepthRef.current = 0;
      setIsGlobalDragging(false);
      const file = e.dataTransfer?.files?.[0];
      if (file && file.type.startsWith('image/')) {
        setDroppedFile(file);
        setIsCaptureOpen(true);
      }
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [isCaptureOpen]);

  const handleHeaderNav = (view: NavSection) => {
    if (view === 'collections') {
      setIsCollectionsDrawerOpen((prev) => !prev);
      return;
    }
    setKindFilter(view);
  };

  const handleTextSearch = async (query: string) => {
    setIsSearching(true);
    setErrorBanner(null);
    try {
      const queryEmbedding = await requestEmbedding({ text: query });
      setSearchState({
        mode: 'text',
        queryText: query,
        queryImageUrl: null,
        anchorItemId: null,
        queryEmbedding,
      });
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Semantic search failed.'
      );
    } finally {
      setIsSearching(false);
    }
  };

  const handleImageSearch = async (file: File) => {
    setIsSearching(true);
    setErrorBanner(null);
    try {
      const processed = await prepareImageForStorageAndEmbed(file);
      const queryEmbedding = await requestEmbedding({
        imageBase64: processed.base64,
        mimeType: processed.mimeType,
      });
      setSearchState({
        mode: 'image',
        queryText: '',
        queryImageUrl: processed.dataUrl,
        anchorItemId: null,
        queryEmbedding,
      });
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Visual similarity search failed.'
      );
    } finally {
      setIsSearching(false);
    }
  };

  const handleFindSimilar = async (item: BoardItem) => {
    setErrorBanner(null);
    let vector = item.embedding;
    if (!vector) {
      setIsSearching(true);
      try {
        vector = await requestEmbedding(buildEmbedPayload(item));
        const updated = { ...item, embedding: vector };
        await saveItem(updated);
        setItems((prev) => prev.map((i) => (i.id === item.id ? updated : i)));
      } catch (err) {
        setErrorBanner(
          err instanceof Error
            ? err.message
            : 'Could not compute similarity for this item.'
        );
        setIsSearching(false);
        return;
      } finally {
        setIsSearching(false);
      }
    }

    setSearchState({
      mode: 'similar-item',
      queryText: '',
      queryImageUrl: null,
      anchorItemId: item.id,
      queryEmbedding: vector,
    });
  };

  const handleClearSearch = () => {
    setSearchState(INITIAL_SEARCH);
  };

  const handleSavePhoto = async (data: {
    title: string;
    body: string;
    processed: ProcessedImage;
    collections: string[];
  }) => {
    const newItem: BoardItem = {
      id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      kind: 'photo',
      title: data.title,
      body: data.body,
      imageUrl: data.processed.dataUrl,
      mimeType: data.processed.mimeType,
      aspectRatio: data.processed.aspectRatio,
      collections: data.collections,
      embedding: null,
      createdAt: new Date().toISOString(),
    };

    const combinedText = [data.title, data.body].filter(Boolean).join(' — ');
    const embedding = await requestEmbedding({
      imageBase64: data.processed.base64,
      mimeType: data.processed.mimeType,
      text: combinedText || undefined,
    });

    const indexedItem: BoardItem = { ...newItem, embedding };
    await saveItem(indexedItem);
    setItems((prev) => [indexedItem, ...prev]);
  };

  const handleSaveNote = async (data: {
    title: string;
    body: string;
    collections: string[];
  }) => {
    const newItem: BoardItem = {
      id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      kind: 'note',
      title: data.title,
      body: data.body,
      collections: data.collections,
      embedding: null,
      createdAt: new Date().toISOString(),
    };

    const combinedText = [data.title, data.body].filter(Boolean).join('\n\n');
    const embedding = await requestEmbedding({ text: combinedText });

    const indexedItem: BoardItem = { ...newItem, embedding };
    await saveItem(indexedItem);
    setItems((prev) => [indexedItem, ...prev]);
  };

  const handleUpdateItem = async (
    item: BoardItem,
    updates: { title: string; body: string; collections: string[] }
  ) => {
    const textChanged =
      updates.title !== item.title || updates.body !== item.body;
    const draft: BoardItem = {
      ...item,
      title: updates.title,
      body: updates.body,
      collections: updates.collections,
    };

    let embedding = item.embedding;
    if (textChanged || !embedding) {
      embedding = await requestEmbedding(buildEmbedPayload(draft));
    }

    const updatedItem: BoardItem = { ...draft, embedding };
    await saveItem(updatedItem);
    setItems((prev) => prev.map((i) => (i.id === item.id ? updatedItem : i)));
  };

  const handleDeleteItem = async (id: string) => {
    await deleteItem(id);
    setItems((prev) => prev.filter((i) => i.id !== id));
    if (searchState.anchorItemId === id) {
      setSearchState(INITIAL_SEARCH);
    }
  };

  const handleCreateCollection = async (
    name: string,
    conceptPrompt?: string
  ) => {
    const id = `${name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')}-${Date.now().toString(36).slice(-4)}`;

    let embedding: number[] | null = null;
    if (conceptPrompt) {
      try {
        embedding = await requestEmbedding({ text: conceptPrompt });
      } catch (err) {
        setErrorBanner(
          err instanceof Error
            ? err.message
            : 'Saved collection without smart mood vector.'
        );
      }
    }

    const newCol: Collection = {
      id,
      name,
      kind: conceptPrompt ? 'smart' : 'custom',
      conceptPrompt,
      embedding,
      createdAt: new Date().toISOString(),
    };

    await saveCollection(newCol);
    setCollections((prev) => [...prev, newCol]);
    setActiveCollectionId(newCol.id);
  };

  const handleDeleteCollection = async (id: string) => {
    await deleteCollection(id);
    setCollections((prev) => prev.filter((c) => c.id !== id));
    if (activeCollectionId === id) {
      setActiveCollectionId(null);
    }
  };

  const handleResetStarterArchive = async () => {
    setConfirmReset(false);
    setSearchState(INITIAL_SEARCH);
    setActiveCollectionId(null);
    setKindFilter('all');
    await clearAllLocalData();
    await initializeLibrary();
  };

  const activeCollection = useMemo(
    () => collections.find((c) => c.id === activeCollectionId) ?? null,
    [collections, activeCollectionId]
  );

  const anchorItem = useMemo(
    () => items.find((i) => i.id === searchState.anchorItemId) ?? null,
    [items, searchState.anchorItemId]
  );

  const scoredItems = useMemo<ScoredBoardItem[]>(() => {
    // 1. Apply kind filter
    let filtered = items.filter((item) => {
      if (kindFilter !== 'all' && item.kind !== kindFilter) return false;
      if (searchState.mode === 'similar-item' && item.id === searchState.anchorItemId) {
        return false;
      }
      return true;
    });

    // 2. Apply collection filter (manual membership + semantic smart collection affinity)
    if (activeCollection) {
      if (activeCollection.kind === 'smart' && activeCollection.embedding) {
        const colVec = activeCollection.embedding;
        filtered = filtered.filter((item) => {
          if (item.collections.includes(activeCollection.id)) return true;
          if (!item.embedding) return false;
          return cosineSimilarity(item.embedding, colVec) >= 0.27;
        });
      } else {
        filtered = filtered.filter((item) =>
          item.collections.includes(activeCollection.id)
        );
      }
    }

    // 3. Rank by active search query OR smart collection affinity OR chronological
    if (searchState.mode !== 'browse' && searchState.queryEmbedding) {
      const qVec = searchState.queryEmbedding;
      const scored = filtered.map((item) => ({
        item,
        score: item.embedding ? cosineSimilarity(qVec, item.embedding) : null,
      }));
      scored.sort((a, b) => {
        if (a.score === null && b.score === null) return 0;
        if (a.score === null) return 1;
        if (b.score === null) return -1;
        return b.score - a.score;
      });
      return scored;
    }

    if (activeCollection?.kind === 'smart' && activeCollection.embedding) {
      const colVec = activeCollection.embedding;
      const scored = filtered.map((item) => ({
        item,
        score: item.embedding ? cosineSimilarity(colVec, item.embedding) : null,
      }));
      scored.sort((a, b) => {
        if (a.score === null && b.score === null) return 0;
        if (a.score === null) return 1;
        if (b.score === null) return -1;
        return b.score - a.score;
      });
      return scored;
    }

    return filtered.map((item) => ({ item, score: null }));
  }, [items, kindFilter, activeCollection, searchState]);

  const unindexedCount = useMemo(
    () => items.filter((i) => !i.embedding).length,
    [items]
  );

  const selectedEntry = useMemo(
    () => scoredItems.find((e) => e.item.id === selectedItemId) ?? null,
    [scoredItems, selectedItemId]
  );

  const selectedItemObj = useMemo(
    () =>
      selectedEntry?.item ??
      items.find((i) => i.id === selectedItemId) ??
      null,
    [selectedEntry, items, selectedItemId]
  );

  const headerNavView: NavSection = isCollectionsDrawerOpen
    ? 'collections'
    : kindFilter;

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F5F0] text-[#171614]">
      <Header
        activeView={headerNavView}
        onSelectView={handleHeaderNav}
        onOpenCapture={() => {
          setDroppedFile(null);
          setIsCaptureOpen(true);
        }}
      />

      <SearchToolbar
        searchState={searchState}
        isSearching={isSearching}
        anchorItem={anchorItem}
        collections={collections}
        activeCollectionId={activeCollectionId}
        kindFilter={kindFilter}
        totalItemsCount={items.length}
        visibleItemsCount={scoredItems.length}
        isCollectionsDrawerOpen={isCollectionsDrawerOpen}
        onToggleCollectionsDrawer={() =>
          setIsCollectionsDrawerOpen((prev) => !prev)
        }
        onTextSearch={(q) => void handleTextSearch(q)}
        onImageSearch={(file) => void handleImageSearch(file)}
        onClearSearch={handleClearSearch}
        onSelectCollection={setActiveCollectionId}
        onSelectKindFilter={setKindFilter}
        onCreateCollection={(name, concept) =>
          void handleCreateCollection(name, concept)
        }
        onDeleteCollection={(id) => void handleDeleteCollection(id)}
      />

      {/* Indexing / Error Inline Feedback */}
      {(errorBanner || (isIndexing && unindexedCount > 0)) && (
        <div className="mx-auto mb-5 w-full max-w-[1440px] px-6 md:px-10">
          {errorBanner ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <AlertCircle className="h-4 w-4 shrink-0 text-red-700" />
                <span className="break-words">{errorBanner}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {unindexedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => void indexPendingRecords(items, collections)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-red-900 px-3 py-1.5 font-medium text-white hover:bg-red-800"
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>Retry indexing ({unindexedCount})</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setErrorBanner(null)}
                  className="rounded-lg px-2.5 py-1.5 font-medium text-red-800 hover:bg-red-100"
                >
                  Dismiss
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2.5 rounded-xl border border-[#E4DFD5] bg-[#FCFBF8] px-4 py-2.5 text-xs text-[#6E6A63]">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#2563EB]" />
              <span className="tabular-nums">
                Indexing {unindexedCount} starter{' '}
                {unindexedCount === 1 ? 'item' : 'items'} for visual and mood
                similarity...
              </span>
            </div>
          )}
        </div>
      )}

      <div className="flex-1">
        {!isLoaded ? (
          <div className="mx-auto max-w-[1440px] px-6 py-16 md:px-10">
            <div className="flex items-center gap-2.5 text-sm text-[#6E6A63]">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Opening local inspiration archive...</span>
            </div>
          </div>
        ) : (
          <MasonryBoard
            scoredItems={scoredItems}
            collections={collections}
            isRankedSearch={
              searchState.mode !== 'browse' ||
              Boolean(
                activeCollection?.kind === 'smart' && activeCollection.embedding
              )
            }
            isIndexing={isIndexing}
            onSelectItem={(item) => setSelectedItemId(item.id)}
            onFindSimilar={(item) => void handleFindSimilar(item)}
            onResetFilters={() => {
              setSearchState(INITIAL_SEARCH);
              setActiveCollectionId(null);
              setKindFilter('all');
            }}
            onOpenCapture={() => {
              setDroppedFile(null);
              setIsCaptureOpen(true);
            }}
          />
        )}
      </div>

      {/* Quiet Archival Footer */}
      <footer className="border-t border-[#E4DFD5] bg-[#F7F5F0]">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-6 py-5 text-xs text-[#6E6A63] md:px-10">
          <p>
            Folio · Local browser archive · Multimodal similarity search
          </p>
          <div className="flex items-center gap-4">
            {unindexedCount > 0 && !isIndexing && (
              <button
                type="button"
                onClick={() => void indexPendingRecords(items, collections)}
                className="inline-flex items-center gap-1.5 text-[#2563EB] hover:underline"
              >
                <RefreshCw className="h-3 w-3" />
                <span>Index {unindexedCount} pending</span>
              </button>
            )}
            {confirmReset ? (
              <span className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleResetStarterArchive()}
                  className="font-medium text-red-700 hover:underline"
                >
                  Confirm reset to starter board
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="hover:text-[#171614]"
                >
                  Cancel
                </button>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="hover:text-[#171614]"
              >
                Restore starter archive
              </button>
            )}
          </div>
        </div>
      </footer>

      {/* Global Drag-and-Drop Overlay */}
      {isGlobalDragging && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-[#171614]/45 backdrop-blur-xs">
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-[#E4DFD5] bg-[#FCFBF8] px-10 py-8 shadow-2xl">
            <Upload className="h-7 w-7 text-[#2563EB]" />
            <p className="font-serif text-lg text-[#171614]">
              Drop photograph to add to Folio
            </p>
          </div>
        </div>
      )}

      <CaptureModal
        isOpen={isCaptureOpen}
        initialFile={droppedFile}
        collections={collections}
        onClose={() => {
          setIsCaptureOpen(false);
          setDroppedFile(null);
        }}
        onSavePhoto={handleSavePhoto}
        onSaveNote={handleSaveNote}
      />

      <DetailLightbox
        item={selectedItemObj}
        score={selectedEntry?.score ?? null}
        collections={collections}
        onClose={() => setSelectedItemId(null)}
        onFindSimilar={(item) => void handleFindSimilar(item)}
        onUpdateItem={handleUpdateItem}
        onDeleteItem={handleDeleteItem}
      />
    </div>
  );
}
