<script>
    import { createEventDispatcher } from "svelte";
    const dispatch = createEventDispatcher();

    /** @typedef {{
     * documentId: string;
     * itemType: string;
     * workOrder: string;
     * department: string;
     * name: string;
     * amount: number;
     * submissionDate: string;
     * rawDate: number;
     * note: string;
     * statusCode: string;
     * statusText: string;
     * statusClass: string;
     * canMarkAsPaid: boolean;
     * travelDateStart: string;
     * travelDateEnd: string;
     * rowIndex: number;
     * }} TrackingItem */

    /** @typedef {{
     * rosterMap?: Record<string, string[]>;
     * requests?: TrackingItem[];
     * departments?: string[];
     * }} AppData */

    /** @type {AppData} */
    export let appData = {};

    let filterDept = "";
    let filterMode = "person";
    let filterName = "";
    let filterStatus = "all";
    let expandedItemKey = "";
    /** @type {{ type: "success" | "error", message: string } | null} */
    let feedback = null;
    /** @type {string | null} */
    let loadingMarkPaidKey = null;
    /** @type {TrackingItem[]} */
    let requests = [];
    /** @type {TrackingItem[]} */
    let baseItems = [];
    /** @type {TrackingItem[]} */
    let trackingItems = [];

    $: availableNames = appData?.rosterMap?.[filterDept] || [];
    $: requests = appData.requests || [];
    $: if (
        filterMode === "person" &&
        filterDept &&
        availableNames.length === 1 &&
        !filterName
    ) {
        filterName = availableNames[0];
    }

    // Base result set from primary filters (dept + mode + name)
    $: baseItems = requests.filter((item) => {
        if (!filterDept) return false;
        if (item.department !== filterDept) return false;

        if (filterMode === "person") {
            if (!filterName) return false;
            return item.name === filterName;
        } else {
            // For dept mode (All Pending in Department)
            if (item.statusCode === "paid" || item.statusCode === "edited")
                return false;
            return true;
        }
    });

    $: statusCounts = {
        all: baseItems.length,
        pending_doc: baseItems.filter((item) => item.statusCode === "pending_doc")
            .length,
        pending_payment: baseItems.filter(
            (item) => item.statusCode === "pending_payment",
        ).length,
        edited: baseItems.filter((item) => item.statusCode === "edited").length,
        paid: baseItems.filter((item) => item.statusCode === "paid").length,
    };

    // Final result set with status filter
    $: trackingItems = baseItems.filter((item) => {
        if (filterStatus === "all") return true;
        return item.statusCode === filterStatus;
    });

    /** @param {TrackingItem} item */
    function getItemKey(item) {
        return `${item.documentId || "no-id"}-${item.rowIndex}-${item.rawDate}`;
    }

    /** @param {TrackingItem} item */
    function toggleExpanded(item) {
        const key = getItemKey(item);
        expandedItemKey = expandedItemKey === key ? "" : key;
    }

    /** @param {string} docId @param {number} rowIndex @param {string} itemKey */
    async function markPaid(docId, rowIndex, itemKey) {
        if (!confirm("ยืนยันว่ารายการนี้ โอนแล้ว?")) return;

        loadingMarkPaidKey = itemKey;
        feedback = null;
        try {
            const res = await fetch("/api/paid", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ documentId: docId, rowIndex }),
            });
            const data = await res.json();
            if (data.success) {
                feedback = {
                    type: "success",
                    message: "ยืนยันการโอนเรียบร้อยแล้ว",
                };
                dispatch("refresh");
            } else {
                feedback = {
                    type: "error",
                    message: data.message || "ไม่สามารถยืนยันการโอนได้",
                };
            }
        } catch (e) {
            const message = e instanceof Error ? e.message : "Unknown error";
            feedback = {
                type: "error",
                message: "Error: " + message,
            };
        } finally {
            loadingMarkPaidKey = null;
        }
    }

    /** @param {number} num */
    function formatNumber(num) {
        return num.toLocaleString("th-TH", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        });
    }
</script>

<div
    class="bg-white rounded-3xl p-6 shadow-xl shadow-indigo-100/50 border border-white/50 backdrop-blur-sm relative overflow-hidden mb-6"
