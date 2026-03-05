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
