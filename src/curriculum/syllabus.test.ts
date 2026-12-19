import { describe, expect, it } from 'vitest';
import { SKILLS } from './skills';
import { SYLLABUS, validateSyllabus, type Domain } from './syllabus';

describe('syllabus', () => {
  it('places every skill in exactly one topic', () => {
    expect(
      validateSyllabus(
        SYLLABUS,
        SKILLS.map((s) => s.id),
      ),
    ).toEqual([]);
  });

  it('detects missing, duplicated and unknown skills and empty topics', () => {
    const bad: Domain[] = [
      {
        id: 'D1',
        name: 'x',
        release: 'v0',
        topics: [
          { id: 'T1', name: 'a', skillIds: ['A.ADD.1', 'Z.Z.1'], planned: [] },
          { id: 'T1', name: 'b', skillIds: ['A.ADD.1'], planned: [] },
          { id: 'T2', name: 'c', skillIds: [], planned: [] },
        ],
      },
      { id: 'D1', name: 'y', release: 'v0', topics: [] },
    ];
    const p = validateSyllabus(bad, ['A.ADD.1', 'A.MUL.1']);
    expect(p).toContain('duplicate topic ids');
    expect(p).toContain('duplicate domain ids');
    expect(p).toContain('A.ADD.1: in 2 topics');
    expect(p).toContain('A.MUL.1: in 0 topics');
    expect(p).toContain('Z.Z.1: unknown skill');
    expect(p).toContain('T2: empty topic');
  });
});
