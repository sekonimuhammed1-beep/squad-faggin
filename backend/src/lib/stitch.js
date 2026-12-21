// Fetch related rows with separate queries and stitch in JS.
// (Avoids PostgREST relational embedding ambiguity after migration 002
// added composite FKs alongside the original single-column FKs.)

/** Attach each product's inventory row as `inventory` (or null). */
export async function attachInventory(supabase, products) {
  if (!products?.length) return products;
  const ids = products.map((p) => p.id);
  const { data, error } = await supabase.from('inventory').select('*').in('product_id', ids);
  if (error) throw error;
  const byProduct = new Map((data || []).map((row) => [row.product_id, row]));
  return products.map((p) => ({ ...p, inventory: byProduct.get(p.id) ?? null }));
}

/** Attach line items to sales/purchases rows as `items`. itemFk = 'sale_id' | 'purchase_id'. */
export async function attachItems(supabase, rows, itemsTable, itemFk) {
  if (!rows?.length) return rows;
  const ids = rows.map((r) => r.id);
  const { data, error } = await supabase.from(itemsTable).select('*').in(itemFk, ids);
  if (error) throw error;
  const byParent = new Map();
  for (const item of data || []) {
    const key = item[itemFk];
    if (!byParent.has(key)) byParent.set(key, []);
    byParent.get(key).push(item);
  }
  return rows.map((r) => ({ ...r, items: byParent.get(r.id) ?? [] }));
}

/** Attach product catalogue fields to inventory rows as `product`. */
export async function attachProducts(supabase, inventoryRows) {
  if (!inventoryRows?.length) return inventoryRows;
  const ids = [...new Set(inventoryRows.map((r) => r.product_id))];
  const { data, error } = await supabase.from('products').select('*').in('id', ids);
  if (error) throw error;
  const byId = new Map((data || []).map((p) => [p.id, p]));
  return inventoryRows.map((r) => ({ ...r, product: byId.get(r.product_id) ?? null }));
}