>
    <h2 class="text-lg font-bold text-gray-800 mb-4">ติดตามเอกสารของฉัน</h2>

    {#if feedback}
        <div
            class={`mb-4 rounded-xl border p-3 text-sm ${feedback.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                : "bg-red-50 border-red-200 text-red-700"}`}
            role="status"
            aria-live="polite"
        >
            {feedback.message}
        </div>
    {/if}

    <div class="grid grid-cols-2 gap-4 mb-4">
        <div>
            <label for="filterDept" class="block text-sm font-semibold text-gray-700 mb-1.5"
                >แผนก</label
            >
            <select
                id="filterDept"
                bind:value={filterDept}
                on:change={() => {
                    filterName = "";
                    filterStatus = "all";
                }}
                class="w-full px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:ring-4 focus:ring-indigo-100 focus:border-indigo-500 transition-all font-medium"
            >
                <option value="">เลือกแผนก</option>
                {#each appData?.departments || [] as d}
                    <option value={d}>{d}</option>
                {/each}
            </select>
        </div>
        <div>
            <label for="filterMode" class="block text-sm font-semibold text-gray-700 mb-1.5"
                >มุมมอง</label
            >
            <select
                id="filterMode"
                bind:value={filterMode}
                on:change={() => {
                    filterStatus = "all";
                    expandedItemKey = "";
                }}
                class="w-full px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:ring-4 focus:ring-indigo-100 focus:border-indigo-500 transition-all font-medium"
            >
                <option value="person">เอกสารของฉัน</option>
                <option value="dept">ทั้งแผนก (รอส่ง)</option>
            </select>
        </div>
    </div>

    {#if filterMode === "person" && filterDept}
        <div class="animate-in fade-in slide-in-from-top-2">
            <label for="filterName" class="block text-sm font-semibold text-gray-700 mb-1.5"
                >ชื่อ</label
            >
            <select
                id="filterName"
                bind:value={filterName}
                on:change={() => {
                    filterStatus = "all";
                    expandedItemKey = "";
                }}
                class="w-full px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:ring-4 focus:ring-indigo-100 focus:border-indigo-500 transition-all font-medium"
            >
                <option value="">เลือกชื่อ</option>
                {#each availableNames as n}
                    <option value={n}>{n}</option>
                {/each}
            </select>
        </div>
    {/if}

    {#if filterDept && (filterMode === "dept" || (filterMode === "person" && filterName))}
        <div class="grid grid-cols-2 gap-4 mt-4">
            <div class="col-span-2 sm:col-span-1">
                <label for="filterStatus" class="block text-sm font-semibold text-gray-700 mb-1.5"
                    >สถานะ</label
                >
                <select
                    id="filterStatus"
                    bind:value={filterStatus}
                    class="w-full px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:ring-4 focus:ring-indigo-100 focus:border-indigo-500 transition-all font-medium"
                >
                    <option value="all">ทั้งหมด ({statusCounts.all})</option>
                    <option value="pending_doc">
                        รอเอกสาร ({statusCounts.pending_doc})
                    </option>
                    <option value="pending_payment">
                        รอการเงิน ({statusCounts.pending_payment})
                    </option>
                    <option value="edited">แก้ไข ({statusCounts.edited})</option>
                    <option value="paid">โอนแล้ว ({statusCounts.paid})</option>
                </select>
            </div>
        </div>

        <div class="mt-4 flex flex-wrap gap-2 text-xs">
            <span class="px-2 py-1 rounded-full bg-blue-50 text-blue-600">
                รอเอกสาร
            </span>
            <span class="px-2 py-1 rounded-full bg-purple-50 text-purple-600">
                รอการเงิน
            </span>
            <span class="px-2 py-1 rounded-full bg-amber-50 text-amber-600">
                แก้ไข
            </span>
            <span class="px-2 py-1 rounded-full bg-emerald-50 text-emerald-600">
                โอนแล้ว
            </span>
        </div>
    {/if}
</div>

{#if filterDept && (filterMode === "dept" || (filterMode === "person" && filterName))}
    <div class="space-y-4">
        {#each trackingItems as item (getItemKey(item))}
            <div
                class="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-md transition-shadow"
            >
                <div class="flex justify-between items-start mb-3">
                    <span
                        class="text-xs font-mono font-bold text-gray-500 bg-gray-100 px-2 py-1 rounded-md tracking-wider"
                    >
                        {item.documentId || "N/A"}
                    </span>
                    <span
                        class={`px-3 py-1 rounded-full text-xs font-bold ${item.statusClass}`}
                    >
                        {item.statusText}
                    </span>
                </div>

                <h3 class="font-bold text-gray-900 leading-tight mb-1">
                    {item.itemType}
                </h3>
                {#if item.workOrder}
                    <p class="text-sm text-gray-500 mb-3">
                        <i class="fas fa-file-contract mr-1"></i>
                        {item.workOrder}
                    </p>
                {/if}

                <div class="flex justify-between items-center mb-1 text-sm">
                    <span class="text-gray-500">ผู้เบิก:</span>
                    <span class="font-semibold text-gray-800">{item.name}</span>
                </div>
                <div class="flex justify-between items-center mb-4 text-sm">
                    <span class="text-gray-500">จำนวนเงิน:</span>
                    <span class="font-bold text-indigo-600 text-lg"
                        >฿ {formatNumber(item.amount)}</span
                    >
                </div>

                <button
                    type="button"
                    class="mb-3 text-xs font-semibold text-indigo-600 hover:text-indigo-700 underline"
                    on:click={() => toggleExpanded(item)}
                >
                    {expandedItemKey === getItemKey(item)
                        ? "ซ่อนรายละเอียด"
                        : "ดูรายละเอียด"}
                </button>

                {#if expandedItemKey === getItemKey(item)}
                    <div class="mb-4 p-3 rounded-xl bg-gray-50 border border-gray-100 text-sm text-gray-600 space-y-1">
                        <div>
                            <span class="font-medium text-gray-700">วันที่ยื่น:</span>
                            {item.submissionDate || "-"}
                        </div>
                        <div>
                            <span class="font-medium text-gray-700">เลขที่คำสั่ง:</span>
                            {item.workOrder || "-"}
                        </div>
                        <div>
                            <span class="font-medium text-gray-700">ช่วงเดินทาง:</span>
                            {item.travelDateStart || "-"} ถึง {item.travelDateEnd || "-"}
                        </div>
                        <div>
                            <span class="font-medium text-gray-700">หมายเหตุ:</span>
                            {item.note || "-"}
                        </div>
                        {#if item.statusCode === "edited"}
                            <div class="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-amber-700 mt-2">
                                กรุณาตรวจสอบหมายเหตุและแก้ไขเอกสารก่อนส่งใหม่
                            </div>
                        {/if}
                    </div>
                {/if}

                <div
                    class="flex justify-between items-center pt-3 border-t border-gray-100"
                >
                    <span class="text-xs font-medium text-gray-400">
                        <i class="far fa-clock"></i>
                        {item.submissionDate}
                    </span>

                    {#if item.canMarkAsPaid}
                        <button
                            on:click={() =>
                                markPaid(item.documentId, item.rowIndex, getItemKey(item))}
                            disabled={loadingMarkPaidKey === getItemKey(item)}
                            class="bg-emerald-500 hover:bg-emerald-600 active:scale-95 text-white text-xs font-bold py-1.5 px-3 rounded-lg transition-all shadow-sm shadow-emerald-500/30 flex items-center gap-1.5 disabled:opacity-70 disabled:cursor-not-allowed"
                        >
                            {#if loadingMarkPaidKey === getItemKey(item)}
                                <i class="fas fa-circle-notch animate-spin"></i> กำลังบันทึก...
                            {:else}
                                <i class="fas fa-check-circle"></i> ยืนยันว่าโอนแล้ว
                            {/if}
                        </button>
                    {/if}
                </div>
            </div>
        {/each}

        {#if trackingItems.length === 0}
            <div class="text-center py-10 text-gray-400">
                <div
                    class="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3"
                >
                    <i class="fas fa-folder-open text-2xl text-gray-300"></i>
                </div>
                <p class="font-medium">ไม่พบรายการที่ตรงกับเงื่อนไข</p>
                <p class="text-sm mt-1">ลองเปลี่ยนสถานะหรือช่วงการค้นหาอีกครั้ง</p>
            </div>
        {/if}
    </div>
{:else if filterDept}
    <div class="text-center py-10 text-gray-400">
        <div class="w-14 h-14 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3">
            <i class="fas fa-user text-xl text-gray-300"></i>
        </div>
        <p class="font-medium">กรุณาเลือกชื่อเพื่อดูเอกสารของตนเอง</p>
    </div>
{:else}
    <div class="text-center py-12 text-gray-400">
        <div class="w-16 h-16 bg-indigo-50 rounded-full flex items-center justify-center mx-auto mb-3">
            <i class="fas fa-building text-2xl text-indigo-300"></i>
        </div>
        <p class="font-semibold text-gray-500">เริ่มต้นด้วยการเลือกแผนก</p>
        <p class="text-sm mt-1">เลือกแผนกด้านบนเพื่อดูสถานะเอกสารของคุณ</p>
    </div>
{/if}
