import { describe, expect, test } from 'vitest';
import { UTF8_BOM, csvFilename, toCsv } from '@/lib/csv';
import {
  countPeople,
  describePair,
  filterPairs,
  filterPeople,
  personMatches,
  type AdminPerson,
} from '@/lib/pairs';
import { ROSTER_LOCKED } from '@/lib/admin-messages';
import { decideRosterChange, landingWithoutProfile } from '@/lib/admin-roster';
import { emailForStudentId } from '@/lib/chula';
import { adminAddPersonSchema } from '@/lib/schemas';

function person(over: Partial<AdminPerson> = {}): AdminPerson {
  return {
    userId: 'u1',
    nickname: 'ภูมิ',
    prefix: 'นาย',
    firstName: 'ภูมิพัฒน์',
    lastName: 'ตัวอย่าง',
    faculty: 'engineering',
    year: 2,
    instagram: 'phum.eng',
    studentId: '6630000121',
    ...over,
  };
}

describe('toCsv', () => {
  test('starts with a byte order mark so Excel reads Thai correctly', () => {
    expect(toCsv([['ชื่อ']]).startsWith(UTF8_BOM)).toBe(true);
  });

  test('uses CRLF line endings', () => {
    expect(toCsv([['a'], ['b']])).toBe(`${UTF8_BOM}a\r\nb\r\n`);
  });

  test('quotes cells containing a comma, a quote or a newline', () => {
    expect(toCsv([['a,b']])).toContain('"a,b"');
    expect(toCsv([['say "hi"']])).toContain('"say ""hi"""');
    expect(toCsv([['two\nlines']])).toContain('"two\nlines"');
  });

  test('leaves ordinary cells unquoted', () => {
    expect(toCsv([['ข้าวหอม', '6730000223']])).toBe(`${UTF8_BOM}ข้าวหอม,6730000223\r\n`);
  });

  test('writes null and undefined as empty cells', () => {
    expect(toCsv([[null, undefined, 'x']])).toBe(`${UTF8_BOM},,x\r\n`);
  });

  test('numbers are written as they read', () => {
    expect(toCsv([[1, 2]])).toBe(`${UTF8_BOM}1,2\r\n`);
  });

  test('a cell that looks like a formula is neutralised', () => {
    // An Instagram handle or a name beginning with = would otherwise be
    // evaluated when the file is opened.
    const csv = toCsv([['=SUM(A1:A9)']]);
    expect(csv).toContain('"\t=SUM(A1:A9)"');
    expect(csv).not.toMatch(/,=SUM/);
  });

  test.each(['+1', '-1', '@handle'])('also neutralises a cell starting with %s', (value) => {
    expect(toCsv([[value]])).toContain(`"\t${value}"`);
  });
});

describe('csvFilename', () => {
  test('carries a sortable timestamp', () => {
    expect(csvFilename('buddy-pairs', new Date('2026-11-07T18:30:00Z'))).toBe(
      'buddy-pairs-2026-11-07-18-30.csv',
    );
  });
});

describe('describePair', () => {
  test('flags a cross-faculty link', () => {
    const pair = describePair(0, person(), person({ faculty: 'science' }));
    expect(pair.crossFaculty).toBe(true);
  });

  test('flags a same-faculty link', () => {
    const pair = describePair(0, person(), person({ faculty: 'engineering' }));
    expect(pair.crossFaculty).toBe(false);
  });

  test.each([
    ['นาย', 'นางสาว', 'mixed'],
    ['นาย', 'นาย', 'same'],
    ['ไม่ระบุ', 'นาย', 'neutral'],
    ['ไม่ระบุ', 'ไม่ระบุ', 'neutral'],
  ] as const)('%s with %s is %s', (a, b, expected) => {
    expect(describePair(0, person({ prefix: a }), person({ prefix: b })).gender).toBe(expected);
  });
});

