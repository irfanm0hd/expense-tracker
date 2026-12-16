import type { Cell, Grid } from './parseWorkbook';

/** Turn one ExcelJS cell value into a plain value. Formulas use their cached result. */
function plain(v: unknown): Cell {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number' || typeof v === 'string') return v;
  if (v instanceof Date) return v;
  if (typeof v === 'boolean') return String(v);
  if (typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if ('result' in o) return plain(o.result);
    if ('richText' in o && Array.isArray(o.richText)) return (o.richText as { text: string }[]).map((t) => t.text).join('');
    if ('text' in o) return plain(o.text);
    if ('error' in o) return null;
  }
  return null;
}

/** Read an .xlsx file (as bytes) into plain grids, one per worksheet, in workbook order. */
export async function readXlsx(data: ArrayBuffer): Promise<Grid[]> {
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(data);
  const grids: Grid[] = [];
  wb.eachSheet((ws) => {
    const rows: Cell[][] = [];
    ws.eachRow({ includeEmpty: true }, (row, rowNumber) => {
      const cells: Cell[] = [];
      row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        // Merged ranges: ExcelJS repeats the master's value in every cell of the
        // range. Keep it only in the top-left cell so amounts aren't counted twice.
        const merged = cell.isMerged && cell.master && cell.master.address !== cell.address;
        cells[colNumber - 1] = merged ? null : plain(cell.value);
      });
      for (let i = 0; i < cells.length; i++) if (cells[i] === undefined) cells[i] = null;
      rows[rowNumber - 1] = cells;
    });
    for (let i = 0; i < rows.length; i++) if (!rows[i]) rows[i] = [];
    grids.push({ name: ws.name, rows });
  });
  return grids;
}
