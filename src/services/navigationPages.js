// Shared page registry: labels are English translation keys, IDs are stable.
export const navigationGroups = [
  { label: 'Overview', pages: [{ id: 'dashboard', label: 'Dashboard', placeholder: true }, { id: 'achievements', label: 'Achievements' }] },
  { label: 'Learn', pages: [
    { id: 'aiLessons', label: 'AI Lessons' },
    { id: 'aiTraining', label: 'AI Training' },
    { id: 'myTests', label: 'My Tests' },
    { id: 'aiAssessments', label: 'AI Assessments' },
  ] },
  { label: 'Review', pages: [
    { id: 'reviewMistakes', label: 'Review Mistakes' },
    { id: 'dictionary', label: 'Dictionary' },
  ] },
  { label: 'Analytics', pages: [
    { id: 'history', label: 'History' },
  ] },
  { label: 'Preferences', pages: [
    { id: 'trainingSettings', label: 'Training settings' },
    { id: 'lessonSettings', label: 'Lesson settings', placeholder: true },
    { id: 'aiPrompts', label: 'AI Prompts' },
  ] },
];
export const settingsPage = { id: 'settings', label: 'Settings' };
export const navigationPages = [...navigationGroups.flatMap(group => group.pages), settingsPage];
export const navigationPageIds = navigationPages.map(page => page.id);
