"use client";

import { CheckIcon, CopyIcon, SendIcon, Share2Icon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { toast } from "@/components/ui/toast";
import { inviteUrl } from "@/lib/invite";
import type { Group } from "./types";

function inviteText(groupName: string) {
  return `Join “${groupName}” on qaryz so we can keep track of who owes whom.`;
}

/** The invite link with copy and share buttons. */
export function InviteLink({ group }: { group: Group }) {
  const url = inviteUrl(group.inviteCode);
  const [copied, setCopied] = useState(false);
  const canShare = typeof navigator !== "undefined" && "share" in navigator;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.add({ title: "Invite link copied", type: "success" });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.add({
        title: "Couldn't copy. Select the link and copy it yourself.",
        type: "error",
      });
    }
  }

  async function share() {
    try {
      await navigator.share({
        title: group.name,
        text: inviteText(group.name),
        url,
      });
    } catch {
      // Closing the share sheet rejects; nothing to do.
    }
  }

  const telegramUrl = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(inviteText(group.name))}`;

  return (
    <div className="flex flex-col gap-3">
      <InputGroup>
        <InputGroupInput
          value={url}
          readOnly
          aria-label="Invite link"
          onFocus={(event) => event.currentTarget.select()}
        />
        <InputGroupAddon align="inline-end">
          <InputGroupButton onClick={copy} aria-label="Copy invite link">
            {copied ? <CheckIcon /> : <CopyIcon />}
            {copied ? "Copied" : "Copy"}
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          nativeButton={false}
          render={<a href={telegramUrl} target="_blank" rel="noopener noreferrer" />}
        >
          <SendIcon data-icon="inline-start" />
          Share to Telegram
        </Button>
        {canShare ? (
          <Button variant="outline" onClick={share}>
            <Share2Icon data-icon="inline-start" />
            Other apps
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export function InviteDialog({
  group,
  open,
  onOpenChange,
}: {
  group: Group;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Invite people to {group.name}</DialogTitle>
          <DialogDescription>
            Anyone with this link can join the group. Drop it in your group
            chat.
          </DialogDescription>
        </DialogHeader>
        <InviteLink group={group} />
      </DialogContent>
    </Dialog>
  );
}
