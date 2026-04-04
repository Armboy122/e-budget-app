import { json } from '@sveltejs/kit';
import { doc, ensureDocReady } from '$lib/server/sheets';

export async function POST({ request }) {
    try {
        const body = await request.json();
        const { rowIndex } = body;
        
        await ensureDocReady();
        const sheet = doc.sheetsByTitle['data'];

        // Load only the target row using offset to avoid fetching all rows.
        // rowIndex is rowNumber (1-based in sheet, row 1 = header), so offset = rowIndex - 2.
        const offset = Math.max(0, rowIndex - 2);
        const rows = await sheet.getRows({ offset, limit: 1 });
        const row = rows.find(r => r.rowNumber === rowIndex);
        
        if (row) {
             // Use cell API to update only column M, avoiding overwriting column A formula
             await sheet.loadCells(`M${rowIndex}`);
             const cell = sheet.getCellByA1(`M${rowIndex}`);
             cell.value = true;
             await sheet.saveUpdatedCells();

             return json({ success: true, message: "ยืนยันสำเร็จ" });
        } else {
             return json({ success: false, message: "ไม่พบเอกสาร" }, { status: 404 });
        }
    } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        return json({ success: false, message }, { status: 500 });
    }
}
