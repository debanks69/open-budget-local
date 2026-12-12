// Business rules shared by the screens: balances, monthly totals, projects.
// Same rules as src/open_budget/services.py. Pure functions, tested in Node.

export const ACCOUNT_KINDS = { current: "Compte courant", savings: "Épargne", investment: "Investissement" };
export const PURCHASE_STATUS = { considered: "Envisagé", planned: "Prévu", bought: "Acheté", abandoned: "Abandonné" };
export const PRIORITY = { low: "Basse", medium: "Moyenne", high: "Haute" };

/** Initial balance + income - expenses - outgoing + incoming transfers. */
export function accountBalance(account, operations) {
  let balance = account.initialBalanceCents || 0;
  for (const op of operations) {
    if (op.accountId === account.id) {
      balance += op.type === "income" ? op.amountCents : -op.amountCents;
    }
    if (op.type === "transfer" && op.toAccountId === account.id) balance += op.amountCents;
  }
  return balance;
}

/** [account, balance] pairs of the active accounts, by kind then name. */
export function balancesByAccount(accounts, operations, includeArchived = false) {
  const order = Object.keys(ACCOUNT_KINDS);
  return accounts
    .filter((a) => includeArchived || !a.archived)
    .sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || a.name.localeCompare(b.name, "fr"))
    .map((a) => [a, accountBalance(a, operations)]);
}

export function kindTotal(balances, kind) {
  return balances.filter(([a]) => a.kind === kind).reduce((sum, [, b]) => sum + b, 0);
}

export function monthBounds(ym) {
  const [y, m] = ym.split("-").map(Number);
  const last = new Date(y, m, 0).getDate();
  return [`${ym}-01`, `${ym}-${String(last).padStart(2, "0")}`];
}

export function shiftMonth(ym, delta) {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/**
 * Personal expenses and income of a month. Transfers and pro operations are
 * out. A personal refund is not income: it lowers the expenses of the month
 * of the expense it pays back.
 */
export function monthSummary(operations, ym) {
  const [start, end] = monthBounds(ym);
  const byId = new Map(operations.map((op) => [op.id, op]));
  let expensesCents = 0;
  let incomeCents = 0;
  for (const op of operations) {
    if (op.isPro) continue;
    const inMonth = op.date >= start && op.date <= end;
    if (op.type === "expense" && inMonth) expensesCents += op.amountCents;
    if (op.type === "income" && !op.refundOfId && inMonth) incomeCents += op.amountCents;
    if (op.type === "income" && op.refundOfId) {
      const paid = byId.get(op.refundOfId);
      if (paid && paid.date >= start && paid.date <= end) expensesCents -= op.amountCents;
    }
  }
  const savingsRate = incomeCents > 0 ? Math.round((100 * (incomeCents - expensesCents)) / incomeCents) : null;
  return { expensesCents, incomeCents, savingsRate };
}

/** Total of the personal refunds linked to an expense. */
export function refundedCents(expense, operations) {
  return operations.filter((op) => op.refundOfId === expense.id).reduce((sum, op) => sum + op.amountCents, 0);
}

/**
 * Personal expenses that a refund may pay back: not pro, not fully refunded,
 * newest first. The expense `current` already refunds is always there.
 */
export function refundableExpenses(operations, current = null, limit = 40) {
  const list = operations
    .filter((op) => op.type === "expense" && !op.isPro && op.id !== current?.id
      && op.amountCents - refundedCents(op, operations) > 0)
    .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || "").localeCompare(a.createdAt || ""))
    .slice(0, limit);
  const own = current?.refundOfId ? operations.find((op) => op.id === current.refundOfId) : null;
  if (own && !list.includes(own)) list.push(own);
  return list;
}

/** French message if `income` cannot refund `expense`, else null. */
export function refundError(income, expense, operations) {
  if (!expense || expense.type !== "expense" || expense.isPro) return "Choisis une dépense personnelle à rembourser.";
  const others = operations.filter((op) => op.refundOfId === expense.id && op.id !== income.id)
    .reduce((sum, op) => sum + op.amountCents, 0);
  return others + income.amountCents > expense.amountCents ? "Le remboursement dépasse la dépense." : null;
}

export function projectSaved(project, contributions) {
  return contributions.filter((c) => c.projectId === project.id).reduce((sum, c) => sum + c.amountCents, 0);
}

export function projectProgress(project, saved) {
  if (project.targetCents <= 0) return 100;
  return Math.min(Math.round((100 * saved) / project.targetCents), 100);
}

/** Part of an operation not yet given to a project. */
export function unassignedCents(op, contributions) {
  const given = contributions.filter((c) => c.operationId === op.id).reduce((s, c) => s + c.amountCents, 0);
  return Math.max(op.amountCents - given, 0);
}

/** Mark pending pro expenses as paid back by this pro income. Return changed records. */
export function linkReimbursement(income, expenses) {
  return expenses.map((e) => ({ ...e, reimbursedById: income.id, reimbursementStatus: "reimbursed" }));
}
