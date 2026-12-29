import { formatSubjectLabel, subjectDisplayMatches, shortSubjectId } from './subject-display';

describe('subject-display', () => {
  it('formats name and email', () => {
    expect(
      formatSubjectLabel({
        subjectId: 'u1',
        displayName: 'Admin',
        email: 'a@b.c',
      }),
    ).toBe('Admin (a@b.c)');
  });

  it('marks missing subjects', () => {
    expect(formatSubjectLabel({ subjectId: 'clseedadmin00000000000001', missing: true })).toContain('알 수 없는');
  });

  it('matches search on label and email', () => {
    expect(
      subjectDisplayMatches(
        {
          subjectId: 'u1',
          identityUserId: 'u1',
          displayName: 'Seed Admin',
          email: 'admin@voyagerss.com',
          label: 'Seed Admin (admin@voyagerss.com)',
          missing: false,
        },
        'voyagerss',
      ),
    ).toBe(true);
  });

  it('shortens long ids', () => {
    expect(shortSubjectId('clseedadmin00000000000001')).toBe('clseedadmi…');
  });
});