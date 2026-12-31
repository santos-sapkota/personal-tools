/** The address of each money screen. */
export const ADDRESS = {
  home: '#/money/home',
  people: '#/money/people',
  entries: '#/money/entries',
  reports: '#/money/reports',
  settings: '#/money/settings',
} as const;

export const reportAddress = (report: string) => `${ADDRESS.reports}/${report}`;

export const personAddress = (person: string) => `${ADDRESS.people}/${encodeURIComponent(person)}`;

export const accountEntriesAddress = (accountId: string) =>
  `${ADDRESS.entries}/${encodeURIComponent(accountId)}`;