describe('filterPairs', () => {
  const pairs = [
    describePair(
      0,
      person({ nickname: 'ภูมิ', firstName: 'ภูมิพัฒน์', lastName: 'ตัวอย่าง', studentId: '6630000121' }),
      person({ nickname: 'ข้าวหอม', firstName: 'พิมพ์ชนก', lastName: 'ใจดี', studentId: '6730000223' }),
    ),
    describePair(
      1,
      person({ nickname: 'ต้นกล้า', firstName: 'กล้า', lastName: 'ตั้งใจ', studentId: '6530000333' }),
      person({ nickname: 'มายด์', firstName: 'มายา', lastName: 'สดใส', studentId: '6730000421' }),
    ),
  ];

  test('an empty query returns everything', () => {
    expect(filterPairs(pairs, '')).toHaveLength(2);
    expect(filterPairs(pairs, '   ')).toHaveLength(2);
  });

  test('finds someone on the budder side', () => {
    expect(filterPairs(pairs, 'ภูมิ')).toHaveLength(1);
  });

  test('finds someone on the buddy side', () => {
    const found = filterPairs(pairs, 'มายด์');
    expect(found).toHaveLength(1);
    expect(found[0]!.position).toBe(1);
  });

  test('matches a nickname, a first name, a last name or a student id', () => {
    expect(filterPairs(pairs, 'ข้าวหอม')).toHaveLength(1);
    expect(filterPairs(pairs, 'พิมพ์ชนก')).toHaveLength(1);
    expect(filterPairs(pairs, 'ใจดี')).toHaveLength(1);
    expect(filterPairs(pairs, '6730000223')).toHaveLength(1);
  });

  test('matches a partial student id', () => {
    expect(filterPairs(pairs, '67300002')).toHaveLength(1);
  });

  test('ignores case and surrounding spaces', () => {
    const latin = [describePair(0, person({ nickname: 'Beam' }), person({ nickname: 'Mind' }))];
    expect(filterPairs(latin, '  bEaM ')).toHaveLength(1);
  });

  test('returns nothing when there is no match', () => {
    expect(filterPairs(pairs, 'ไม่มีคนนี้')).toHaveLength(0);
  });

  test('does not search the Instagram handle', () => {
    // The brief lists first name, last name, nickname and student ID only.
    expect(filterPairs(pairs, 'phum.eng')).toHaveLength(0);
  });
});

describe('countPeople', () => {
  test('counts the roster by prefix and by faculty', () => {
    const totals = countPeople([
      { prefix: 'นาย', faculty: 'engineering' },
      { prefix: 'นางสาว', faculty: 'science' },
      { prefix: 'ไม่ระบุ', faculty: 'pharmacy' },
      { prefix: 'นาย', faculty: 'engineering' },
    ]);

    expect(totals.total).toBe(4);
    expect(totals.byPrefix).toEqual({ นาย: 2, นางสาว: 1, ไม่ระบุ: 1 });
    expect(totals.byFaculty).toEqual({ engineering: 2, science: 1, pharmacy: 1 });
  });

  test('an empty roster counts zero everywhere rather than leaving gaps', () => {
    const totals = countPeople([]);
    expect(totals.total).toBe(0);
    expect(Object.values(totals.byPrefix)).toEqual([0, 0, 0]);
    expect(Object.values(totals.byFaculty)).toEqual([0, 0, 0]);
  });
});

describe('filterPeople', () => {
  const roster = [
    person({ userId: 'a', nickname: 'ภูมิ', firstName: 'ภูมิพัฒน์', studentId: '6630000121' }),
    person({ userId: 'b', nickname: 'ข้าวหอม', firstName: 'พิมพ์ชนก', studentId: '6730000223' }),
    person({ userId: 'c', nickname: 'ตูน', lastName: 'สดใส', studentId: '6730000333' }),
  ];

  test('an empty query returns everyone', () => {
    expect(filterPeople(roster, '')).toHaveLength(3);
    expect(filterPeople(roster, '   ')).toHaveLength(3);
  });

  test('matches a nickname, a name or a student ID', () => {
    expect(filterPeople(roster, 'ข้าวหอม').map((p) => p.userId)).toEqual(['b']);
    expect(filterPeople(roster, 'สดใส').map((p) => p.userId)).toEqual(['c']);
    expect(filterPeople(roster, '6730000223').map((p) => p.userId)).toEqual(['b']);
  });

  test('matches on a partial student ID', () => {
    expect(filterPeople(roster, '673000').map((p) => p.userId)).toEqual(['b', 'c']);
  });

  test('returns nothing when no one matches', () => {
    expect(filterPeople(roster, 'ไม่มีคนนี้')).toEqual([]);
  });

  test('does not mutate the roster it was given', () => {
    const before = [...roster];
    filterPeople(roster, 'ภูมิ');
    expect(roster).toEqual(before);
  });

  test('personMatches reads one person, not a pair', () => {
    expect(personMatches(roster[0]!, 'ภูมิ')).toBe(true);
    expect(personMatches(roster[0]!, 'ข้าวหอม')).toBe(false);
  });
});

