import { json } from '@sveltejs/kit';
import { doc, ensureDocReady } from '$lib/server/sheets';

function formatDateForTransport(dateInput) {
    if (!dateInput) return "";
    const date = new Date(dateInput);
    if (isNaN(date)) return dateInput; // fallback
    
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
        const rosterData = rosterRows.map(row => {
            const arr = row._rawData || [];
            return [arr[0] || "", arr[1] || ""];
        }).filter(r => r[0] && r[1]);

        const departments = [...new Set(rosterData.map(r => r[1]))].sort();

        const rosterMap = {};
        rosterData.forEach(row => {
            const name = row[0];
            const dept = row[1];
            if (!rosterMap[dept]) rosterMap[dept] = [];
            rosterMap[dept].push(name);
        });

        for (const dept in rosterMap) {
            rosterMap[dept].sort();
        }

        let requests = [];

        if (dataSheet) {
             requests = dataRows
                .map((row, index) => {
                    const r = row._rawData || [];
                    const safeString = (val) => (val === null || val === undefined) ? "" : String(val);
                    const safeNumber = (val) => {
                       const num = parseFloat(val);
                       return isNaN(num) ? 0 : num;
                    };
                    
                    const isCancelled = r[10] === 'TRUE';
                    if (isCancelled) return null; // row[10] = index K = Cancel

                    const isPaid = r[12] === 'TRUE'; // row[12] = col M
                    const isEdited = r[9] === 'TRUE'; // row[9] = col J
                    const isPendingPayment = r[7] === 'TRUE'; // row[7] = col H
                    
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
                        rawDate: new Date(r[6] || 0).getTime(),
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
                .filter(Boolean)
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
        console.error("API GET Error:", e);
        return json({ success: false, error: e.message }, { status: 500 });
    }
}
