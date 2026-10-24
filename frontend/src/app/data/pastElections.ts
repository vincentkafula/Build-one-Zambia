import type { PastElectionType } from '../lib/api';

/**
 * Zambia's national elections since independence. These always show on the
 * results home page as slots — once an admin uploads and publishes the
 * results for one, its card goes live. Admins can also add elections that
 * aren't on this list (e.g. referendums or extra by-elections).
 */
export const KNOWN_ZAMBIAN_ELECTIONS: { year: number; type: PastElectionType; title: string; era: string }[] = [
  { year: 2021, type: 'general', title: '2021 General Election', era: 'Multi-party' },
  { year: 2016, type: 'general', title: '2016 General Election', era: 'Multi-party' },
  { year: 2015, type: 'presidential-by-election', title: '2015 Presidential By-Election', era: 'Multi-party' },
  { year: 2011, type: 'general', title: '2011 General Election', era: 'Multi-party' },
  { year: 2008, type: 'presidential-by-election', title: '2008 Presidential By-Election', era: 'Multi-party' },
  { year: 2006, type: 'general', title: '2006 General Election', era: 'Multi-party' },
  { year: 2001, type: 'general', title: '2001 General Election', era: 'Multi-party' },
  { year: 1996, type: 'general', title: '1996 General Election', era: 'Multi-party' },
  { year: 1991, type: 'general', title: '1991 General Election', era: 'Multi-party' },
  { year: 1988, type: 'general', title: '1988 General Election', era: 'One-party state' },
  { year: 1983, type: 'general', title: '1983 General Election', era: 'One-party state' },
  { year: 1978, type: 'general', title: '1978 General Election', era: 'One-party state' },
  { year: 1973, type: 'general', title: '1973 General Election', era: 'One-party state' },
  { year: 1968, type: 'general', title: '1968 General Election', era: 'Independence era' },
  { year: 1964, type: 'general', title: '1964 General Election', era: 'Independence era' },
];

export const electionId = (year: number, type: string) => `${year}-${type}`;

export const TYPE_LABELS: Record<PastElectionType, string> = {
  'general': 'General Election',
  'presidential-by-election': 'Presidential By-Election',
  'parliamentary-by-election': 'Parliamentary By-Election',
  'referendum': 'Referendum',
  'local-government': 'Local Government Election',
};
