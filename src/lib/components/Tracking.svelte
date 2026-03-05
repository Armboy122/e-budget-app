<script>
    import { createEventDispatcher } from "svelte";
    const dispatch = createEventDispatcher();

    export let appData = {};

    let filterDept = "";
    let filterMode = "person";
    let filterName = "";

    $: availableNames = appData?.rosterMap?.[filterDept] || [];
    $: isLoadingMarkPaid = false;

    // Derived tracking items based on filters
    $: trackingItems = (appData.requests || []).filter((item) => {
        if (!filterDept) return false;
        if (item.department !== filterDept) return false;

        if (filterMode === "person") {
            if (filterName && item.name !== filterName) return false;
            // For person mode, we normally hide completed items in old JS for department,
            // but for person we show theirs explicitly. Let's make it show all for the person except Cancelled.
            // Cancelled are already filtered out in the server api.
            return true;
        } else {
            // For dept mode (All Pending in Department)
            if (item.statusCode === "paid" || item.statusCode === "edited")
                return false;
            return true;
        }
    });

    async function markPaid(docId, rowIndex) {
        if (!confirm("ยืนยันว่ารายการนี้ โอนแล้ว?")) return;

        isLoadingMarkPaid = true;
        try {
            const res = await fetch("/api/paid", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ documentId: docId, rowIndex }),
            });
            const data = await res.json();
            if (data.success) {
                dispatch("refresh");
            } else {
                alert(data.message);
            }
        } catch (e) {
            alert("Error: " + e.message);
        } finally {
            isLoadingMarkPaid = false;
        }
    }

    function formatNumber(num) {
        return num.toLocaleString("en-US", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        });
    }
</script>

<div
    class="bg-white rounded-3xl p-6 shadow-xl shadow-indigo-100/50 border border-white/50 backdrop-blur-sm relative overflow-hidden mb-6"
>
    <div class="grid grid-cols-2 gap-4 mb-4">
        <div>
            <label class="block text-sm font-semibold text-gray-700 mb-1.5"
                >แผนก</label
            >
            <select
                bind:value={filterDept}
                on:change={() => (filterName = "")}
                class="w-full px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:ring-4 focus:ring-indigo-100 focus:border-indigo-500 transition-all font-medium"
            >
                <option value="">เลือกแผนก</option>
                {#each appData?.departments || [] as d}
                    <option value={d}>{d}</option>
                {/each}
            </select>
        </div>
        <div>
            <label class="block text-sm font-semibold text-gray-700 mb-1.5"
                >มุมมอง</label
            >
            <select
                bind:value={filterMode}
                class="w-full px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:ring-4 focus:ring-indigo-100 focus:border-indigo-500 transition-all font-medium"
            >
                <option value="person">รายบุคคล</option>
                <option value="dept">ทั้งแผนก (รอส่ง)</option>
            </select>
        </div>
    </div>

    {#if filterMode === "person" && filterDept}
        <div class="animate-in fade-in slide-in-from-top-2">
            <label class="block text-sm font-semibold text-gray-700 mb-1.5"
                >ชื่อ</label
            >
            <select
                bind:value={filterName}
                class="w-full px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:ring-4 focus:ring-indigo-100 focus:border-indigo-500 transition-all font-medium"
            >
                <option value="">เลือกชื่อ</option>
                {#each availableNames as n}
                    <option value={n}>{n}</option>
                {/each}
            </select>
        </div>
    {/if}
</div>

{#if filterDept && (filterMode === "dept" || (filterMode === "person" && filterName))}
    <div class="space-y-4">
        {#each trackingItems as item (item.documentId + item.rawDate)}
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
                                markPaid(item.documentId, item.rowIndex)}
                            disabled={isLoadingMarkPaid}
                            class="bg-emerald-500 hover:bg-emerald-600 active:scale-95 text-white text-xs font-bold py-1.5 px-3 rounded-lg transition-all shadow-sm shadow-emerald-500/30 flex items-center gap-1.5"
                        >
                            <i class="fas fa-check-circle"></i> ยืนยันว่าโอนแล้ว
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
                <p>ไม่พบรายการที่ตรงกับเงื่อนไข</p>
            </div>
        {/if}
    </div>
{:else if filterDept}
    <div class="text-center py-10 text-gray-400">
        <p>กรุณาเลือกชื่อเพื่อดูข้อมูล</p>
    </div>
{/if}
