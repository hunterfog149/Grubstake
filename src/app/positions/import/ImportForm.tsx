'use client';

import { useActionState, useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { Field, FormError, SubmitButton } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { createImportAction, type FormState } from '../actions';

export function ImportForm() {
  const [state, action] = useActionState<FormState, FormData>(createImportAction, {});
  const [sheet, setSheet] = useState(state.values?.sheet ?? '');
  const [filename, setFilename] = useState(state.values?.filename ?? '');
  const [readError, setReadError] = useState<string>();
  const fileRef = useRef<HTMLInputElement>(null);

  const readFile = (file: File | undefined) => {
    setReadError(undefined);
    if (!file) return;
    if (/\.(xlsx|xls|numbers)$/i.test(file.name)) {
      setReadError('Save the sheet as CSV first (File → Save as → CSV), or copy the cells and paste them below.');
      return;
    }
    if (file.size > 900_000) {
      setReadError('That file is over 900 KB. Split it and import it in parts.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setSheet(String(reader.result ?? ''));
      setFilename(file.name);
    };
    reader.onerror = () => setReadError('The file could not be read. Try saving it again as CSV.');
    reader.readAsText(file);
  };

  const lines = sheet.trim() ? sheet.trim().split(/\r?\n/).length - 1 : 0;

  return (
    <form action={action} className="grid gap-5">
      <FormError message={readError ?? state.error} />
      <input type="hidden" name="filename" value={filename} />

      <div
        className="flex flex-wrap items-center gap-3 rounded-lg border border-dashed px-4 py-4"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          readFile(e.dataTransfer.files[0]);
        }}
      >
        <Upload className="size-5 text-muted-foreground" aria-hidden="true" />
        <div className="min-w-0 flex-1 text-sm">
          <p className="font-medium">{filename || 'Drop a CSV file here'}</p>
          <p className="text-muted-foreground">{filename ? `${lines} row${lines === 1 ? '' : 's'} under the header` : 'or choose one, or paste cells below'}</p>
        </div>
        <input ref={fileRef} id="file" type="file" accept=".csv,.tsv,.txt,text/csv" className="sr-only" onChange={(e) => readFile(e.target.files?.[0])} />
        <Button type="button" variant="outline" onClick={() => fileRef.current?.click()}>
          Choose file
        </Button>
      </div>

      <Field id="sheet" label="Rows, including the header row" hint="Copy the cells from Excel or Google Sheets and paste them here, or edit the file's contents.">
        <Textarea
          id="sheet"
          name="sheet"
          rows={10}
          spellCheck={false}
          className="font-mono text-xs"
          placeholder={'Name\tTicker\tShares\tCost\tAcquired\tHold until\nCorella Cu\tCRL\t6,500,000\t520,000\t3/11/2025\t3/05/2026'}
          value={sheet}
          onChange={(e) => {
            setSheet(e.target.value);
            if (!e.target.value) setFilename('');
          }}
        />
      </Field>

      <div className="flex flex-wrap items-center gap-3 border-t pt-5">
        <SubmitButton pendingText="Checking rows…">Check rows</SubmitButton>
        <p className="text-xs text-muted-foreground">Nothing is added to your positions until you review the matches.</p>
      </div>
    </form>
  );
}
