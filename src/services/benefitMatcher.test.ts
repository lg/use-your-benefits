import { describe, expect, test } from 'bun:test';
import { getMatchedCredits } from './benefitMatcher';

const matchChase = (description: string, amount: number, type: string) =>
  getMatchedCredits([{ date: '2026-08-19T00:00:00.000Z', description, amount, type }], 'chase-sapphire-reserve', [])
    .map(match => match.benefitId);

describe('Chase Sapphire Reserve credit matching', () => {
  test('matches a TSA PreCheck reimbursement posted as KNOWN TRAVELER CREDIT', () => {
    expect(matchChase('KNOWN TRAVELER CREDIT', 58.75, 'Adjustment')).toEqual(['csr-global-entry']);
  });

  test('keeps the annual travel credit separate', () => {
    expect(matchChase('TRAVEL CREDIT $300/YEAR', 268.75, 'Adjustment')).toEqual(['csr-travel-credit']);
  });

  test('does not count the PreCheck purchase as a credit', () => {
    expect(matchChase('IDEMIA TSA PRECHECK', -58.75, 'Sale')).toEqual([]);
  });
});
