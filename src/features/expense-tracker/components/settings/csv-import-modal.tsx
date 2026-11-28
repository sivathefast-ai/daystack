"use client";

import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
} from "lucide-react";
import { useMemo, useRef, useState, type ChangeEvent } from "react";
import { Badge, Button, Modal, Select } from "@/components/ui";
import { formatCurrency } from "@/lib/format";
import { importTransactionsBatch } from "../../storage/store";
import type { FinanceProfileData } from "../../types/finance";
import {
  buildCsvImportTemplate,
  parseCsvText,
  previewCsvImportRows,
  suggestCsvMapping,
  type CsvColumnMapping,
} from "../../utils/phase4";

interface CsvImportModalProps {
  open: boolean;
  data: FinanceProfileData;
  onClose: () => void;
  onImported: (count: number) => void;
}

export function CsvImportModal({
  open,
  data,
  onClose,
  onImported,
}: CsvImportModalProps) {
  const [fileName, setFileName] = useState<string | null>(null);
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<CsvColumnMapping>({
    date: 0,
    title: 1,
    amount: 2,
    type: -1,
    account: -1,
    category: -1,
    notes: -1,
  });

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const previewRows = useMemo(() => {
    if (headers.length === 0 || rows.length === 0) return [];
    return previewCsvImportRows(rows, mapping, data);
  }, [headers, rows, mapping, data]);

  const validInputs = useMemo(
    () =>
      previewRows
        .filter((r) => r.valid && r.input)
        .map((r) => r.input!),
    [previewRows]
  );

  const invalidCount = previewRows.length - validInputs.length;

  const handleDownloadTemplate = () => {
    const csv = buildCsvImportTemplate();
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "expense-import-template.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const text = await file.text();
    const parsed = parseCsvText(text);
    setFileName(file.name);
    setHeaders(parsed.headers);
    setRows(parsed.rows);
    if (parsed.headers.length > 0) {
      setMapping(suggestCsvMapping(parsed.headers));
    }
  };

  const handleImport = () => {
    if (validInputs.length === 0) return;
    const imported = importTransactionsBatch(validInputs);
    onImported(imported);
    setFileName(null);
    setHeaders([]);
    setRows([]);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Guided CSV Import"
      description="Download the template, upload a CSV file, map columns, and preview rows before importing."
      icon={<FileSpreadsheet className="h-5 w-5" aria-hidden="true" />}
      maxWidthClass="max-w-[var(--width-lg)]"
    >
      <div className="flex flex-col gap-[var(--spacing-2xl)]">
        {/* Step 1: Template & Upload */}
        <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-md)] rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-lg)]">
          <div className="flex flex-col gap-[var(--spacing-xxs)]">
            <span className="type-text-sm-semibold text-[var(--text-primary)]">
              {fileName ? `Loaded: ${fileName}` : "1. Upload your CSV file"}
            </span>
            <span className="type-text-xs-regular text-[var(--text-tertiary)]">
              Dates should use YYYY-MM-DD format (e.g., 2026-11-25).
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-[var(--spacing-md)]">
            <Button
              size="sm"
              hierarchy="secondary-gray"
              onClick={handleDownloadTemplate}
              iconLeading={<Download className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              Download Template
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              className="hidden"
            />
            <Button
              size="sm"
              hierarchy="primary"
              onClick={() => fileInputRef.current?.click()}
              iconLeading={<Upload className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              {fileName ? "Choose Another CSV" : "Select CSV File"}
            </Button>
          </div>
        </div>

        {/* Step 2: Column Mapping */}
        {headers.length > 0 && (
          <div className="flex flex-col gap-[var(--spacing-lg)]">
            <span className="type-text-sm-semibold text-[var(--text-primary)]">
              2. Map CSV Columns
            </span>
            <div className="grid gap-[var(--spacing-md)] sm:grid-cols-3 lg:grid-cols-4">
              {(
                [
                  { key: "date", label: "Date *", optional: false },
                  { key: "title", label: "Title *", optional: false },
                  { key: "amount", label: "Amount *", optional: false },
                  { key: "type", label: "Type", optional: true },
                  { key: "account", label: "Account", optional: true },
                  { key: "category", label: "Category", optional: true },
                  { key: "notes", label: "Notes", optional: true },
                ] as const
              ).map((field) => (
                <Select
                  key={field.key}
                  label={field.label}
                  value={String(mapping[field.key])}
                  onChange={(e) =>
                    setMapping((prev) => ({
                      ...prev,
                      [field.key]: Number(e.target.value),
                    }))
                  }
                >
                  {field.optional && <option value="-1">Default / Skip</option>}
                  {headers.map((header, idx) => (
                    <option key={`${header}-${idx}`} value={String(idx)}>
                      {header || `Column ${idx + 1}`}
                    </option>
                  ))}
                </Select>
              ))}
            </div>
          </div>
        )}

        {/* Step 3: Preview */}
        {previewRows.length > 0 && (
          <div className="flex flex-col gap-[var(--spacing-md)]">
            <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-md)]">
              <span className="type-text-sm-semibold text-[var(--text-primary)]">
                3. Preview ({previewRows.length} rows)
              </span>
              <div className="flex items-center gap-[var(--spacing-md)]">
                <Badge
                  size="sm"
                  color="success"
                  iconLeading={<CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
                >
                  {validInputs.length} valid
                </Badge>
                {invalidCount > 0 && (
                  <Badge
                    size="sm"
                    color="error"
                    iconLeading={<AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />}
                  >
                    {invalidCount} skipped
                  </Badge>
                )}
              </div>
            </div>

            <div className="max-h-56 overflow-auto rounded-[var(--radius-md)] border border-[var(--border-secondary)]">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[var(--border-secondary)] bg-[var(--bg-secondary)]">
                    <th className="px-[var(--spacing-lg)] py-[var(--spacing-xs)] type-text-xs-medium text-[var(--text-tertiary)]">
                      Row
                    </th>
                    <th className="px-[var(--spacing-lg)] py-[var(--spacing-xs)] type-text-xs-medium text-[var(--text-tertiary)]">
                      Status
                    </th>
                    <th className="px-[var(--spacing-lg)] py-[var(--spacing-xs)] type-text-xs-medium text-[var(--text-tertiary)]">
                      Date
                    </th>
                    <th className="px-[var(--spacing-lg)] py-[var(--spacing-xs)] type-text-xs-medium text-[var(--text-tertiary)]">
                      Title
                    </th>
                    <th className="px-[var(--spacing-lg)] py-[var(--spacing-xs)] text-right type-text-xs-medium text-[var(--text-tertiary)]">
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-secondary)]">
                  {previewRows.slice(0, 25).map((row) => (
                    <tr key={row.rowIndex}>
                      <td className="px-[var(--spacing-lg)] py-[var(--spacing-xs)] type-text-xs-regular text-[var(--text-tertiary)]">
                        #{row.rowIndex}
                      </td>
                      <td className="px-[var(--spacing-lg)] py-[var(--spacing-xs)]">
                        {row.valid ? (
                          <Badge size="sm" color="success">
                            Valid
                          </Badge>
                        ) : (
                          <span className="type-text-xs-medium text-[var(--text-error-primary)]">
                            {row.error}
                          </span>
                        )}
                      </td>
                      <td className="px-[var(--spacing-lg)] py-[var(--spacing-xs)] type-text-xs-regular text-[var(--text-secondary)]">
                        {row.input?.date ?? "—"}
                      </td>
                      <td className="px-[var(--spacing-lg)] py-[var(--spacing-xs)] type-text-xs-medium text-[var(--text-primary)]">
                        {row.input?.title ?? "—"}
                      </td>
                      <td className="px-[var(--spacing-lg)] py-[var(--spacing-xs)] text-right type-text-xs-semibold tabular-nums text-[var(--text-primary)]">
                        {row.input
                          ? formatCurrency(
                              row.input.amount,
                              data.preferences.currency
                            )
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-[var(--spacing-lg)] border-t border-[var(--border-secondary)] pt-[var(--spacing-xl)]">
          <Button hierarchy="secondary-gray" onClick={onClose}>
            Cancel
          </Button>
          <Button
            hierarchy="primary"
            disabled={validInputs.length === 0}
            onClick={handleImport}
          >
            Import {validInputs.length} Transaction(s)
          </Button>
        </div>
      </div>
    </Modal>
  );
}
