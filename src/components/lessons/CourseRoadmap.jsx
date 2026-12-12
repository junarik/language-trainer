import React from 'react';
import { uiText } from '../../i18n/index.js';

export function CourseArtwork() {
  return <svg className="course-art" viewBox="0 0 170 112" aria-hidden="true">
    <ellipse cx="90" cy="101" rx="65" ry="7" fill="#d9ebe7" />
    <rect x="26" y="17" width="106" height="80" rx="13" fill="#e2f4f0" transform="rotate(-8 80 57)" />
    <rect x="41" y="10" width="96" height="84" rx="11" fill="white" stroke="#87c8bd" strokeWidth="2" />
    <path d="M66 31C95 31 66 55 95 55S73 79 105 79" fill="none" stroke="#a4d5ca" strokeWidth="3" strokeDasharray="4 5" />
    <circle cx="66" cy="31" r="10" fill="#168c7f" /><circle cx="95" cy="55" r="10" fill="#80c3e6" /><circle cx="105" cy="79" r="12" fill="#e8b94f" />
    <path d="m61 31 3 3 6-7m20 28 3 3 6-7" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="m105 71 2.5 5 5.5.8-4 4 1 5.5-5-2.7-5 2.7 1-5.5-4-4 5.5-.8Z" fill="#fff7da" />
    <path d="M149 22v13m-6.5-6.5h13M18 72v10m-5-5h10" stroke="#159889" strokeWidth="2.5" strokeLinecap="round" />
  </svg>;
}
function QuestionPreview({question}) {
  return <li className="course-question"><strong>{question.prompt}</strong><ol type="A">{question.choices.map((choice, i) => <li key={i} className={i === question.correctIndex ? 'course-correct' : undefined}>{choice}{i === question.correctIndex && <span> ✓</span>}</li>)}</ol><p>{question.explanation}</p></li>;
}
function MaterialPreview({material}) {
  return <div className="course-material"><p>{material.explanation}</p><dl>{material.examples.map((example, i) => <React.Fragment key={i}><dt>{example.target}</dt><dd>{example.meaning}</dd></React.Fragment>)}</dl><h4>{uiText('Practice questions')}</h4><ol>{material.practice.map((question, i) => <QuestionPreview key={i} question={question} />)}</ol></div>;
}
function AssessmentPreview({assessment}) {
  return <ol className="course-material">{assessment.questions.map((item, i) => <QuestionPreview key={i} question={item.question} />)}</ol>;
}
function RoadmapNode({title, subtitle, ready, active, children, assessment = false}) {
  return <div className={`course-node${active ? ' is-next' : ''}${ready ? ' is-ready' : ''}${assessment ? ' is-assessment' : ''}`}>
    <span className="course-node-icon" aria-hidden="true">{assessment ? '✦' : ready ? '✓' : '○'}</span>
    <div className="course-node-content"><strong>{title}</strong><p>{subtitle}</p>{children && <details><summary>{uiText('Preview material')}</summary>{children}</details>}</div>
    <span className="course-node-status">{uiText(ready ? 'Prepared' : active ? 'Next to prepare' : 'Pending')}</span>
  </div>;
}
export default function CourseRoadmap({course, next}) {
  return <div className="course-roadmap">
    {course.plan.units.map((unit, u) => {
      const state = course.units[u];
      return <article className="card course-unit" key={u}>
        <header className="course-unit-header"><div><span>{uiText('Unit {0}', u + 1)}</span><h3>{unit.title}</h3><p>{unit.objective}</p></div><span className="course-unit-count">{state.lessons.filter(Boolean).length}/{state.outline?.lessons.length ?? '–'}</span></header>
        {!state.outline ? <RoadmapNode title={uiText('Lesson outline')} subtitle={unit.focus.join(' · ')} active={next?.kind === 'outline' && next.unit === u} /> : <>
          {state.outline.lessons.map((lesson, l) => <RoadmapNode key={l} title={`${l + 1}. ${lesson.title}`} subtitle={lesson.objective} ready={!!state.lessons[l]} active={next?.kind === 'lesson' && next.unit === u && next.lesson === l}>{state.lessons[l] && <MaterialPreview material={state.lessons[l]} />}</RoadmapNode>)}
          <RoadmapNode title={uiText('Unit checkpoint')} subtitle={state.outline.checkpointObjective} assessment ready={!!state.checkpoint} active={next?.kind === 'checkpoint' && next.unit === u}>{state.checkpoint && <AssessmentPreview assessment={state.checkpoint} />}</RoadmapNode>
        </>}
      </article>;
    })}
    <article className="card course-unit course-final"><RoadmapNode title={uiText('Final assessment')} subtitle={course.plan.finalObjective} assessment ready={!!course.final} active={next?.kind === 'final'}>{course.final && <AssessmentPreview assessment={course.final} />}</RoadmapNode></article>
  </div>;
}
