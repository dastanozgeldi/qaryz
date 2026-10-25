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
import { formatMoney } from "@/lib/money";
import type { Draft, Group } from "./types";

function inviteText(groupName: string) {
  return `Join “${groupName}” on qaryz so we can keep track of who owes whom.`;
}

/** What goes with a one-on-one's link, in its maker's own voice. */
export function pairInviteText(draft: Draft, currency: string | null) {
  const money = formatMoney(draft.amount, currency);
  const what = draft.note ? ` (${draft.note})` : "";
  return draft.recordedBy === "lender"
    ? `I wrote down on qaryz that you owe me ${money}${what}. Open the link to approve it.`
    : `I wrote down on qaryz that I owe you ${money}${what}. Open the link to see it.`;
}

/** The group's invite link with copy and share buttons. */
export function InviteLink({ group }: { group: Group }) {
  return (
    <ShareLink
      url={inviteUrl(group.inviteCode)}
      title={group.name}
      text={inviteText(group.name)}
    />
  );
}

/** A link to send, with copy and share buttons. */
export function ShareLink({
  url,
  title,
  text,
}: {
  url: string;
  title: string;
  text: string;
}) {
  const [copied, setCopied] = useState(false);
  const canShare = typeof navigator !== "undefined" && "share" in navigator;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.add({ title: "Link copied", type: "success" });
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
      await navigator.share({ title, text, url });
    } catch {
      // Closing the share sheet rejects; nothing to do.
    }
  }

  const telegramUrl = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;

  return (
    <div className="flex flex-col gap-3">
      <InputGroup>
        <InputGroupInput
          value={url}
          readOnly
          aria-label="Link"
          onFocus={(event) => event.currentTarget.select()}
        />
        <InputGroupAddon align="inline-end">
          <InputGroupButton onClick={copy} aria-label="Copy link">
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
