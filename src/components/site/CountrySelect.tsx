import { useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";

import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { COUNTRIES, countryFlag, searchCountries } from "@/lib/countries";
import { cn } from "@/lib/utils";

type CountrySelectProps = {
  value: string;
  onChange: (code: string) => void;
  id?: string;
  className?: string;
  placeholder?: string;
};

/**
 * Country picker with a search box: readers type a few letters instead of scrolling
 * through every country. Only ever returns a real ISO country code.
 */
export function CountrySelect({
  value,
  onChange,
  id,
  className,
  placeholder = "Select your country",
}: CountrySelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const selected = COUNTRIES.find((country) => country.code === value);
  const matches = searchCountries(query);

  const pick = (code: string) => {
    onChange(code);
    setOpen(false);
    setQuery("");
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
    >
      <PopoverTrigger
        id={id}
        className={cn(
          "flex h-11 w-full cursor-pointer items-center justify-between gap-2 whitespace-nowrap rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm ring-offset-background focus:outline-none focus:ring-1 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
      >
        <span className={cn("min-w-0 flex-1 truncate text-left", !selected && "text-muted-foreground")}>
          {selected ? `${countryFlag(selected.code)} ${selected.name}` : placeholder}
        </span>
        <ChevronsUpDown aria-hidden="true" className="h-4 w-4 shrink-0 opacity-50" />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-(--radix-popover-trigger-width) max-w-[calc(100vw-2rem)] p-0"
      >
        <Command shouldFilter={false}>
          <CommandInput
            value={query}
            onValueChange={setQuery}
            placeholder="Search your country…"
          />
          <CommandList>
            {matches.length === 0 && (
              <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                No country matches “{query}”. Try a different spelling.
              </p>
            )}
            <CommandGroup className="max-h-64 overflow-y-auto">
              {matches.map(({ code, name }) => (
                <CommandItem key={code} value={code} onSelect={() => pick(code)}>
                  <span aria-hidden="true" className="text-base leading-none">{countryFlag(code)}</span>
                  <span className="min-w-0 flex-1 truncate">{name}</span>
                  <Check
                    aria-hidden="true"
                    className={cn("h-4 w-4 shrink-0", value === code ? "opacity-100" : "opacity-0")}
                  />
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
