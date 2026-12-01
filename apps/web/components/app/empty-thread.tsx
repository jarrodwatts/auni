import { Auni } from "@/components/brand/auni";
import { cn } from "@/lib/utils";

/** A chat with nothing said in it yet: Auni over the one question, and nothing else. */
export function EmptyThread({ className }: { readonly className?: string }) {
  return (
    <div
      className={cn(
        "flex min-h-[45vh] flex-col items-center justify-center gap-5 px-6 text-center",
        className,
      )}
    >
      <Auni size={56} state="idle" />
      <h2 className="text-question text-balance">What should your money do?</h2>
    </div>
  );
}
