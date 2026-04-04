import { json } from '@sveltejs/kit';
import { appendSubmissionRows, doc, ensureDocReady } from '$lib/server/sheets';

/**
 * @typedef {{ name: string, amount?: string | number }} TravelUserInput
 * @typedef {{ name: string }} SubmittedUser
 * @typedef {(string | number | boolean)[]} SubmissionCellBlock
 * @typedef {{ leftBlock: SubmissionCellBlock, rightBlock: SubmissionCellBlock }} SubmissionSheetRow
 */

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

            /** @type {SubmissionSheetRow[]} */
            const rowsToAdd = [];
            /** @type {SubmittedUser[]} */
            const usersToProcess = [];

            requestData.users.forEach(/** @param {TravelUserInput} user */ (user) => {
                const amount = parseFloat(String(user.amount ?? ""));

                if (user.amount && amount > 0) {
                    rowsToAdd.push({
                        leftBlock: [
                            requestData.itemType,
                            requestData.workOrder || "",
                            requestData.department,
                            user.name,
                            amount,
                            timestamp,
                            false,
                        ],
                        rightBlock: [
                            false,
                            false,
                            "",
                            false,
                            requestData.travelDateStart || "",
                            requestData.travelDateEnd || "",
                        ],
                    });
                    usersToProcess.push({
                        name: user.name,
                    });
                }
            });

            if (rowsToAdd.length === 0) {
                return json({ success: false, message: "ระบุจำนวนเงินไม่ถูกต้อง" }, { status: 400 });
            }

            const rowNumbers = await appendSubmissionRows(sheet, rowsToAdd);
            const submittedIds = rowNumbers.map((rowNumber, i) => ({
                name: usersToProcess[i]?.name || "",
                documentId: String(rowNumber - 1).padStart(4, '0'),
            }));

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

            const [rowNumber] = await appendSubmissionRows(sheet, [{
                leftBlock: [
                    requestData.itemType,
                    requestData.workOrder || "",
                    requestData.department,
                    requestData.name,
                    parseFloat(requestData.amount),
                    timestamp,
                    false,
                ],
                rightBlock: [
                    false,
                    false,
                    "",
                    false,
                    requestData.travelDateStart || "",
                    requestData.travelDateEnd || "",
                ],
            }]);

            const documentId = String(rowNumber - 1).padStart(4, '0');

            return json({
                success: true,
                message: "บันทึกข้อมูลสำเร็จ",
                isMultiple: false,
                documentId,
            });
        }
    } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        console.error("Submit error:", e);
        return json({ success: false, message: "Error: " + message }, { status: 500 });
    }
}
