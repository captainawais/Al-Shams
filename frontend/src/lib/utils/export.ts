/**
 * Client-side CSV export, plus `downloadFromUrl` for server-streamed files
 * (the report registry's `/reports/{key}/export/` endpoint returns real
 * .xlsx/.csv files — see `apps/reports/export.py` on the backend).
 */

import { httpClient } from "@/lib/api/client";

/** A column definition describing how to project a row into a CSV cell. */
export interface CsvColumn<T> {
  header: string;
  value: (row: T) => string | number | null | undefined;
}

/** Escape a single CSV field per RFC 4180 (quotes doubled, field quoted). */
function escapeCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/** Build CSV text from rows + columns. */
export function toCsv<T>(rows: T[], columns: CsvColumn<T>[]): string {
  const header = columns.map((c) => escapeCell(c.header)).join(",");
  const body = rows.map((row) => columns.map((c) => escapeCell(c.value(row))).join(","));
  return [header, ...body].join("\r\n");
}

/**
 * Trigger a browser download of `rows` as a CSV file.
 * A UTF-8 BOM is prepended so Excel renders Urdu/Arabic text and the Rs symbol
 * correctly instead of mojibake.
 */
export function downloadCsv<T>(filename: string, rows: T[], columns: CsvColumn<T>[]): void {
  const csv = toCsv(rows, columns);
  // U+FEFF byte-order mark. Built from its code point rather than pasted as a
  // literal, since an invisible BOM in source is easy to break accidentally.
  const bom = String.fromCharCode(0xfeff);
  const blob = new Blob([bom + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  // Release the object URL so the blob can be garbage collected.
  URL.revokeObjectURL(url);
}

/**
 * Download a server-streamed file (report CSV/XLSX export) through the
 * authenticated HTTP client — a plain `<a href>` can't attach the JWT header,
 * so the file is fetched as a blob and saved via an object URL instead.
 */
export async function downloadFromUrl(url: string, fallbackFilename: string): Promise<void> {
  const response = await httpClient.get(url, { responseType: "blob" });

  const disposition: string | undefined = response.headers?.["content-disposition"];
  const match = disposition?.match(/filename="?([^"]+)"?/);
  const filename = match?.[1] ?? fallbackFilename;

  const blobUrl = URL.createObjectURL(response.data as Blob);
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(blobUrl);
}
