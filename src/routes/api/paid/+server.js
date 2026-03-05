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
             // In main.gs: sheet.getRange(rowIndex + 1, 13).setValue(true);
             // Col 13 is M (0-indexed 12). The library lets us set by header or _rawData.
             // But if we don't have perfect headers, we can manipulate _rawData and save.
             let data = row._rawData;
             while(data.length < 13) data.push(""); // ensure array length
             data[12] = "TRUE";
             
             // Update the row
             row._rawData = data;
             await row.save();

             return json({ success: true, message: "ยืนยันสำเร็จ" });
        } else {
             return json({ success: false, message: "ไม่พบเอกสาร" }, { status: 404 });
        }
    } catch (e) {
        return json({ success: false, message: e.message }, { status: 500 });
    }
}
