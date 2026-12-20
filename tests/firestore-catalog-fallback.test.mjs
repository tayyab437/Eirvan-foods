import test from 'node:test';
import assert from 'node:assert/strict';

const {
  createCatalogSnapshotHandler,
  attachPublicCatalogListeners,
  withDocId,
} = await import('../src/services/firestoreService.ts');
const {
  INITIAL_PRODUCTS,
  INITIAL_CATEGORIES,
  INITIAL_SHAHI_MIX_BOXES,
  INITIAL_SHAHI_MIX_INGREDIENTS,
  INITIAL_REVIEWS,
} = await import('../src/data/mockData.ts');

function makeDocSnap(id, data) {
  return {
    id,
    data: () => ({ ...data }),
  };
}

function makeQuerySnapshot(docs, { fromCache = false } = {}) {
  return {
    empty: docs.length === 0,
    size: docs.length,
    metadata: { fromCache, hasPendingWrites: false },
    forEach(cb) {
      for (const d of docs) cb(d);
    },
  };
}

test('1. Cold offline / empty cache snapshot preserves initial catalog fallback without overwriting', () => {
  let currentProducts = INITIAL_PRODUCTS;
  let calls = 0;

  const handleProducts = createCatalogSnapshotHandler({
    initialOrder: INITIAL_PRODUCTS,
    onData: (items) => {
      calls += 1;
      currentProducts = items;
    },
  });

  const applied = handleProducts(makeQuerySnapshot([], { fromCache: true }));
  assert.equal(applied, false);
  assert.equal(calls, 0);
  assert.equal(currentProducts.length, INITIAL_PRODUCTS.length);
  assert.equal(currentProducts[0].id, INITIAL_PRODUCTS[0].id);
});

test('2. Non-empty cached snapshot for returning offline visitors IS applied cleanly with ordering & doc ID fallback', () => {
  let currentProducts = INITIAL_PRODUCTS;

  const handleProducts = createCatalogSnapshotHandler({
    initialOrder: INITIAL_PRODUCTS,
    onData: (items) => {
      currentProducts = items;
    },
  });

  const cachedDocs = [
    makeDocSnap('prod-10', { name: 'Item Ten' }),
    makeDocSnap('prod-1', { id: 'prod-1', name: 'Item One (Cached)' }),
    makeDocSnap('prod-2', { id: 'prod-2', name: 'Item Two (Cached)' }),
  ];

  const applied = handleProducts(makeQuerySnapshot(cachedDocs, { fromCache: true }));
  assert.equal(applied, true);
  assert.deepEqual(
    currentProducts.map((p) => p.id),
    ['prod-1', 'prod-2', 'prod-10']
  );
  assert.equal(currentProducts[0].name, 'Item One (Cached)');
});

test('3. Server-backed empty snapshot (fromCache: false) IS respected as authoritative server state', () => {
  let currentProducts = INITIAL_PRODUCTS;
  let calls = 0;

  const handleProducts = createCatalogSnapshotHandler({
    initialOrder: INITIAL_PRODUCTS,
    onData: (items) => {
      calls += 1;
      currentProducts = items;
    },
  });

  const applied = handleProducts(makeQuerySnapshot([], { fromCache: false }));
  assert.equal(applied, true);
  assert.equal(calls, 1);
  assert.deepEqual(currentProducts, []);
});

test('4. Product deletions online (including deleting last product) reflect server state and never resurrect fallback offline', () => {
  let currentProducts = INITIAL_PRODUCTS;

  const handleProducts = createCatalogSnapshotHandler({
    initialOrder: INITIAL_PRODUCTS,
    onData: (items) => {
      currentProducts = items;
    },
  });

  // Initial server state with 2 products
  handleProducts(
    makeQuerySnapshot(
      [
        makeDocSnap('prod-2', { id: 'prod-2', name: 'Second' }),
        makeDocSnap('prod-1', { id: 'prod-1', name: 'First' }),
      ],
      { fromCache: false }
    )
  );
  assert.deepEqual(currentProducts.map((p) => p.id), ['prod-1', 'prod-2']);

  // Admin deletes prod-1 online
  handleProducts(
    makeQuerySnapshot([makeDocSnap('prod-2', { id: 'prod-2', name: 'Second' })], {
      fromCache: false,
    })
  );
  assert.deepEqual(currentProducts.map((p) => p.id), ['prod-2']);

  // Admin deletes the last product online
  handleProducts(makeQuerySnapshot([], { fromCache: false }));
  assert.deepEqual(currentProducts, []);

  // Subsequent offline cache snapshot reflects server-confirmed empty state instead of reverting
  const appliedLaterCache = handleProducts(makeQuerySnapshot([], { fromCache: true }));
  assert.equal(appliedLaterCache, true);
  assert.deepEqual(currentProducts, []);
});

