export function effectiveMonthlyBudget(
  profileBudget: number | undefined,
  budgets: Array<{ limit: number }>,
): number {
  const profile = Math.max(0, Number(profileBudget) || 0);
  if (profile > 0) return profile;
  return budgets.reduce((sum, b) => sum + Math.max(0, Number(b.limit) || 0), 0);
}
