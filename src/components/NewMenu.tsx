'use client';

import Link from 'next/link';
import { FileSpreadsheet, HandCoins, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

/** Top-bar shortcut to the entry forms. Deals and companies join it as their forms are built. */
export function NewMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="sm" className="h-8">
          <Plus /> <span className="hidden sm:inline">New</span>
          <span className="sr-only sm:hidden">New</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="text-xs text-muted-foreground">Positions</DropdownMenuLabel>
        <DropdownMenuItem asChild>
          <Link href="/positions/new">
            <Plus /> Add holding
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/positions/import">
            <FileSpreadsheet /> Import spreadsheet
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/positions/sale">
            <HandCoins /> Record sale
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
