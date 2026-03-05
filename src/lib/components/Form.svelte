<script>
    import { createEventDispatcher } from "svelte";
    const dispatch = createEventDispatcher();

    /** @type {any} */
    export let appData = {};

    let itemType = "";
    let workOrder = "";
    let department = "";
    let name = "";
    let amount = "";
    let travelDateStart = "";
    let travelDateEnd = "";

    let isSubmitting = false;
    /** @type {Record<string, string>} */
    let fieldErrors = {};
    /** @type {Record<number, string>} */
    let travelRowErrors = {};
    /** @type {{ type: "success" | "error", message: string } | null} */
    let feedback = null;
    /** @type {{ itemType: string, department: string, rowCount: number, totalAmount: number } | null} */
    let lastSubmissionSummary = null;
    /** @type {{ documentId?: string, submittedIds?: Array<{name: string, documentId: string}> } | null} */
    let toastData = null;
    /** @type {ReturnType<typeof setTimeout> | null} */
    let toastTimer = null;

    function showToast(/** @type {typeof toastData} */ data) {
        if (toastTimer) clearTimeout(toastTimer);
        toastData = data;
        toastTimer = setTimeout(() => {
            toastData = null;
        }, 8000);
    }

    // Roster Checkboxes for Travel
    /** @type {Array<{ name: string, checked: boolean, amount: string | number }>} */
    let rosterChecked = [];

    $: isTravel = itemType === "เบี้ยเลี้ยง/ที่พัก";
    $: availableNames = appData?.rosterMap?.[department] || [];
    $: travelSelectedUsers = rosterChecked.filter(
        (user) => user.checked && toAmount(user.amount) > 0,
    );
    $: travelTotal = travelSelectedUsers.reduce(
        (total, user) => total + toAmount(user.amount),
        0,
    );

    $: if (department && isTravel) {
        // Reset and populate travel names when dept changes
        rosterChecked = availableNames.map((/** @type {string} */ n) => ({
            name: n,
            checked: false,
            amount: "",
        }));
        travelRowErrors = {};
    }

    $: if (!isTravel) {
        workOrder = "";
        travelDateStart = "";
        travelDateEnd = "";
        travelRowErrors = {};
    }

    /** @param {string | number} value */
    function toAmount(value) {
        const parsed = parseFloat(String(value));
        return Number.isNaN(parsed) ? 0 : parsed;
    }

    /** @param {number} value */
    function formatCurrency(value) {
        return value.toLocaleString("th-TH", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        });
    }

    function clearValidation() {
        fieldErrors = {};
        travelRowErrors = {};
    }

    function validateForm() {
        /** @type {Record<string, string>} */
        const errors = {};
        /** @type {Record<number, string>} */
        const rowErrors = {};

        if (!itemType) errors.itemType = "กรุณาเลือกประเภทรายการ";
        if (!department) errors.department = "กรุณาเลือกแผนก";

        /** @type {{
         * itemType: string;
         * department: string;
         * workOrder: string;
         * travelDateStart: string;
         * travelDateEnd: string;
         * users?: Array<{ name: string; amount: string | number }>;
         * name?: string;
         * amount?: string | number;
         * }} */
        let payload = {
            itemType,
            department,
            workOrder,
            travelDateStart,
            travelDateEnd,
        };

        if (isTravel) {
            if (!workOrder.trim()) {
                errors.workOrder = "กรุณาระบุเลขที่คำสั่ง";
            }

            if (!travelDateStart) {
                errors.travelDateRange = "กรุณาระบุวันเริ่ม";
            } else if (!travelDateEnd) {
                errors.travelDateRange = "กรุณาระบุวันสิ้นสุด";
            } else if (new Date(travelDateStart) > new Date(travelDateEnd)) {
                errors.travelDateRange = "วันเริ่มต้องไม่มากกว่าวันสิ้นสุด";
            }

            const usersWithAmountOrCheck = rosterChecked
                .map((user, idx) => ({
                    ...user,
                    index: idx,
                    amountNumber: toAmount(user.amount),
                }))
                .filter((user) => user.checked || user.amountNumber > 0);

            if (usersWithAmountOrCheck.length === 0) {
                errors.users = "กรุณาเลือกรายชื่อและใส่จำนวนเงินอย่างน้อย 1 คน";
            }

            usersWithAmountOrCheck.forEach((user) => {
                if (!user.checked) {
                    rowErrors[user.index] = "กรุณาติ๊กเลือกชื่อก่อน";
                } else if (user.amountNumber <= 0) {
                    rowErrors[user.index] = "กรุณาใส่จำนวนเงินมากกว่า 0";
                }
            });

            if (Object.keys(rowErrors).length > 0 && !errors.users) {
                errors.users = "กรุณาตรวจสอบจำนวนเงินของแต่ละคน";
            }

            payload.users = usersWithAmountOrCheck
                .filter((user) => user.checked && user.amountNumber > 0)
                .map((user) => ({
                    name: user.name,
                    amount: user.amount,
                }));
        } else {
            if (!name) {
                errors.name = "กรุณาเลือกชื่อผู้เบิก";
            }
            if (!amount || toAmount(amount) <= 0) {
                errors.amount = "กรุณาระบุจำนวนเงินมากกว่า 0";
            }

            payload.name = name;
            payload.amount = amount;
        }

        fieldErrors = errors;
        travelRowErrors = rowErrors;

        return {
            isValid:
                Object.keys(errors).length === 0 &&
                Object.keys(rowErrors).length === 0,
            payload,
            rowCount: isTravel ? payload.users?.length || 0 : 1,
            totalAmount: isTravel
                ? (payload.users || []).reduce(
                      (sum, user) => sum + toAmount(user.amount),
                      0,
                  )
                : toAmount(payload.amount ?? 0),
        };
    }

    async function handleSubmit() {
        feedback = null;
        lastSubmissionSummary = null;

        const validation = validateForm();
        if (!validation.isValid) return;

        isSubmitting = true;

        const { payload } = validation;

        try {
            const res = await fetch("/api/submit", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });
            const data = await res.json();

            if (data.success) {
                feedback = {
                    type: "success",
                    message: data.message,
                };
                lastSubmissionSummary = {
                    itemType,
                    department,
                    rowCount: validation.rowCount,
                    totalAmount: validation.totalAmount,
                };
                showToast(
                    data.isMultiple
                        ? { submittedIds: data.submittedIds || [] }
                        : { documentId: data.documentId || "" }
                );
                resetForm();
                dispatch("refresh"); // trigger parent to fetch updated data
            } else {
                feedback = {
                    type: "error",
                    message: data.message || "บันทึกข้อมูลไม่สำเร็จ",
                };
            }
        } catch (e) {
            const message = e instanceof Error ? e.message : "Unknown error";
            feedback = {
                type: "error",
                message: "Error: " + message,
            };
        } finally {
            isSubmitting = false;
        }
    }

    function resetForm() {
        itemType = "";
        department = "";
        name = "";
        amount = "";
        workOrder = "";
        travelDateStart = "";
        travelDateEnd = "";
        clearValidation();
        if (rosterChecked.length) {
            rosterChecked = rosterChecked.map((r) => ({
                ...r,
                checked: false,
                amount: "",
            }));
        }
    }

    /** @param {number} idx */
    function toggleCheck(idx) {
        if (!rosterChecked[idx].checked && rosterChecked[idx].amount) {
            rosterChecked[idx].checked = true;
        }
    }

    /** @param {number} idx */
    function travelRowClass(idx) {
        return travelRowErrors[idx]
            ? "border-red-300 bg-red-50/50"
            : "border-gray-200 bg-gray-50 hover:bg-white";
    }
