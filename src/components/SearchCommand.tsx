'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Briefcase, Building2, Handshake, Search } from 'lucide-react';
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import type { SearchDoc } from '@/lib/search';

const SEP = '␟'; // separates the title from the doc id in an item's value; the id is never searched

/**
 * Token match over the indexed words: every typed word must appear in the doc (name, ticker, commodity,
 * place, stage, invoice numbers). Matches at the start of a word, and in the title or ticker, rank higher.
 * Replaces cmdk's default fuzzy match, which accepts letters scattered anywhere ("tsxv" matched an ASX deal).
 */
function matchScore(value: string, search: string, keywords: string[] = []): number {
  const tokens = search.toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return 1;
  const title = value.split(SEP)[0].toLowerCase();
  const words = keywords.join(' ').toLowerCase();
  const haystack = `${title} ${words}`;
  let score = 0;
  for (const t of tokens) {
    const i = haystack.indexOf(t);
    if (i === -1) return 0;
    const wordStart = new RegExp(`(^|[\\s:·,-])${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(haystack);
    score += (wordStart ? 1 : 0.4) + (title.includes(t) ? 0.5 : 0) + (title.startsWith(t) ? 0.5 : 0);
  }
  return score / (tokens.length * 2);
}

/** Top-bar search over companies, deals and positions. Opens with a click, Ctrl/⌘+K or "/". */
export function SearchCommand({ docs }: { docs: SearchDoc[] }) {
  const [open, setOpen] = useState(false);
  const [mac, setMac] = useState(false);
  const router = useRouter();

  useEffect(() => {
    setMac(/Mac|iPhone|iPad/.test(navigator.platform));
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && (e.target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName));
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  const groups = [
    { heading: 'Companies', icon: Building2, items: docs.filter((d) => d.type === 'company') },
    { heading: 'Positions', icon: Briefcase, items: docs.filter((d) => d.type === 'position') },
    { heading: 'Deals', icon: Handshake, items: docs.filter((d) => d.type === 'deal') },
  ];

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-8 w-full max-w-md items-center gap-2 rounded-lg border bg-muted/40 px-3 text-sm text-muted-foreground shadow-xs transition-colors hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
        aria-label="Search companies, deals and positions"
      >
        <Search className="size-4 shrink-0" />
        <span className="hidden truncate sm:inline">Search companies, deals and positions…</span>
        <kbd className="ml-auto hidden rounded border bg-background px-1.5 font-mono text-[10px] font-medium sm:inline">{mac ? '⌘K' : 'Ctrl K'}</kbd>
      </button>

      <CommandDialog open={open} onOpenChange={setOpen} filter={matchScore} title="Search" description="Search companies, deals and positions by name, ticker, commodity, place, stage or invoice number.">
        <CommandInput placeholder="Company, ticker, commodity, invoice number…" />
        <CommandList>
          <CommandEmpty>No companies, deals or positions match.</CommandEmpty>
          {groups.map(
            (g) =>
              g.items.length > 0 && (
                <CommandGroup key={g.heading} heading={g.heading}>
                  {g.items.map((d) => (
                    <CommandItem key={d.id} value={`${d.title}${SEP}${d.id}`} keywords={d.keywords} onSelect={() => go(d.href)}>
                      <g.icon className="text-muted-foreground" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium">{d.title}</div>
                        <div className="truncate text-xs text-muted-foreground">{d.subtitle}</div>
                      </div>
                      <span className="font-mono text-xs text-muted-foreground">{d.ticker}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              ),
          )}
        </CommandList>
      </CommandDialog>
    </>
  );
}
