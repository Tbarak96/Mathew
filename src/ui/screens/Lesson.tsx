import type { Lesson } from '../../pedagogy/lessons';
import { getLesson } from '../../pedagogy/lessons';
import { getSkill } from '../../curriculum/skills';
import { t } from '../strings';
import { BackButton } from './BackButton';
import { MathText } from './MathText';

/** The short learning card for one skill: idea, steps, a worked example and a habit (B-047). */
export function LessonCard({ lesson }: { lesson: Lesson }) {
  return (
    <section class="card lesson" data-testid="lesson">
      <p class="lesson-idea">
        <MathText text={lesson.idea} />
      </p>
      <div>
        <h4>{t.lesson.steps}</h4>
        <ol>
          {lesson.steps.map((s) => (
            <li key={s}>
              <MathText text={s} />
            </li>
          ))}
        </ol>
      </div>
      <div>
        <h4>{t.lesson.example}</h4>
        <p class="math lesson-example" dir="ltr">
          {lesson.example}
        </p>
      </div>
      <p class="small tip">
        <strong>{t.lesson.habit}:</strong> <MathText text={lesson.habit} />
      </p>
    </section>
  );
}

export function LessonScreen({
  skillId,
  onPractice,
  onBack,
}: {
  skillId: string;
  onPractice: () => void;
  onBack: () => void;
}) {
  const lesson = getLesson(skillId);
  return (
    <main class="screen">
      <h2>{getSkill(skillId).name}</h2>
      {lesson && <LessonCard lesson={lesson} />}
      <button class="primary big" onClick={onPractice}>
        {t.lesson.practice}
      </button>
      <BackButton onBack={onBack} />
    </main>
  );
}
