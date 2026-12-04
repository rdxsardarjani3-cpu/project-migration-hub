import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ChevronRight, X } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { LetterBox } from "./LetterBox";
import { RequestForm } from "./RequestForm";

const HIDDEN_KEY = "nf-request-box-hidden";

/** Compact request button in the bottom-left corner; visitors can tuck it away and bring it back. */
export function FloatingRequestBox() {
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    try {
      setHidden(localStorage.getItem(HIDDEN_KEY) === "1");
    } catch {
      /* ignore */
    }
  }, []);

  const remember = (value: boolean) => {
    setHidden(value);
    try {
      if (value) localStorage.setItem(HIDDEN_KEY, "1");
      else localStorage.removeItem(HIDDEN_KEY);
    } catch {
      /* ignore */
    }
  };

  const hide = () => {
    remember(true);
    toast("Request box hidden", {
      description: "Tap the small tab on the left edge to bring it back.",
      action: { label: "Undo", onClick: () => remember(false) },
    });
  };

  return (
    <>
      {hidden ? (
        <button
          type="button"
          onClick={() => remember(false)}
          aria-label="Show the request box"
          title="Show the request box"
          className="fixed bottom-tabbar left-0 z-40 flex cursor-pointer items-center gap-0.5 rounded-r-full border border-l-0 border-primary/40 bg-card py-1.5 pl-1 pr-1.5 opacity-80 shadow-md transition-all hover:pl-2 hover:opacity-100 lg:bottom-5"
        >
          <LetterBox className="h-6 w-6" />
          <ChevronRight className="h-3.5 w-3.5 text-primary" />
        </button>
      ) : (
        <div className="fixed bottom-tabbar left-4 z-40 lg:bottom-5 lg:left-5">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Open the request box"
            className="group flex cursor-pointer items-center gap-2 rounded-full border border-primary/40 bg-card p-1.5 shadow-glow transition-transform hover:-translate-y-0.5 sm:py-1.5 sm:pl-1.5 sm:pr-4"
          >
            <LetterBox className="h-9 w-9 transition-transform group-hover:-rotate-6" />
            <span className="hidden text-sm font-medium text-primary sm:inline">Request</span>
          </button>
          <button
            type="button"
            onClick={hide}
            aria-label="Hide the request box"
            title="Hide"
            className="absolute -right-1.5 -top-1.5 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full border border-border bg-background text-muted-foreground shadow-sm transition-colors hover:text-foreground"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="gold-frame bg-card-grad sm:max-w-md">
          <LetterBox className="mx-auto -mt-2 h-24 w-24" />
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">Request box</DialogTitle>
            <DialogDescription>Drop your letter in the box.</DialogDescription>
          </DialogHeader>
          <RequestForm onSent={() => setOpen(false)} />
          <Link to="/requests" onClick={() => setOpen(false)} className="text-sm text-primary underline-offset-4 hover:underline">
            See all requests and replies →
          </Link>
        </DialogContent>
      </Dialog>
    </>
  );
}
