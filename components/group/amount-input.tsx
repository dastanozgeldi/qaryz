"use client";

import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group";
import { useCurrency } from "@/hooks/use-currency";

/**
 * The big amount field. Shows the group's currency sign on the side it's
 * written, so nobody types tenge into a group that counts in won.
 */
export function AmountInput(props: React.ComponentProps<"input">) {
  const currency = useCurrency();
  if (!currency) {
    return <Input {...props} className="h-12 font-display text-2xl md:text-2xl" />;
  }
  return (
    <InputGroup className="h-12">
      <InputGroupInput {...props} className="font-display text-2xl md:text-2xl" />
      <InputGroupAddon align={currency.after ? "inline-end" : "inline-start"}>
        <InputGroupText className="font-display text-2xl">
          {currency.symbol}
        </InputGroupText>
      </InputGroupAddon>
    </InputGroup>
  );
}
