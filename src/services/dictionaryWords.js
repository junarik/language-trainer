// Dictionary metadata and stored learning context have different lifecycles.
// Editing a word must not rebuild its questions or strip any legacy fields.
// New words have no questions until learning content is created elsewhere.
export function saveWordMetadata(words, editingId, metadata, { newId, now }) {
  const { term, tags, partOfSpeech } = metadata;
  const fields = { term, tags: [...tags], partOfSpeech };
  if (editingId !== null) {
    if (!words.some(word => word.id === editingId)) throw new Error('Слово не знайдено.');
    return words.map(word => word.id === editingId ? { ...word, ...fields } : word);
  }
  return [...words, { id: newId(), createdAt: now(), ...fields, questions: [] }];
}
