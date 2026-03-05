import { json } from '@sveltejs/kit';
import { doc } from '$lib/server/sheets';

export async function POST({ request }) {
    try {
        const body = await request.json();
        const { documentId, rowIndex } = body;
        
        await doc.loadInfo();
        const sheet = doc.sheetsByTitle['data'];
        
        // Load the specific row if we have the rowIndex. 
        // google-spreadsheet row indexing logic: rowNumber is usually 1-based in sheet, 0-based in array.
        const rows = await sheet.getRows();
        const row = rows.find(r => r.rowNumber === rowIndex && r.get('DocID') === documentId);
        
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
