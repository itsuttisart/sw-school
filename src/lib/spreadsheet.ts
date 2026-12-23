import * as XLSX from 'xlsx';
import { csvRowsToObjects } from '@/lib/csv';

export async function spreadsheetFileToObjects(file: File): Promise<Record<string, string>[]> {
  if (/\.csv$/i.test(file.name)) {
    return csvRowsToObjects(await file.text());
  }

  if (!/\.(xlsx|xls)$/i.test(file.name)) {
    throw new Error('รองรับเฉพาะไฟล์ .xlsx, .xls หรือ .csv');
  }

  const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true });
  const firstSheetName = workbook.SheetNames[0];
  const sheet = firstSheetName ? workbook.Sheets[firstSheetName] : undefined;
  if (!sheet) {
    throw new Error('ไม่พบแผ่นงานในไฟล์ Excel');
  }

  return XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '', raw: false })
    .map(row => Object.fromEntries(Object.entries(row).map(([key, value]) => {
      const text = value instanceof Date
        ? `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
        : String(value ?? '');
      return [key.trim().toLowerCase(), text.trim()];
    })));
}

export function normalizeThaiMobileNumber(value: string) {
  const compact = value.trim().replace(/[\s()-]/g, '');
  return /^[689]\d{8}$/.test(compact) ? `0${compact}` : compact;
}

export function downloadSpreadsheetTemplate(fileName: string, headers: string[]) {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([headers]), 'Sheet1');
  XLSX.writeFile(workbook, fileName);
}
