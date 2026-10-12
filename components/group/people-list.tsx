"use client";

import { PlusIcon } from "lucide-react";
import { MemberAvatar } from "@/components/member-avatar";
import { Button } from "@/components/ui/button";
import { useMoney } from "@/hooks/use-currency";
import { firstName } from "@/lib/names";
import { cn } from "@/lib/utils";
import { standing } from "./settle-up-dialog";
import type { Debt, Group, Settlement } from "./types";

/** Everyone else in the group, where you stand with each, and ways to act on it. */
export function PeopleList({
  group,
  debts,
  settlements,
  onAdd,
  onSettleUp,
}: {
  group: Group;
  debts: Debt[];
  settlements: Settlement[];
  onAdd: (userId: string) => void;
  onSettleUp: (userId: string) => void;
}) {
  const others = group.members.filter(
    (member) => member.userId !== group.viewerId,
  );

  return (
    <ul className="flex flex-col divide-y">
      {others.map((member) => {
        const name = firstName(member.name);
        const { net, theyOwe, iOwe, settlementWaiting } = standing(
          group.viewerId,
          member.userId,
          debts,
          settlements,
        );
        const sentByMe =
          settlementWaiting && settlementWaiting.payerId === group.viewerId;
        return (
          <li key={member.userId} className="flex items-center gap-3 py-3">
            <MemberAvatar name={member.name} image={member.image} />
            <div className="flex min-w-0 flex-1 flex-col">
              <p className="truncate font-medium">{member.name}</p>
              <p
                className={cn(
                  "truncate text-sm",
                  net > 0 && "text-owed",
                  net < 0 && "text-owe",
                  net === 0 && "text-muted-foreground",
                )}
              >
                {sentByMe ? (
                  <span className="text-muted-foreground">
                    Waiting for {name} to confirm your settle-up
                  </span>
                ) : net > 0 ? (
                  <>
                    owes you <Amount value={net} />
                  </>
                ) : net < 0 ? (
                  <>
                    you owe <Amount value={net} />
                  </>
                ) : theyOwe > 0 ? (
                  "you're even, it can cancel out"
                ) : (
                  "all square"
                )}
              </p>
            </div>
            {theyOwe > 0 || iOwe > 0 ? (
              <Button variant="outline" size="sm" onClick={() => onSettleUp(member.userId)}>
                Settle up
              </Button>
            ) : null}
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Add a qaryz with ${member.name}`}
              onClick={() => onAdd(member.userId)}
            >
              <PlusIcon />
            </Button>
          </li>
        );
      })}
    </ul>
  );
}

function Amount({ value }: { value: number }) {
  const money = useMoney();
  return <span className="font-display font-medium">{money(value)}</span>;
}
