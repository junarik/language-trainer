// Shared page registry: labels are English translation keys, IDs are stable.
export const navigationGroups = [
  { label: 'Overview', pages: [{ id: 'dashboard', label: 'Dashboard', placeholder: true }] },
  { label: 'Learn', pages: [
    { id: 'aiLessons', label: 'AI Lessons', placeholder: true },
    { id: 'aiTraining', label: 'AI Training' },
    { id: 'myTests', label: 'My Tests', placeholder: true },
  ] },
  { label: 'Review', pages: [
    { id: 'reviewMistakes', label: 'Review Mistakes', placeholder: true },
    { id: 'dictionary', label: 'Dictionary' },
  ] },
  { label: 'Analytics', pages: [
    { id: 'history', label: 'History' },
    { id: 'statistics', label: 'Statistics', placeholder: true },
  ] },
  { label: 'Preferences', pages: [
    { id: 'trainingSettings', label: 'Training settings' },
    { id: 'lessonSettings', label: 'Lesson settings', placeholder: true },
  ] },
];
export const settingsPage = { id: 'settings', label: 'Settings' };
export const navigationPages = [...navigationGroups.flatMap(group => group.pages), settingsPage];
export const navigationPageIds = navigationPages.map(page => page.id);
