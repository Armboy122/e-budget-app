import { GoogleSpreadsheet } from 'google-spreadsheet';
import { JWT } from 'google-auth-library';
import { GOOGLE_SERVICE_ACCOUNT_EMAIL, GOOGLE_PRIVATE_KEY, SPREADSHEET_ID } from '$env/static/private';

const serviceAccountAuth = new JWT({
  email: GOOGLE_SERVICE_ACCOUNT_EMAIL,
  key: GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n'),
  scopes: ['https://www.googleapis.com/auth/spreadsheets'],
});

export const doc = new GoogleSpreadsheet(SPREADSHEET_ID, serviceAccountAuth);

let docReady = false;

/**
 * Loads doc metadata once per server instance (sheet titles rarely change).
 * Call this instead of `doc.loadInfo()` directly in route handlers.
 */
export async function ensureDocReady() {
    if (!docReady) {
        await doc.loadInfo();
        docReady = true;
    }
}

/** @deprecated Use ensureDocReady() */
export async function initDoc() {
    await ensureDocReady();
    return doc;
}

/**
 * @typedef {(string | number | boolean)[]} SubmissionCellBlock
 * @typedef {{ leftBlock: SubmissionCellBlock, rightBlock: SubmissionCellBlock }} SubmissionSheetRow
 */

/**
 * @param {string} range
 * @param {SubmissionCellBlock[]} values
 */
async function updateRange(range, values) {
    const response = await doc.sheetsApi.put(`values/${encodeURIComponent(range)}`, {
        searchParams: {
            valueInputOption: 'USER_ENTERED',
            includeValuesInResponse: true,
        },
        json: {
            range,
            majorDimension: 'ROWS',
            values,
        },
    });

    return response.json();
}

/**
 * @param {import('google-spreadsheet').GoogleSpreadsheetWorksheet} sheet
 */
async function getNextSubmissionRow(sheet) {
    const response = await doc.sheetsApi.get(`values/${sheet.encodedA1SheetName}!B:B`, {
        searchParams: {
            majorDimension: 'COLUMNS',
            valueRenderOption: 'UNFORMATTED_VALUE',
        },
    });

    const data = await response.json();
    const columnValues = data?.values?.[0] || [];

    return columnValues.length + 1;
}

/**
 * @param {import('google-spreadsheet').GoogleSpreadsheetWorksheet} sheet
 * @param {SubmissionSheetRow[]} rows
 */
export async function appendSubmissionRows(sheet, rows) {
    if (!rows.length) {
        return [];
    }

    const leftBlockValues = rows.map((row) => row.leftBlock);
    const rightBlockValues = rows.map((row) => row.rightBlock);
    const startRow = await getNextSubmissionRow(sheet);
    const endRow = startRow + rows.length - 1;
    const missingRows = endRow - sheet.rowCount;

    if (missingRows > 0) {
        await sheet.appendDimension('ROWS', missingRows);
    }

    // Leave formula-driven columns A and I for Sheets to calculate automatically.
    await updateRange(`${sheet.a1SheetName}!B${startRow}:H${endRow}`, leftBlockValues);
    await updateRange(`${sheet.a1SheetName}!J${startRow}:O${endRow}`, rightBlockValues);

    return Array.from({ length: rows.length }, (_, index) => startRow + index);
}
