/** A chat with nothing said in it yet: the one question, quietly, as T3 Code leaves an empty chat. */
export function EmptyThread({ className }: { readonly className?: string }) {
  return (
    <div
      className={`flex min-h-[45vh] flex-col items-center justify-center gap-1 px-6 text-center text-balance ${className ?? ""}`}
    >
      <h2 className="text-question text-balance">What should your money do?</h2>
      <p className="max-w-sm text-ui text-ink-2">
        Tell me what you want your money to do. I&apos;ll handle the how.
      </p>
    </div>
  );
}
