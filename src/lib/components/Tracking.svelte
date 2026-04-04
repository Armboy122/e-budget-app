<script>
    import { createEventDispatcher } from "svelte";

    const dispatch = createEventDispatcher();

    /** @typedef {"pending_doc" | "pending_payment" | "edited" | "paid"} StatusKey */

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

    /** @typedef {{
     * value: StatusKey;
     * label: string;
     * dotClass: string;
     * chipClass: string;
     * activeClass: string;
     * summaryClass: string;
     * }} StatusOption */

    /** @typedef {{ count: number; amount: number; }} StatusSummary */

    /** @type {StatusOption[]} */
    const statusOptions = [
        {
            value: "pending_doc",
            label: "รอเอกสาร",
            dotClass: "bg-blue-500",
            chipClass: "border-blue-200 bg-blue-50 text-blue-700",
            activeClass: "border-blue-500 bg-blue-500 text-white shadow-sm",
            summaryClass: "border-blue-100 bg-blue-50",
        },
        {
            value: "pending_payment",
            label: "รอการเงิน",
            dotClass: "bg-purple-500",
            chipClass: "border-purple-200 bg-purple-50 text-purple-700",
            activeClass:
                "border-purple-500 bg-purple-500 text-white shadow-sm",
            summaryClass: "border-purple-100 bg-purple-50",
        },
        {
            value: "edited",
            label: "แก้ไข",
            dotClass: "bg-amber-500",
            chipClass: "border-amber-200 bg-amber-50 text-amber-700",
            activeClass: "border-amber-500 bg-amber-500 text-white shadow-sm",
            summaryClass: "border-amber-100 bg-amber-50",
        },
        {
            value: "paid",
            label: "โอนแล้ว",
            dotClass: "bg-emerald-500",
            chipClass: "border-emerald-200 bg-emerald-50 text-emerald-700",
            activeClass:
                "border-emerald-500 bg-emerald-500 text-white shadow-sm",
            summaryClass: "border-emerald-100 bg-emerald-50",
        },
    ];

    /** @type {AppData} */
    export let appData = {};

    let filterDept = "";
    let filterMode = "person";
    let filterName = "";
    /** @type {StatusKey[]} */
    let selectedStatuses = [];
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
    $: hasStatusSelection = selectedStatuses.length > 0;
    $: statusSummaries = buildStatusSummaries(baseItems);
    $: totalBaseAmount = sumAmounts(baseItems);
    $: selectedStatusAmount = sumAmounts(trackingItems);
    $: selectedStatusLabel = getSelectedStatusLabel(selectedStatuses);
    $: visibleStatusOptions =
        filterMode === "dept"
            ? statusOptions.filter(
                  (o) => o.value !== "paid" && o.value !== "edited",
              )
            : statusOptions;
    $: if (
        filterMode === "person" &&
        filterDept &&
        availableNames.length === 1 &&
        !filterName
    ) {
        filterName = availableNames[0];
    }

    $: baseItems = requests.filter((item) => {
        if (!filterDept) return false;
        if (item.department !== filterDept) return false;

        if (filterMode === "person") {
            if (!filterName) return false;
            return item.name === filterName;
        }

        if (item.statusCode === "paid" || item.statusCode === "edited") {
            return false;
        }

        return true;
    });

    $: trackingItems = baseItems.filter((item) => {
        if (!hasStatusSelection) return true;
        return selectedStatuses.includes(/** @type {StatusKey} */ (item.statusCode));
    });

    /**
     * @param {TrackingItem[]} items
     */
    function sumAmounts(items) {
        return items.reduce((total, item) => total + item.amount, 0);
    }

    /**
     * @param {TrackingItem[]} items
     * @param {StatusKey} status
     * @returns {StatusSummary}
     */
    function summarizeStatus(items, status) {
        const matchedItems = items.filter((item) => item.statusCode === status);
        return {
            count: matchedItems.length,
            amount: sumAmounts(matchedItems),
        };
    }

    /**
     * @param {TrackingItem[]} items
     * @returns {Record<StatusKey, StatusSummary>}
     */
    function buildStatusSummaries(items) {
        return {
            pending_doc: summarizeStatus(items, "pending_doc"),
            pending_payment: summarizeStatus(items, "pending_payment"),
            edited: summarizeStatus(items, "edited"),
            paid: summarizeStatus(items, "paid"),
        };
    }

    /**
     * @param {StatusKey[]} statuses
     */
    function getSelectedStatusLabel(statuses) {
        if (!statuses.length) return "ทุกสถานะ";

        return statusOptions
            .filter((option) => statuses.includes(option.value))
            .map((option) => option.label)
            .join(", ");
    }

    /**
     * @param {StatusKey} status
     */
    function toggleStatusFilter(status) {
        if (selectedStatuses.includes(status)) {
            selectedStatuses = selectedStatuses.filter((value) => value !== status);
            return;
        }

        selectedStatuses = [...selectedStatuses, status];
    }

    function clearStatusFilters() {
        selectedStatuses = [];
    }

    /**
     * @param {StatusKey} status
     */
    function isStatusSelected(status) {
        return selectedStatuses.includes(status);
    }

    /**
     * @param {TrackingItem} item
     */
    function getItemKey(item) {
        return `${item.documentId || "no-id"}-${item.rowIndex}-${item.rawDate}`;
    }

    /**
     * @param {TrackingItem} item
     */
    function toggleExpanded(item) {
        const key = getItemKey(item);
        expandedItemKey = expandedItemKey === key ? "" : key;
    }

    /**
     * @param {TrackingItem} item
     */
    function hasTravelPeriod(item) {
        return Boolean(item.travelDateStart || item.travelDateEnd);
    }

    /**
     * @param {TrackingItem} item
     */
    function isAllowanceItem(item) {
        return item.itemType.includes("เบี้ยเลี้ยง");
    }

    /**
     * @param {TrackingItem} item
     */
    function getTravelPeriodLabel(item) {
        if (item.travelDateStart && item.travelDateEnd) {
            return `${item.travelDateStart} ถึง ${item.travelDateEnd}`;
        }

        if (item.travelDateStart) {
            return `เริ่ม ${item.travelDateStart}`;
        }

        if (item.travelDateEnd) {
            return `ถึง ${item.travelDateEnd}`;
        }

        return "-";
    }

    /**
     * @param {string} docId
     * @param {number} rowIndex
     * @param {string} itemKey
     */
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

    /**
     * @param {number} num
     */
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

    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
            <label for="filterDept" class="block text-sm font-semibold text-gray-700 mb-1.5"
                >แผนก</label
            >
            <select
                id="filterDept"
                bind:value={filterDept}
                on:change={() => {
                    filterName = "";
                    clearStatusFilters();
                    expandedItemKey = "";
                }}
                class="w-full px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:ring-4 focus:ring-indigo-100 focus:border-indigo-500 transition-all font-medium"
            >
                <option value="">เลือกแผนก</option>
                {#each appData?.departments || [] as d (d)}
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
                    clearStatusFilters();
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
        <div class="mt-4 animate-in fade-in slide-in-from-top-2">
            <label for="filterName" class="block text-sm font-semibold text-gray-700 mb-1.5"
                >ชื่อ</label
            >
            <select
                id="filterName"
                bind:value={filterName}
                on:change={() => {
                    clearStatusFilters();
                    expandedItemKey = "";
                }}
                class="w-full px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:ring-4 focus:ring-indigo-100 focus:border-indigo-500 transition-all font-medium"
            >
                <option value="">เลือกชื่อ</option>
                {#each availableNames as n (n)}
                    <option value={n}>{n}</option>
                {/each}
            </select>
        </div>
    {/if}

    {#if filterDept && (filterMode === "dept" || (filterMode === "person" && filterName))}
        <div class="mt-5 rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50 via-white to-white p-4">
            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                    <p class="text-xs font-semibold text-gray-500 uppercase tracking-wide">สถานะที่เลือก: {selectedStatusLabel}</p>
                    <div class="mt-1 text-2xl font-black text-indigo-700">
                        ฿ {formatNumber(selectedStatusAmount)}
                    </div>
                    <p class="text-xs text-gray-500 mt-0.5">{trackingItems.length} รายการ</p>
                </div>
                <div class="sm:text-right">
                    <p class="text-xs font-semibold text-gray-500 uppercase tracking-wide">ยอดรวมทุกสถานะ</p>
                    <div class="mt-1 text-2xl font-black text-gray-900">
                        ฿ {formatNumber(totalBaseAmount)}
                    </div>
                    <p class="text-xs text-gray-500 mt-0.5">{baseItems.length} รายการ</p>
                </div>
            </div>

            <div class="mt-4 flex items-center justify-between">
                <p class="text-xs font-semibold text-gray-500">กรองตามสถานะ</p>
                {#if hasStatusSelection}
                    <button
                        type="button"
                        class="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                        on:click={clearStatusFilters}
                    >
                        ล้างตัวกรอง
                    </button>
                {/if}
            </div>

            <div class="mt-2 flex flex-wrap gap-2">
                <button
                    type="button"
                    class={`rounded-xl border px-3 py-2 text-sm font-bold transition-all ${!hasStatusSelection
                        ? "border-gray-900 bg-gray-900 text-white shadow-sm"
                        : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"}`}
                    on:click={clearStatusFilters}
                >
                    ทั้งหมด ({baseItems.length})
                </button>

                {#each visibleStatusOptions as option (option.value)}
                    <button
                        type="button"
                        class={`rounded-xl border px-3 py-2 text-sm font-bold transition-all flex items-center gap-1.5 ${isStatusSelected(option.value)
                            ? option.activeClass
                            : `${option.chipClass} border hover:shadow-sm`}`}
                        on:click={() => toggleStatusFilter(option.value)}
                    >
                        <span
                            class={`inline-block h-2 w-2 rounded-full ${isStatusSelected(option.value) ? "bg-white" : option.dotClass}`}
                        ></span>
                        {option.label} ({statusSummaries[option.value].count})
                    </button>
                {/each}
            </div>
        </div>
    {/if}
</div>

{#if filterDept && (filterMode === "dept" || (filterMode === "person" && filterName))}
    <div class="space-y-4">
        {#each trackingItems as item (getItemKey(item))}
            <div
                class="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-md transition-shadow"
            >
                <div class="flex items-center flex-wrap gap-2 mb-2">
                    <span
                        class="text-xs font-mono font-bold text-gray-500 bg-gray-100 px-2 py-1 rounded-md tracking-wider"
                    >
                        {item.documentId || "N/A"}
                    </span>
                    <span
                        class={`px-2.5 py-0.5 rounded-full text-xs font-bold ${item.statusClass}`}
                    >
                        {item.statusText}
                    </span>
                </div>

                <h3 class="font-bold text-gray-900 leading-tight">
                    {item.itemType}
                </h3>
                {#if item.workOrder}
                    <p class="text-sm text-gray-500 mt-0.5">
                        <i class="fas fa-file-contract mr-1"></i>{item.workOrder}
                    </p>
                {/if}

                <div class="mt-2 flex items-baseline justify-between">
                    <span class="text-sm text-gray-500">ผู้เบิก: <span class="font-semibold text-gray-800">{item.name}</span></span>
                    <span class="font-bold text-indigo-600 text-lg">฿ {formatNumber(item.amount)}</span>
                </div>

                {#if isAllowanceItem(item) && hasTravelPeriod(item)}
                    <div class="mt-2 rounded-lg border border-indigo-100 bg-indigo-50/60 px-3 py-2 text-sm text-indigo-700">
                        <span class="text-xs font-semibold text-indigo-500">เบี้ยเลี้ยง:</span>
                        <span class="ml-1 font-semibold">{getTravelPeriodLabel(item)}</span>
                    </div>
                {/if}

                <button
                    type="button"
                    class="mt-2 text-xs font-semibold text-indigo-600 hover:text-indigo-700 underline"
                    on:click={() => toggleExpanded(item)}
                >
                    {expandedItemKey === getItemKey(item)
                        ? "ซ่อนรายละเอียด"
                        : "ดูรายละเอียด"}
                </button>

                {#if expandedItemKey === getItemKey(item)}
                    <div class="mt-2 p-3 rounded-xl bg-gray-50 border border-gray-100 text-sm text-gray-600 space-y-1.5">
                        <div class="flex justify-between">
                            <span class="font-medium text-gray-700">วันที่ยื่น</span>
                            <span>{item.submissionDate || "-"}</span>
                        </div>
                        <div class="flex justify-between">
                            <span class="font-medium text-gray-700">เลขที่คำสั่ง</span>
                            <span>{item.workOrder || "-"}</span>
                        </div>
                        <div class="flex justify-between">
                            <span class="font-medium text-gray-700">ช่วงเดินทาง</span>
                            <span>{getTravelPeriodLabel(item)}</span>
                        </div>
                        <div>
                            <span class="font-medium text-gray-700">หมายเหตุ:</span>
                            <span class="ml-1">{item.note || "-"}</span>
                        </div>
                        {#if item.statusCode === "edited"}
                            <div class="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-amber-700 mt-1">
                                กรุณาตรวจสอบหมายเหตุและแก้ไขเอกสารก่อนส่งใหม่
                            </div>
                        {/if}
                    </div>
                {/if}

                <div class="flex justify-between items-center pt-3 mt-3 border-t border-gray-100">
                    <span class="text-xs text-gray-400">
                        <i class="far fa-clock mr-1"></i>{item.submissionDate}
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
                <p class="text-sm mt-1">ลองสลับสถานะที่เลือกหรือเปลี่ยนผู้ใช้งานอีกครั้ง</p>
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
