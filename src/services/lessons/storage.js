import { COURSE_LIBRARY_KEY, validCourse, validCourseLibrary } from './curriculum.js';
import { STUDY_DATABASES } from '../studyLanguage.js';
const empty = () => ({version: 1, courses: []});
async function openExisting(language) {
  if (!Object.hasOwn(STUDY_DATABASES, language)) throw new Error('Invalid course settings.');
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(STUDY_DATABASES[language]);
    req.onupgradeneeded = () => req.transaction.abort();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function transact(language, mode, action) {
  const db = await openExisting(language);
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('dictionary', mode);
      const store = tx.objectStore('dictionary');
      let result, failure;
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(failure || tx.error || new Error('Could not save course.'));
      const req = store.get(COURSE_LIBRARY_KEY);
      req.onsuccess = () => {
        try {
          const library = req.result ?? empty();
          if (!validCourseLibrary(library, language)) throw new Error('Invalid saved courses.');
          result = action(library, store);
        } catch (error) { failure = error; tx.abort(); }
      };
    });
  } finally { db.close(); }
}
export const readCourses = language => transact(language, 'readonly', library => library.courses);
export function updateCourseLibrary(library, course, expectedRevision, language) {
  if (!validCourseLibrary(library, language) || !validCourse(course, language)) throw new Error('Invalid saved courses.');
  const existing = library.courses.find(item => item.id === course.id);
  if ((existing?.revision ?? 0) !== expectedRevision || course.revision !== expectedRevision + 1) throw new Error('Course changed in another tab. Reopen it and try again.');
  return {version: 1, courses: [course, ...library.courses.filter(item => item.id !== course.id)]};
}
export function saveCourse(course, expectedRevision) {
  const language = course.spec.language;
  return transact(language, 'readwrite', (library, store) => {
    const next = updateCourseLibrary(library, course, expectedRevision, language);
    store.put(next, COURSE_LIBRARY_KEY);
    return next.courses;
  });
}