</script>

{#if toastData}
    <div
        class="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-sm animate-in fade-in slide-in-from-bottom-4 duration-300"
        role="status"
        aria-live="polite"
    >
        <div class="bg-gray-900 text-white rounded-2xl shadow-2xl px-5 py-4">
            <div class="flex items-center gap-2 mb-2">
                <i class="fas fa-check-circle text-emerald-400"></i>
                <span class="font-bold text-sm">บันทึกสำเร็จ</span>
                <button
                    type="button"
                    class="ml-auto text-gray-400 hover:text-white transition-colors"
                    on:click={() => { toastData = null; }}
                    aria-label="ปิด"
                >
                    <i class="fas fa-times text-xs"></i>
                </button>
            </div>
            {#if toastData.submittedIds && toastData.submittedIds.length > 0}
                <p class="text-xs text-gray-400 mb-1.5">เลขที่เอกสารแต่ละรายการ:</p>
                <div class="space-y-1">
                    {#each toastData.submittedIds as row}
                        <div class="flex justify-between items-center text-sm">
                            <span class="text-gray-300 truncate flex-1 mr-2">{row.name}</span>
                            <span class="font-mono font-bold text-emerald-400 shrink-0">
                                {row.documentId || "—"}
                            </span>
                        </div>
                    {/each}
                </div>
            {:else if toastData.documentId !== undefined}
                <div class="flex justify-between items-center text-sm">
                    <span class="text-gray-400">เลขที่เอกสาร:</span>
                    <span class="font-mono font-bold text-emerald-400 text-base">
                        {toastData.documentId || "—"}
                    </span>
                </div>
            {/if}
        </div>
    </div>
{/if}

<div
    class="bg-white rounded-3xl p-6 shadow-xl shadow-indigo-100/50 border border-white/50 backdrop-blur-sm relative overflow-hidden"
>
    <h2 class="text-lg font-bold text-gray-800 mb-6 flex items-center gap-2">
        <div
            class="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600"
        >
            <i class="fas fa-file-invoice"></i>
        </div>
        ลงบันทึกรายการ
    </h2>

    {#if feedback}
        <div
            class={`mb-4 rounded-xl p-4 border text-sm ${feedback.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                : "bg-red-50 border-red-200 text-red-700"}`}
            role="status"
            aria-live="polite"
        >
            <div class="font-semibold">{feedback.message}</div>
        </div>
    {/if}

    {#if lastSubmissionSummary}
        <div class="mb-4 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4">
            <div class="text-sm font-semibold text-indigo-700 mb-2">
                สรุปรายการที่เพิ่งบันทึก
            </div>
            <div class="grid grid-cols-2 gap-2 text-sm text-gray-700">
                <div>ประเภท: {lastSubmissionSummary.itemType}</div>
                <div>แผนก: {lastSubmissionSummary.department}</div>
                <div>จำนวนรายการ: {lastSubmissionSummary.rowCount}</div>
                <div>
                    ยอดรวม: ฿ {formatCurrency(lastSubmissionSummary.totalAmount)}
                </div>
            </div>
            <button
                type="button"
                class="mt-3 text-sm font-semibold text-indigo-700 hover:text-indigo-800 underline"
                on:click={() => dispatch("gotoTracking")}
            >
                ไปติดตามเอกสารของฉัน
            </button>
        </div>
    {/if}

    <form on:submit|preventDefault={handleSubmit} class="space-y-4">
        <div>
            <label for="itemType" class="block text-sm font-semibold text-gray-700 mb-1.5"
                >ประเภทรายการ</label
            >
            <select
                id="itemType"
                bind:value={itemType}
                required
                class={`w-full px-4 py-3 rounded-xl bg-gray-50 border focus:bg-white focus:ring-4 transition-all text-gray-800 font-medium ${fieldErrors.itemType
                    ? "border-red-300 focus:ring-red-100 focus:border-red-500"
                    : "border-gray-200 focus:ring-indigo-100 focus:border-indigo-500"}`}
            >
                <option value="">เลือกประเภท...</option>
                {#each appData?.itemTypes || [] as type}
                    <option value={type}>{type}</option>
                {/each}
            </select>
            {#if fieldErrors.itemType}
                <p class="mt-1 text-xs text-red-600">{fieldErrors.itemType}</p>
            {/if}
        </div>

        {#if isTravel}
            <div
                class="p-4 bg-indigo-50/50 rounded-2xl border border-indigo-100 space-y-4 animate-in fade-in slide-in-from-top-4"
            >
                <div>
                    <label
                        for="workOrder"
                        class="block text-sm font-semibold text-gray-700 mb-1.5"
                        >เลขที่คำสั่ง</label
                    >
                    <input
                        id="workOrder"
                        type="text"
                        bind:value={workOrder}
                        placeholder="เช่น 123/2567"
                        class={`w-full px-4 py-3 rounded-xl bg-white border focus:ring-4 transition-all ${fieldErrors.workOrder
                            ? "border-red-300 focus:ring-red-100 focus:border-red-500"
                            : "border-gray-200 focus:ring-indigo-100 focus:border-indigo-500"}`}
                    />
                    {#if fieldErrors.workOrder}
                        <p class="mt-1 text-xs text-red-600">
                            {fieldErrors.workOrder}
                        </p>
                    {/if}
                </div>
                <div class="grid grid-cols-2 gap-4">
                    <div>
                        <label
                            for="travelDateStart"
                            class="block text-sm font-semibold text-gray-700 mb-1.5"
                            >วันเริ่ม</label
                        >
                        <input
                            id="travelDateStart"
                            type="date"
                            bind:value={travelDateStart}
                            class={`w-full px-4 py-3 rounded-xl bg-white border focus:ring-4 transition-all ${fieldErrors.travelDateRange
                                ? "border-red-300 focus:ring-red-100 focus:border-red-500"
                                : "border-gray-200 focus:ring-indigo-100 focus:border-indigo-500"}`}
                        />
                    </div>
                    <div>
                        <label
                            for="travelDateEnd"
                            class="block text-sm font-semibold text-gray-700 mb-1.5"
                            >วันสิ้นสุด</label
                        >
                        <input
                            id="travelDateEnd"
                            type="date"
                            bind:value={travelDateEnd}
                            class={`w-full px-4 py-3 rounded-xl bg-white border focus:ring-4 transition-all ${fieldErrors.travelDateRange
                                ? "border-red-300 focus:ring-red-100 focus:border-red-500"
                                : "border-gray-200 focus:ring-indigo-100 focus:border-indigo-500"}`}
                        />
                    </div>
                </div>
                {#if fieldErrors.travelDateRange}
                    <p class="text-xs text-red-600">{fieldErrors.travelDateRange}</p>
                {/if}
            </div>
        {/if}

        <div>
            <label for="department" class="block text-sm font-semibold text-gray-700 mb-1.5"
                >แผนก</label
            >
            <select
                id="department"
                bind:value={department}
                required
                class={`w-full px-4 py-3 rounded-xl bg-gray-50 border focus:bg-white focus:ring-4 transition-all text-gray-800 font-medium ${fieldErrors.department
                    ? "border-red-300 focus:ring-red-100 focus:border-red-500"
                    : "border-gray-200 focus:ring-indigo-100 focus:border-indigo-500"}`}
            >
                <option value="">เลือกแผนก...</option>
                {#each appData?.departments || [] as d}
                    <option value={d}>{d}</option>
                {/each}
            </select>
            {#if fieldErrors.department}
                <p class="mt-1 text-xs text-red-600">{fieldErrors.department}</p>
            {/if}
        </div>

        {#if department}
            {#if isTravel}
                <div
                    class="animate-in fade-in slide-in-from-top-4 duration-300"
                >
                    <p class="block text-sm font-semibold text-gray-700 mb-2">
                        รายชื่อผู้เดินทาง
                    </p>
                    <div
                        class="max-h-64 overflow-y-auto pr-2 space-y-2 custom-scrollbar"
                    >
                        {#each rosterChecked as u, idx}
                            <div class="space-y-1">
                                <label
                                    class={`flex items-center p-3 border rounded-xl cursor-pointer transition-colors group ${travelRowClass(idx)}`}
                                >
                                    <div class="relative flex items-center">
                                        <input
                                            type="checkbox"
                                            bind:checked={u.checked}
                                            class="peer h-5 w-5 cursor-pointer appearance-none rounded-md border-2 border-gray-300 checked:border-indigo-500 checked:bg-indigo-500 transition-all"
                                        />
                                        <svg
                                            class="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 pointer-events-none opacity-0 peer-checked:opacity-100 text-white fill-current transition-opacity delay-75"
                                            viewBox="0 0 20 20"
                                        >
                                            <path
                                                d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                                            ></path>
                                        </svg>
                                    </div>
                                    <span
                                        class="ml-3 text-gray-700 flex-1 font-medium select-none"
                                        >{u.name}</span
                                    >
                                    <input
                                        type="number"
                                        step="0.01"
                                        bind:value={u.amount}
                                        on:input={() => toggleCheck(idx)}
                                        placeholder="0.00"
                                        class={`w-28 px-3 py-2 text-right rounded-lg border focus:ring-2 text-sm font-medium ${travelRowErrors[idx]
                                            ? "border-red-300 focus:ring-red-100 focus:border-red-500"
                                            : "border-gray-200 focus:ring-indigo-100 focus:border-indigo-500"}`}
                                        on:click|preventDefault
                                    />
                                </label>
                                {#if travelRowErrors[idx]}
                                    <p class="text-xs text-red-600 pl-8">
                                        {travelRowErrors[idx]}
                                    </p>
                                {/if}
                            </div>
                        {/each}
                    </div>
                    {#if fieldErrors.users}
                        <p class="mt-2 text-xs text-red-600">{fieldErrors.users}</p>
                    {/if}

                    <div class="rounded-xl border border-indigo-100 bg-white p-3">
                        <div class="text-xs text-gray-500">สรุปแบบเรียลไทม์</div>
                        <div class="mt-1 flex items-baseline justify-between">
                            <div class="text-sm font-medium text-gray-700">
                                {travelSelectedUsers.length} รายการ
                            </div>
                            <div class="text-lg font-bold text-indigo-700">
                                ฿ {formatCurrency(travelTotal)}
                            </div>
                        </div>
                    </div>
                </div>
            {:else}
                <div
                    class="space-y-4 animate-in fade-in slide-in-from-top-4 duration-300"
                >
                    <div>
                        <label
                            for="claimerName"
                            class="block text-sm font-semibold text-gray-700 mb-1.5"
                            >ชื่อผู้เบิก</label
                        >
                        <select
                            id="claimerName"
                            bind:value={name}
                            class={`w-full px-4 py-3 rounded-xl bg-gray-50 border focus:bg-white focus:ring-4 transition-all text-gray-800 font-medium ${fieldErrors.name
                                ? "border-red-300 focus:ring-red-100 focus:border-red-500"
                                : "border-gray-200 focus:ring-indigo-100 focus:border-indigo-500"}`}
                        >
                            <option value="">-- เลือกรายชื่อ --</option>
                            {#each availableNames as n}
                                <option value={n}>{n}</option>
                            {/each}
                        </select>
                        {#if fieldErrors.name}
                            <p class="mt-1 text-xs text-red-600">
                                {fieldErrors.name}
                            </p>
                        {/if}
                    </div>
                    <div>
                        <label
                            for="amount"
                            class="block text-sm font-semibold text-gray-700 mb-1.5"
                            >จำนวนเงิน (บาท)</label
                        >
                        <div class="relative">
                            <div
                                class="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-gray-400 font-medium"
                            >
                                ฿
                            </div>
                            <input
                                id="amount"
                                type="number"
                                step="0.01"
                                bind:value={amount}
                                placeholder="0.00"
                                class={`w-full pl-10 pr-4 py-3 rounded-xl bg-gray-50 border focus:bg-white focus:ring-4 transition-all font-semibold font-mono text-lg text-gray-800 ${fieldErrors.amount
                                    ? "border-red-300 focus:ring-red-100 focus:border-red-500"
                                    : "border-gray-200 focus:ring-indigo-100 focus:border-indigo-500"}`}
                            />
                        </div>
                        {#if fieldErrors.amount}
                            <p class="mt-1 text-xs text-red-600">
                                {fieldErrors.amount}
                            </p>
                        {/if}
                    </div>
                </div>
            {/if}
        {/if}

        <button
            disabled={isSubmitting}
            type="submit"
            class="w-full mt-6 bg-indigo-600 hover:bg-indigo-700 text-white p-4 justify-center items-center flex gap-2 rounded-xl font-bold text-[15px] shadow-lg shadow-indigo-600/30 active:scale-[0.98] transition-all disabled:opacity-70 disabled:cursor-not-allowed"
        >
            {#if isSubmitting}
                <i class="fas fa-circle-notch animate-spin"></i> กำลังบันทึก...
            {:else}
                <i class="fas fa-paper-plane mr-1"></i> บันทึกข้อมูล
            {/if}
        </button>
    </form>
</div>
