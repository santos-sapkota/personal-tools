import type { Day } from '../../../shared/dates';
import { addTo } from '../../../shared/numbers';
import { MONEY_GIVEN, TOGETHER } from '../model/choices';
import type { Entry, MoneyData } from '../model/types';
import { spendingOf } from './effects';

export interface FamilyTotals {
  person: string;
  total: number;
  /** Spending by category, plus money given. */
  parts: Map<string, number>;
  /** Spent on both of us, so not part of the total. */
  spentTogether: number;
}

/** What I provided for each family member in a year. */
export function familyReport({ settings, entries }: MoneyData, year: number): FamilyTotals[] {
  const totals = new Map<string, FamilyTotals>(
    settings.family.map((person) => [
      person,
      { person, total: 0, parts: new Map(), spentTogether: 0 },
    ]),
  );

  for (const entry of entries.filter((entry) => entry.date.startsWith(`${year}-`))) {
    const { spent, given, category, forWhom } = spendingOf(settings, entry);
    const person = totals.get(entry.type === 'given' ? entry.person : forWhom);
    const amount = spent + given;
    if (person && amount) {
      addTo(person.parts, entry.type === 'given' ? MONEY_GIVEN : category, amount);
      person.total += amount;
    }
    if (forWhom === TOGETHER && settings.together) {
      const partner = totals.get(settings.together);
      if (partner) partner.spentTogether += spent;
    }
  }
  return [...totals.values()];
}

export interface ProjectTotals {
  name: string;
  total: number;
  parts: Map<string, number>;
  firstDay: Day;
  lastDay: Day;
}

export const projectOf = (entry: Entry): string | undefined =>
  'project' in entry ? entry.project : undefined;

/** The cost of each trip or project, newest first. */
export function projectReport({ settings, entries }: MoneyData): ProjectTotals[] {
  const projects = new Map<string, ProjectTotals>();
  for (const entry of entries) {
    const name = projectOf(entry);
    if (!name) continue;
    const { date } = entry;
    const project = projects.get(name) ?? {
      name,
      total: 0,
      parts: new Map(),
      firstDay: date,
      lastDay: date,
    };
    const { spent, given, category } = spendingOf(settings, entry);
    addTo(project.parts, entry.type === 'given' ? MONEY_GIVEN : category, spent + given);
    project.total += spent + given;
    if (date < project.firstDay) project.firstDay = date;
    if (date > project.lastDay) project.lastDay = date;
    projects.set(name, project);
  }
  return [...projects.values()].sort((a, b) => b.lastDay.localeCompare(a.lastDay));
}

/** Spending by category in a month, for everyone or for one person. */
export function spendingByCategory(
  { settings, entries }: MoneyData,
  month: string,
  person: string | null,
): Map<string, number> {
  const totals = new Map<string, number>();
  for (const entry of entries.filter((entry) => entry.date.startsWith(month))) {
    const { spent, category, forWhom } = spendingOf(settings, entry);
    if (spent && (!person || forWhom === person)) addTo(totals, category, spent);
  }
  return totals;
}