test('5. Offline-to-online recovery: cold empty cache keeps fallback, then live server snapshot hydrates sorted data', () => {
  let state = {
    products: INITIAL_PRODUCTS,
    categories: INITIAL_CATEGORIES,
    boxes: INITIAL_SHAHI_MIX_BOXES,
    ingredients: INITIAL_SHAHI_MIX_INGREDIENTS,
    reviews: INITIAL_REVIEWS,
  };

  const listeners = new Map();
  let unsubCount = 0;

  const detach = attachPublicCatalogListeners(
    {
      db: { name: 'mock-db' },
      docFn: (_db, col, id) => ({ kind: 'doc', key: `${col}/${id}` }),
      collectionFn: (_db, col) => ({ kind: 'col', key: col }),
      queryFn: (target, filter) => ({ kind: 'query', key: target.key, filter }),
      whereFn: (field, op, value) => ({ field, op, value }),
      onSnapshotFn: (target, onNext, onErr) => {
        listeners.set(target.key, { onNext, onErr });
        return () => {
          unsubCount += 1;
        };
      },
    },
    {
      onProducts: (items) => {
        state = { ...state, products: items };
      },
      onReviews: (items) => {
        state = { ...state, reviews: items };
      },
      onSettings: () => {},
      onCategories: (items) => {
        state = { ...state, categories: items };
      },
      onShahiBoxes: (items) => {
        state = { ...state, boxes: items };
      },
      onShahiIngredients: (items) => {
        state = { ...state, ingredients: items };
      },
      onError: () => {},
    }
  );

  // Step A: Client starts offline -> Firestore SDK emits empty cached snapshots across all collections
  for (const col of ['products', 'reviews', 'categories', 'shahi_boxes', 'shahi_ingredients']) {
    listeners.get(col).onNext(makeQuerySnapshot([], { fromCache: true }));
  }
  listeners.get('public_settings/main').onNext({
    exists: () => false,
    data: () => ({}),
  });

  // Fallback data MUST remain completely intact across every storefront collection
  assert.equal(state.products.length, INITIAL_PRODUCTS.length);
  assert.equal(state.categories.length, INITIAL_CATEGORIES.length);
  assert.equal(state.boxes.length, INITIAL_SHAHI_MIX_BOXES.length);
  assert.equal(state.ingredients.length, INITIAL_SHAHI_MIX_INGREDIENTS.length);
  assert.equal(state.reviews.length, INITIAL_REVIEWS.length);

  // Step B: Network recovers -> Firestore delivers authoritative server snapshots (unsorted IDs + missing embedded id)
  listeners.get('products').onNext(
    makeQuerySnapshot(
      [
        makeDocSnap('prod-custom-99', { name: 'Live Custom Product' }),
        makeDocSnap('prod-10', { id: 'prod-10', name: 'Live Product 10' }),
        makeDocSnap('prod-2', { id: 'prod-2', name: 'Live Product 2' }),
        makeDocSnap('prod-1', { id: 'prod-1', name: 'Live Product 1' }),
      ],
      { fromCache: false }
    )
  );
  listeners.get('categories').onNext(
    makeQuerySnapshot(
      [
        makeDocSnap('honey', { name: 'Live Honey' }),
        makeDocSnap('almonds', { id: 'almonds', name: 'Live Almonds' }),
      ],
      { fromCache: false }
    )
  );
  listeners.get('shahi_boxes').onNext(
    makeQuerySnapshot([makeDocSnap('box-royal', { id: 'box-royal', name: 'Royal Live Box' })], {
      fromCache: false,
    })
  );
  listeners.get('shahi_ingredients').onNext(
    makeQuerySnapshot(
      [makeDocSnap('ing-mamra', { id: 'ing-mamra', name: 'Live Mamra' })],
      { fromCache: false }
    )
  );
  listeners.get('reviews').onNext(
    makeQuerySnapshot(
      [makeDocSnap('rev-live-1', { customerName: 'Ayesha', rating: 5, status: 'approved' })],
      { fromCache: false }
    )
  );

  // Live server data replaces fallback cleanly with editorial ordering & docSnap.id fallback
  assert.deepEqual(
    state.products.map((p) => p.id),
    ['prod-1', 'prod-2', 'prod-10', 'prod-custom-99']
  );
  assert.equal(state.products[3].name, 'Live Custom Product');
  assert.equal(state.categories[0].id, 'almonds');
  assert.equal(state.categories[1].id, 'honey');
  assert.equal(state.boxes.length, 1);
  assert.equal(state.ingredients.length, 1);
  assert.equal(state.reviews.length, 1);
  assert.equal(state.reviews[0].id, 'rev-live-1');

  // Verify cleanup unsubscribes all 6 listeners cleanly
  detach();
  assert.equal(unsubCount, 6);
});
