import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { CURRENCIES } from "@/convex/currencies";

/**
 * A select of the currencies a group can pick. `placeholder` shows while
 * nothing is picked yet; `children` adds options after the list.
 */
export function CurrencySelect({
  placeholder,
  children,
  ...props
}: React.ComponentProps<typeof NativeSelect> & { placeholder?: string }) {
  return (
    <NativeSelect className="w-full" {...props}>
      {placeholder ? (
        <NativeSelectOption value="" disabled>
          {placeholder}
        </NativeSelectOption>
      ) : null}
      {CURRENCIES.map((currency) => (
        <NativeSelectOption key={currency.code} value={currency.code}>
          {currency.name} ({currency.symbol})
        </NativeSelectOption>
      ))}
      {children}
    </NativeSelect>
  );
}
