import React, { useEffect, useRef, useState } from 'react';
import { uiLocale, uiText } from '../i18n/index.js';
import { readStudyLanguage } from '../services/studyLanguage.js';
import { chatgptStatus, generateWithChatGPT } from '../services/chatgptConnection.js';
import { applyCourseStage, createCourse, LEVELS, makeCourseSpec, MAX_UNITS, nextCourseStage, parseStageResponse } from '../services/lessons/curriculum.js';
import { buildLessonPrompt } from '../services/lessons/prompts.js';
import { readCourses, saveCourse } from '../services/lessons/storage.js';
import CourseRoadmap, { CourseArtwork } from '../components/lessons/CourseRoadmap.jsx';
import './ai-lessons.css';

function stageLabel(stage) {
  if (!stage) return uiText('Course materials ready');
  if (stage.kind === 'plan') return uiText('Create course plan');
  if (stage.kind === 'outline') return uiText('Plan unit {0}', stage.unit + 1);
  if (stage.kind === 'lesson') return uiText('Prepare unit {0}, lesson {1}', stage.unit + 1, stage.lesson + 1);
  if (stage.kind === 'checkpoint') return uiText('Prepare unit {0} checkpoint', stage.unit + 1);
  return uiText('Prepare final assessment');
}
export default function AILessons() {
  const language = readStudyLanguage();
  const [courses, setCourses] = useState(null);
  const [selected, setSelected] = useState(null);
  const [topic, setTopic] = useState('');
  const [level, setLevel] = useState('A2');
  const [count, setCount] = useState(3);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState('');
  const request = useRef(null);
  const readSequence = useRef(0);
  async function refresh() {
    const token = ++readSequence.current;
    try {
      const list = await readCourses(language);
      if (token === readSequence.current) { setCourses(list); setError(''); }
    } catch (e) { if (token === readSequence.current) setError(e.message); }
  }
  useEffect(() => {
    const onTab = event => {
      if (event.detail === 'aiLessons') refresh();
      else { readSequence.current++; request.current?.abort(); }
    };
    const beforeRestore = event => { if(request.current) event.preventDefault(); };
    window.addEventListener('trainer:tab', onTab);
    window.addEventListener('trainer:before-backup-restore', beforeRestore);
    if (!document.getElementById('aiLessons')?.hidden) refresh();
    return () => {readSequence.current++; request.current?.abort(); window.removeEventListener('trainer:tab', onTab); window.removeEventListener('trainer:before-backup-restore', beforeRestore);};
  }, [language]);
  const course = courses?.find(item => item.id === selected);
  const next = course && nextCourseStage(course);
  async function generate(stage, current, remaining = false) {
    if (request.current || !courses || !stage) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy({stage, saving: false}); setError('');
    try {
      const spec = current?.spec || makeCourseSpec({topic, language, level, unitCount: Number(count), explanationLanguage: uiLocale});
      const status = await chatgptStatus(controller.signal);
      controller.signal.throwIfAborted();
      if (!status.connected) throw new Error('Connect ChatGPT in Settings first.');
      do {
        controller.signal.throwIfAborted();
        setBusy({stage, saving: false});
        const context = current || spec;
        const id = crypto.randomUUID();
        const raw = await generateWithChatGPT(buildLessonPrompt(stage, context, id), status.activeId, controller.signal);
        controller.signal.throwIfAborted();
        const data = parseStageResponse(raw, id, stage, context);
        const updated = current ? applyCourseStage(current, stage, data) : createCourse(crypto.randomUUID(), context, data);
        setBusy({stage, saving: true});
        const list = await saveCourse(updated, current?.revision ?? 0);
        // A stage is durable once the transaction commits; navigation must not lose it.
        readSequence.current++;
        setCourses(list); setSelected(updated.id);
        if (!current) setTopic('');
        current = updated;
        stage = nextCourseStage(updated);
      } while (remaining && stage);
    } catch (e) { if (!controller.signal.aborted) setError(e.message); }
    finally { if (request.current === controller) {request.current = null; setBusy(null);} }
  }
  return <section id="aiLessons" role="tabpanel" aria-labelledby="aiLessonsTab" hidden>
    <header className="course-hero"><div><h2 className="workspace-page-title">{uiText('AI Lessons')}</h2><p>{uiText('Build a learning path around a real goal.')}</p><span className="course-language">{language.toUpperCase()}</span></div><CourseArtwork /></header>
    {error && <div className="library-error" role="alert">{uiText(error)} <button type="button" disabled={!!busy} onClick={refresh}>{uiText('Refresh courses')}</button><button type="button" onClick={() => window.languageTrainer?.showTab('settings')}>{uiText('Settings')}</button></div>}
    {courses === null ? (!error && <p role="status">{uiText('Loading courses…')}</p>) : <>
      <div className="course-library-bar"><button type="button" disabled={!!busy} className={!selected ? 'primary' : undefined} onClick={() => setSelected(null)}>{uiText('New course')} +</button>{courses.length > 0 && <label>{uiText('Saved courses')} <select value={selected ?? ''} disabled={!!busy} onChange={event => setSelected(event.target.value || null)}><option value="">{uiText('Select a course')}</option>{courses.map(item => <option key={item.id} value={item.id}>{item.plan.title}</option>)}</select></label>}</div>
      {!course ? <form className="card course-form" onSubmit={event => {event.preventDefault(); generate({kind: 'plan'}, null);}}>
        <h3>{uiText('What do you want to learn?')}</h3><p className="muted">{uiText('Describe a situation, topic or personal goal. AI will plan a course first.')}</p>
        <label>{uiText('Learning goal')}<textarea required maxLength={1000} rows={3} value={topic} disabled={!!busy} onChange={event => setTopic(event.target.value)} placeholder={uiText('Prepare me to order food at a restaurant or play an RPG in my study language.')} /></label>
        <div className="course-form-options"><label>{uiText('Language level')}<select value={level} disabled={!!busy} onChange={event => setLevel(event.target.value)}>{LEVELS.map(item => <option key={item}>{item}</option>)}</select></label><label>{uiText('Number of units')}<input type="number" min="1" max={MAX_UNITS} required value={count} disabled={!!busy} onChange={event => setCount(event.target.value)} /></label></div>
        <p className="muted">{uiText('Each unit ends with a checkpoint. The course ends with a cumulative assessment.')}</p><button className="primary" disabled={!!busy || !topic.trim()}>{stageLabel({kind: 'plan'})} →</button>
      </form> : <>
        <div className="card course-summary"><span className="course-language">{course.spec.level} · {uiText('{0} units', course.spec.unitCount)}</span><h3>{course.plan.title}</h3><p>{course.plan.summary}</p><p className="muted">{uiText('Materials are prepared one step at a time and saved automatically.')}</p>{next ? <><div className="course-actions"><button className="primary" disabled={!!busy} onClick={() => generate(next, course)}>{stageLabel(next)} →</button><button type="button" disabled={!!busy} onClick={() => generate(next, course, true)}>{uiText('Prepare all remaining materials')}</button></div><p className="muted">{uiText('Automatic preparation uses multiple AI requests. You can cancel and keep saved steps.')}</p></> : <strong className="course-ready">✓ {stageLabel(null)}</strong>}<p className="muted">{uiText('Preview only: interactive lessons, grading and learning progress are under development.')}</p></div>
      </>}
      {busy && <div className="card course-loading" role="status"><span className="course-spinner" aria-hidden="true"/><div><strong>{stageLabel(busy.stage)}</strong><p>{uiText(busy.saving ? 'Saving course…' : 'Preparing with ChatGPT…')}</p></div><button type="button" disabled={busy.saving} onClick={() => request.current?.abort()}>{uiText('Cancel')}</button></div>}
      {course && <CourseRoadmap course={course} next={next} />}
    </>}
  </section>;
}
