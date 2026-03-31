import { json } from '@sveltejs/kit';
import { doc, ensureDocReady } from '$lib/server/sheets';

export async function POST({ request }) {
    try {
        const body = await request.json();
        const requestData = body;
        
        await ensureDocReady();
        const sheet = doc.sheetsByTitle['data'];
        if (!sheet) {
            throw new Error("ไม่พบชีท 'data'");
        }

        const timestamp = new Date().toISOString();
        const isTravel = Array.isArray(requestData.users);

        if (isTravel) {
            // --- กรณีเบี้ยเลี้ยง (หลายคน) ---
            if (!requestData.department || !requestData.workOrder || requestData.users.length === 0) {
                return json({ success: false, message: "ข้อมูลไม่ครบถ้วน" }, { status: 400 });
            }

            const rowsToAdd = [];
            const usersToProcess = [];

            requestData.users.forEach((user) => {
                if (user.amount && parseFloat(user.amount) > 0) {
                    rowsToAdd.push({
                         A: "", // DocId formula generated usually
                         B: requestData.itemType,
                         C: requestData.workOrder || "",
                         D: requestData.department,
                         E: user.name,
                         F: parseFloat(user.amount),
                         G: timestamp,
                         H: false, I: "", J: false, K: false, L: "", M: false,
                         N: requestData.travelDateStart || "",
                         O: requestData.travelDateEnd || ""
                    });
                    usersToProcess.push({
                        name: user.name,
                        amount: parseFloat(user.amount)
                    });
                }
            });

            if (rowsToAdd.length === 0) {
                return json({ success: false, message: "ระบุจำนวนเงินไม่ถูกต้อง" }, { status: 400 });
            }

            // google-spreadsheet allows passing arrays representing raw rows
            const formattedRows = rowsToAdd.map(r => Object.values(r));
            const addedRows = await sheet.addRows(formattedRows);

            // Clear column A so the ARRAYFORMULA in A1 can expand into these cells
            let submittedIds = [];
            try {
                if (addedRows.length > 0) {
                    const firstRowNum = addedRows[0].rowNumber;
                    const lastRowNum = addedRows[addedRows.length - 1].rowNumber;
                    await sheet.loadCells(`A${firstRowNum}:A${lastRowNum}`);
                    for (let i = firstRowNum; i <= lastRowNum; i++) {
                        const cell = sheet.getCellByA1(`A${i}`);
                        cell.value = null;
                    }
                    await sheet.saveUpdatedCells();

                    submittedIds = addedRows.map((r, i) => ({
                        name: usersToProcess[i]?.name || "",
                        documentId: String(r.rowNumber - 1).padStart(4, '0'),
                    }));
                }
            } catch (_) {
                submittedIds = addedRows.map((r, i) => ({
                    name: usersToProcess[i]?.name || "",
                    documentId: String(r.rowNumber - 1).padStart(4, '0'),
                }));
            }

            return json({
                success: true,
                message: `บันทึก ${rowsToAdd.length} รายการเรียบร้อย`,
                isMultiple: true,
                submittedIds,
            });

        } else {
            // --- กรณีปกติ (คนเดียว) ---
            if (!requestData.department || !requestData.name || !requestData.amount) {
                 return json({ success: false, message: "ข้อมูลไม่ครบถ้วน" }, { status: 400 });
            }

            const row = [
                 "", // DocId formula
                 requestData.itemType,
                 requestData.workOrder || "",
                 requestData.department,
                 requestData.name,
                 parseFloat(requestData.amount),
                 timestamp,
                 false, "", false, false, "", false,
                 requestData.travelDateStart || "",
                 requestData.travelDateEnd || ""
            ];

            const addedRow = await sheet.addRow(row);

            // Clear column A so the ARRAYFORMULA in A1 can expand
            let documentId = "";
            try {
                await sheet.loadCells(`A${addedRow.rowNumber}`);
                const cellA = sheet.getCellByA1(`A${addedRow.rowNumber}`);
                cellA.value = null;
                await sheet.saveUpdatedCells();
            } catch (_) {
                // ignore
            }
            documentId = String(addedRow.rowNumber - 1).padStart(4, '0');

            return json({
                success: true,
                message: "บันทึกข้อมูลสำเร็จ",
                isMultiple: false,
                documentId,
            });
        }
    } catch (e) {
        console.error("Submit error:", e);
        return json({ success: false, message: "Error: " + e.message }, { status: 500 });
    }
}
