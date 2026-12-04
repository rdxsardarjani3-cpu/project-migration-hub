import { useQuery } from "@tanstack/react-query";
import { LogIn, Users } from "lucide-react";
import { memberCountsQuery } from "@/lib/requests";

/** Live reader numbers: accounts created and accounts that have signed in. */
export function MemberCounts({ className }: { className?: string }) {
  const { data } = useQuery(memberCountsQuery());
  const items = [
    { icon: Users, label: "Readers joined", value: data?.total },
    { icon: LogIn, label: "Have signed in", value: data?.signedIn },
  ];
  return (
    <div className={`grid grid-cols-2 gap-3 ${className ?? ""}`}>
      {items.map(({ icon: Icon, label, value }) => (
        <div key={label} className="rounded-xl border border-border bg-card/60 p-4">
          <Icon className="h-4 w-4 text-primary" />
          <p className="mt-2 font-display text-3xl text-gold">{value === undefined ? "—" : value.toLocaleString()}</p>
          <p className="text-xs uppercase tracking-wider text-muted-foreground">{label}</p>
        </div>
      ))}
    </div>
  );
}
