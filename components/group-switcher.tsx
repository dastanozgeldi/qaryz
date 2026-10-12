"use client";

import { useQuery } from "convex/react";
import { CheckIcon, ChevronsUpDownIcon, PlusIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { api } from "@/convex/_generated/api";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

export function GroupSwitcher({ currentGroupId }: { currentGroupId?: string }) {
  const groups = useQuery(api.groups.mine);
  const router = useRouter();
  const current = groups?.find((group) => group._id === currentGroupId);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" className="min-w-0 max-w-56 px-2" />}
      >
        <span className="truncate">{current?.name ?? "Your groups"}</span>
        <ChevronsUpDownIcon data-icon="inline-end" className="text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-64">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Your groups</DropdownMenuLabel>
          {groups?.map((group) => (
            <DropdownMenuItem
              key={group._id}
              onClick={() => router.push(`/g/${group._id}`)}
            >
              <CheckIcon
                className={cn(group._id !== currentGroupId && "invisible")}
              />
              <span className="truncate">{group.name}</span>
              {group.net !== 0 ? (
                <DropdownMenuShortcut
                  className={cn(
                    "tracking-normal tabular-nums",
                    group.net > 0 ? "text-owed" : "text-owe",
                  )}
                >
                  {group.net > 0 ? "+" : "−"}
                  {formatMoney(group.net, group.currency)}
                </DropdownMenuShortcut>
              ) : null}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem onClick={() => router.push("/new")}>
            <PlusIcon />
            New or join a group
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
