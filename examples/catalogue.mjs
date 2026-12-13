// Public sample used when the application has not configured a file.
export const catalogue = Object.freeze([
  Object.freeze({ id: 'lamp-1', name: 'Desk lamp' }),
  Object.freeze({ id: 'chair-1', name: 'Reading chair' }),
]);

export function searchCatalogue({ query }, rows = catalogue, searchField = 'name') {
  const term = query.toLowerCase();
  return rows.filter(item => item[searchField].toLowerCase().includes(term))
    .map(item => ({ ...item }));
}
