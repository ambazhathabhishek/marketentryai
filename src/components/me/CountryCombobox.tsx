import { useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { COUNTRIES, flag } from "@/lib/me/model";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Button } from "@/components/ui/button";

/** Stores the country name (keeps compatibility with earlier free-text values). */
export function CountryCombobox({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const match = COUNTRIES.find((c) => c.name.toLowerCase() === value.trim().toLowerCase());
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" role="combobox" aria-expanded={open} className="w-full justify-between font-normal">
          <span className={value ? "" : "text-muted-foreground"}>{match ? `${flag(match.code)} ${match.name}` : value || "Select country…"}</span>
          <ChevronsUpDown className="h-4 w-4 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
        <Command>
          <CommandInput placeholder="Search countries…" />
          <CommandList>
            <CommandEmpty>No country found.</CommandEmpty>
            <CommandGroup>
              {COUNTRIES.map((c) => (
                <CommandItem key={c.code} value={c.name} onSelect={() => { onChange(c.name); setOpen(false); }}>
                  <span className="mr-2">{flag(c.code)}</span>{c.name}
                  {!c.eu && <span className="ml-2 text-[10px] uppercase text-muted-foreground">non-EU</span>}
                  {match?.code === c.code && <Check className="ml-auto h-4 w-4" />}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
