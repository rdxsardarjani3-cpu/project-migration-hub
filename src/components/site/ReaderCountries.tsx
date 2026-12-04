import { useQuery } from "@tanstack/react-query";
import { Globe2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { countryFlag, countryName, isValidCountry } from "@/lib/countries";

/** Only aggregate, self-selected signup countries; never individual reader data. */
export function ReaderCountries() {
  const { data, isPending, isError } = useQuery({
    queryKey: ["reader-countries"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_reader_countries");
      if (error) throw error;
      return (data ?? []).filter((row) => isValidCountry(row.country_code));
    },
    staleTime: 30_000,
    refetchOnMount: "always",
  });

  return (
    <section aria-label="Reader countries" className="mt-7 border-t border-border pt-6">
      <div className="flex items-center gap-2 text-primary">
        <Globe2 aria-hidden="true" className="h-5 w-5 motion-safe:animate-in motion-safe:zoom-in-75 motion-safe:duration-700" />
        <h2 className="font-display text-2xl font-semibold">Our readers around the world</h2>
      </div>
      {isPending ? <p className="mt-3 text-sm text-muted-foreground" role="status">Loading reader countries…</p>
        : isError ? <p className="mt-3 text-sm text-muted-foreground">Reader countries are unavailable right now.</p>
        : !data?.length ? <p className="mt-3 text-sm text-muted-foreground">Be the first reader to represent your country.</p>
        : <ul className="mt-4 grid max-h-64 grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
          {data.map(({ country_code, readers }) => (
            <li key={country_code} className="flex min-w-0 items-center gap-3 rounded-md border border-border bg-background/40 px-3 py-3 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-700">
              <span aria-hidden="true" className="text-2xl">{countryFlag(country_code)}</span>
              <span className="min-w-0 flex-1 break-words text-sm">{countryName(country_code)}</span>
              <span className="shrink-0 text-xs text-primary">{Number(readers).toLocaleString()} {Number(readers) === 1 ? "reader" : "readers"}</span>
            </li>
          ))}
        </ul>}
    </section>
  );
}