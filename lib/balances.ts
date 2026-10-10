import { remaining } from "@/convex/amounts";

type ActiveDebt = {
  status: string;
  lenderId: string;
  borrowerId: string;
  amount: number;
  repaid?: number;
};

/**
 * The viewer's position in a group, from what's still owed on approved
 * (active) qaryz.
 * `byPerson` is netted per counterpart: positive means they owe the viewer.
 */
export function computeBalances(viewerId: string, debts: ActiveDebt[]) {
  const byPerson = new Map<string, number>();
  for (const debt of debts) {
    if (debt.status !== "active") {
      continue;
    }
    if (debt.lenderId === viewerId) {
      byPerson.set(debt.borrowerId, (byPerson.get(debt.borrowerId) ?? 0) + remaining(debt));
    } else if (debt.borrowerId === viewerId) {
      byPerson.set(debt.lenderId, (byPerson.get(debt.lenderId) ?? 0) - remaining(debt));
    }
  }
  let owedToYou = 0;
  let youOwe = 0;
  for (const amount of byPerson.values()) {
    if (amount > 0) {
      owedToYou += amount;
    } else {
      youOwe -= amount;
    }
  }
  return { byPerson, owedToYou, youOwe, net: owedToYou - youOwe };
}
