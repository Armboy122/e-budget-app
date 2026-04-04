import { json } from '@sveltejs/kit';
import { doc, ensureDocReady } from '$lib/server/sheets';

/**
 * @typedef {{ code: string, text: string, class: string }} RequestStatus
 * @typedef {{
 *   documentId: string,
 *   itemType: string,
 *   workOrder: string,
 *   department: string,
 *   name: string,
 *   amount: number,
 *   submissionDate: string,
 *   rawDate: number,
 *   note: string,
 *   statusCode: string,
 *   statusText: string,
 *   statusClass: string,
 *   canMarkAsPaid: boolean,
 *   travelDateStart: string,
 *   travelDateEnd: string,
 *   rowIndex: number
 * }} BudgetRequest
 */

/**
 * @param {import('google-spreadsheet').GoogleSpreadsheetRow<Record<string, unknown>>} row
 * @returns {unknown[]}
 */
function getRawRow(row) {
    // @ts-expect-error Using raw row values intentionally for stable column-index mapping.
    return row._rawData || [];
}

/**
 * @param {unknown} value
 */
function safeString(value) {
    return value === null || value === undefined ? "" : String(value);
}

/**
 * @param {unknown} value
 */
function safeNumber(value) {
    const num = parseFloat(String(value ?? ""));
    return Number.isNaN(num) ? 0 : num;
}

/**
 * @param {unknown} dateInput
 * @returns {Date | null}
 */
function parseDateValue(dateInput) {
    if (dateInput === null || dateInput === undefined || dateInput === "") return null;

    if (dateInput instanceof Date) {
        return Number.isNaN(dateInput.getTime()) ? null : dateInput;
    }

    if (typeof dateInput === 'string' || typeof dateInput === 'number') {
        const date = new Date(dateInput);
        return Number.isNaN(date.getTime()) ? null : date;
    }

    return null;
}

/**
 * @param {unknown} dateInput
 */
function formatDateForTransport(dateInput) {
    if (!dateInput) return "";
    const date = parseDateValue(dateInput);
    if (!date) return safeString(dateInput); // fallback
    
    // DD/MM/YYYY
    const d = String(date.getDate()).padStart(2, '0');
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const y = date.getFullYear();
    return `${d}/${m}/${y}`;
}

export async function GET() {
    try {
        await ensureDocReady();

        const rosterSheet = doc.sheetsByTitle['name'];
        if (!rosterSheet) {
            throw new Error("ไม่พบชีท 'name'");
        }
        const dataSheet = doc.sheetsByTitle['data'];

        // Fetch both sheets in parallel
        const [rosterRows, dataRows] = await Promise.all([
            rosterSheet.getRows(),
            dataSheet ? dataSheet.getRows() : Promise.resolve([]),
        ]);

        // Use _rawData to map strictly by index: Col A (0) is Name, Col B (1) is Dept
        /** @type {[string, string][]} */
        const rosterData = rosterRows
            .map((row) => {
                const arr = getRawRow(row);
                return /** @type {[string, string]} */ ([safeString(arr[0]), safeString(arr[1])]);
            })
            .filter((row) => Boolean(row[0] && row[1]));

        const departments = [...new Set(rosterData.map((row) => row[1]))].sort();

        /** @type {Record<string, string[]>} */
        const rosterMap = {};
        rosterData.forEach((row) => {
            const name = row[0];
            const dept = row[1];
            if (!rosterMap[dept]) rosterMap[dept] = [];
            rosterMap[dept].push(name);
        });

        for (const dept in rosterMap) {
            rosterMap[dept].sort();
        }

        /** @type {BudgetRequest[]} */
        let requests = [];

        if (dataSheet) {
             requests = dataRows
                .map((row) => {
                    const r = getRawRow(row);
                    const submittedAt = parseDateValue(r[6]);

                    const isCancelled = r[10] === 'TRUE';
                    if (isCancelled) return null; // row[10] = index K = Cancel

                    const isPaid = r[12] === 'TRUE'; // row[12] = col M
                    const isEdited = r[9] === 'TRUE'; // row[9] = col J
                    const isPendingPayment = r[7] === 'TRUE'; // row[7] = col H
                    
                    /** @type {RequestStatus} */
                    let status = { code: "pending_doc", text: "รอเอกสาร", class: "bg-blue-50 text-blue-500" };
                    if (isPaid) status = { code: "paid", text: "โอนแล้ว", class: "bg-emerald-50 text-emerald-500" };
                    else if (isEdited) status = { code: "edited", text: "แก้ไข", class: "bg-amber-50 text-amber-500" };
                    else if (isPendingPayment) status = { code: "pending_payment", text: "รอการเงิน", class: "bg-purple-50 text-purple-500" };

                    // Document ID is usually formula-based, sometimes requires refresh or isn't read easily if new.
                    return {
                        documentId: safeString(r[0]),
                        itemType: safeString(r[1]),
                        workOrder: safeString(r[2]),
                        department: safeString(r[3]),
                        name: safeString(r[4]),
                        amount: safeNumber(r[5]),
                        submissionDate: formatDateForTransport(r[6]),
                        rawDate: submittedAt ? submittedAt.getTime() : 0,
                        note: safeString(r[11]),
                        statusCode: status.code,
                        statusText: status.text,
                        statusClass: status.class,
                        canMarkAsPaid: status.code === "pending_payment",
                        travelDateStart: formatDateForTransport(r[13]),
                        travelDateEnd: formatDateForTransport(r[14]),
                        rowIndex: row.rowNumber // track original row for updates
                    };
                })
                .filter((request) => request !== null)
                .sort((a, b) => b.rawDate - a.rawDate);
        }

        return json({
            success: true,
            departments,
            rosterMap,
            itemTypes: ["เบี้ยเลี้ยง/ที่พัก", "ค่าเช่าบ้าน", "ค่ารักษาพยาบาล", "ค่าเล่าเรียนบุตร", "อื่นๆ"],
            requests
        });
    } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        console.error("API GET Error:", e);
        return json({ success: false, error: message }, { status: 500 });
    }
}