describe('decideRosterChange', () => {
  test('allows a change when nothing has been drawn yet', () => {
    expect(decideRosterChange(null).ok).toBe(true);
  });

  test('allows a change while the draw is still a draft', () => {
    expect(decideRosterChange({ status: 'draft' }).ok).toBe(true);
  });

  test('refuses once the draw is confirmed', () => {
    const decision = decideRosterChange({ status: 'confirmed' });
    expect(decision.ok).toBe(false);
    if (decision.ok) throw new Error('expected a refusal');
    expect(decision.status).toBe(409);
    expect(decision.message).toBe(ROSTER_LOCKED);
  });
});

describe('adminAddPersonSchema', () => {
  const valid = {
    prefix: 'นางสาว',
    firstName: ' ทดสอบ ',
    lastName: 'ระบบ',
    nickname: 'เทส',
    studentId: '6730000123',
    year: '2',
    instagram: '@tester',
    messageToBudder: 'ยินดีที่ได้เจอ',
    hint1: 'ใส่แว่น',
    hint2: 'ชอบสีเขียว',
  };

  test('accepts a complete person and trims the names', () => {
    const parsed = adminAddPersonSchema.parse(valid);
    expect(parsed.firstName).toBe('ทดสอบ');
    expect(parsed.year).toBe(2);
  });

  test('stores Instagram without the leading @', () => {
    expect(adminAddPersonSchema.parse(valid).instagram).toBe('tester');
  });

  test('an empty Instagram box becomes null', () => {
    expect(adminAddPersonSchema.parse({ ...valid, instagram: '  ' }).instagram).toBeNull();
  });

  test('rejects a student ID that is not ten digits', () => {
    expect(adminAddPersonSchema.safeParse({ ...valid, studentId: '12345' }).success).toBe(false);
  });

  test('rejects a blank required field', () => {
    expect(adminAddPersonSchema.safeParse({ ...valid, hint1: '   ' }).success).toBe(false);
    expect(adminAddPersonSchema.safeParse({ ...valid, nickname: '' }).success).toBe(false);
  });

  test('rejects a year outside 1–6', () => {
    expect(adminAddPersonSchema.safeParse({ ...valid, year: '7' }).success).toBe(false);
    expect(adminAddPersonSchema.safeParse({ ...valid, year: '0' }).success).toBe(false);
  });

  test('takes no email — it is derived from the student ID', () => {
    const parsed = adminAddPersonSchema.parse({ ...valid, email: 'attacker@evil.com' });
    expect('email' in parsed).toBe(false);
    expect(emailForStudentId(parsed.studentId)).toBe('6730000123@student.chula.ac.th');
  });

  test('does not ask for the consent box a participant has to tick', () => {
    expect(adminAddPersonSchema.safeParse(valid).success).toBe(true);
  });
});

describe('landingWithoutProfile', () => {
  test('a participant with no profile is sent to register', () => {
    expect(landingWithoutProfile(false)).toBe('/register');
  });

  test('a member of the team is sent to the admin page instead', () => {
    expect(landingWithoutProfile(true)).toBe('/admin');
  });

  test('it only ever returns one of those two places', () => {
    expect(['/admin', '/register']).toContain(landingWithoutProfile(true));
    expect(['/admin', '/register']).toContain(landingWithoutProfile(false));
  });
});
