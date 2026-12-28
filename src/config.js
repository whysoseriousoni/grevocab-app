export default {
  name: 'GreVocab', storageKey: 'grevocab', lang: 'en-US', mix: true, dictionary: true, lessons: false,
  tracksTitle: 'Word lists',
  tracks: [{ id: 'gre', name: 'GRE' }, { id: 'business', name: 'Business', unit: 'terms' }, { id: 'managerial', name: 'Managerial', unit: 'terms' }],
  dirs: [['word', 'The word'], ['meaning', 'The meaning']],
  credits: 'GRE words, similar words and picture links come from the original gre-vocab project. Pictures load from Wikimedia Commons under the licence shown below each one, with wordinfo.info as a fallback. Phonetic spellings come from Wiktionary through dictionaryapi.dev (CC BY-SA 3.0).',
};
