<script>
    import { createEventDispatcher } from "svelte";
    const dispatch = createEventDispatcher();

    export let appData = {};

    let itemType = "";
    let workOrder = "";
    let department = "";
    let name = "";
    let amount = "";
    let travelDateStart = "";
    let travelDateEnd = "";

    let isSubmitting = false;

    // Roster Checkboxes for Travel
    let rosterChecked = [];

    $: isTravel = itemType === "เบี้ยเลี้ยง/ที่พัก";
    $: availableNames = appData?.rosterMap?.[department] || [];

    $: if (department && isTravel) {
        // Reset and populate travel names when dept changes
        rosterChecked = availableNames.map((n) => ({
            name: n,
            checked: false,
            amount: "",
        }));
    }

    async function handleSubmit() {
        if (!itemType) return alert("กรุณาเลือกประเภทรายการ");
        if (!department) return alert("กรุณาเลือกแผนก");

        isSubmitting = true;

        let payload = {
            itemType,
            department,
            workOrder,
            travelDateStart,
            travelDateEnd,
        };

        if (isTravel) {
            payload.users = rosterChecked
                .filter((user) => user.checked && user.amount > 0)
                .map((u) => ({
                    name: u.name,
                    amount: u.amount,
                }));
            if (payload.users.length === 0) {
                isSubmitting = false;
                return alert("กรุณาเลือกรายชื่อและใส่จำนวนเงินให้ถูกต้อง");
            }
        } else {
            if (!name) {
                isSubmitting = false;
                return alert("กรุณาเลือกชื่อพนักงาน");
            }
            if (!amount || amount <= 0) {
                isSubmitting = false;
                return alert("กรุณาระบุจำนวนเงิน");
            }
            payload.name = name;
            payload.amount = amount;
        }

        try {
            const res = await fetch("/api/submit", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });
            const data = await res.json();

            if (data.success) {
                alert(data.message); // Todo: replace with custom modal
                resetForm();
                dispatch("refresh"); // trigger parent to fetch updated data
            } else {
                alert(data.message);
            }
        } catch (e) {
            alert("Error: " + e.message);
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
        if (rosterChecked.length) {
            rosterChecked = rosterChecked.map((r) => ({
                ...r,
                checked: false,
                amount: "",
            }));
        }
    }

    function toggleCheck(idx) {
        if (!rosterChecked[idx].checked && rosterChecked[idx].amount) {
            rosterChecked[idx].checked = true;
        }
    }
</script>

<div
    class="bg-white rounded-3xl p-6 shadow-xl shadow-indigo-100/50 border border-white/50 backdrop-blur-sm relative overflow-hidden"
>
    <h2 class="text-lg font-bold text-gray-800 mb-6 flex items-center gap-2">
        <div
            class="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600"
        >
            <i class="fas fa-file-invoice"></i>
        </div>
        ข้อมูลการเบิก
    </h2>

    <form on:submit|preventDefault={handleSubmit} class="space-y-4">
        <div>
            <label class="block text-sm font-semibold text-gray-700 mb-1.5"
                >ประเภทรายการ</label
            >
            <select
                bind:value={itemType}
                required
                class="w-full px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:ring-4 focus:ring-indigo-100 focus:border-indigo-500 transition-all text-gray-800 font-medium"
            >
                <option value="">เลือกประเภท...</option>
                {#each appData?.itemTypes || [] as type}
                    <option value={type}>{type}</option>
                {/each}
            </select>
        </div>

        {#if isTravel}
            <div
                class="p-4 bg-indigo-50/50 rounded-2xl border border-indigo-100 space-y-4 animate-in fade-in slide-in-from-top-4"
            >
                <div>
                    <label
                        class="block text-sm font-semibold text-gray-700 mb-1.5"
                        >เลขที่คำสั่ง</label
                    >
                    <input
                        type="text"
                        bind:value={workOrder}
                        placeholder="เช่น 123/2567"
                        class="w-full px-4 py-3 rounded-xl bg-white border border-gray-200 focus:ring-4 focus:ring-indigo-100 focus:border-indigo-500 transition-all"
                    />
                </div>
                <div class="grid grid-cols-2 gap-4">
                    <div>
                        <label
                            class="block text-sm font-semibold text-gray-700 mb-1.5"
                            >วันเริ่ม</label
                        >
                        <input
                            type="date"
                            bind:value={travelDateStart}
                            class="w-full px-4 py-3 rounded-xl bg-white border border-gray-200 focus:ring-4 focus:ring-indigo-100 focus:border-indigo-500 transition-all"
                        />
                    </div>
                    <div>
                        <label
                            class="block text-sm font-semibold text-gray-700 mb-1.5"
                            >วันสิ้นสุด</label
                        >
                        <input
                            type="date"
                            bind:value={travelDateEnd}
                            class="w-full px-4 py-3 rounded-xl bg-white border border-gray-200 focus:ring-4 focus:ring-indigo-100 focus:border-indigo-500 transition-all"
                        />
                    </div>
                </div>
            </div>
        {/if}

        <div>
            <label class="block text-sm font-semibold text-gray-700 mb-1.5"
                >แผนก</label
            >
            <select
                bind:value={department}
                required
                class="w-full px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:ring-4 focus:ring-indigo-100 focus:border-indigo-500 transition-all text-gray-800 font-medium"
            >
                <option value="">เลือกแผนก...</option>
                {#each appData?.departments || [] as d}
                    <option value={d}>{d}</option>
                {/each}
            </select>
        </div>

        {#if department}
            {#if isTravel}
                <div
                    class="animate-in fade-in slide-in-from-top-4 duration-300"
                >
                    <label
                        class="block text-sm font-semibold text-gray-700 mb-2"
                        >รายชื่อผู้เดินทาง</label
                    >
                    <div
                        class="max-h-64 overflow-y-auto pr-2 space-y-2 custom-scrollbar"
                    >
                        {#each rosterChecked as u, idx}
                            <label
                                class="flex items-center p-3 bg-gray-50 hover:bg-white border border-gray-200 rounded-xl cursor-pointer transition-colors group"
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
                                    class="w-24 px-3 py-1.5 text-right rounded-lg border border-gray-200 focus:ring-2 focus:ring-indigo-100 focus:border-indigo-500 text-sm font-medium"
                                    on:click|preventDefault
                                />
                            </label>
                        {/each}
                    </div>
                </div>
            {:else}
                <div
                    class="space-y-4 animate-in fade-in slide-in-from-top-4 duration-300"
                >
                    <div>
                        <label
                            class="block text-sm font-semibold text-gray-700 mb-1.5"
                            >ชื่อผู้เบิก</label
                        >
                        <select
                            bind:value={name}
                            class="w-full px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:ring-4 focus:ring-indigo-100 focus:border-indigo-500 transition-all text-gray-800 font-medium"
                        >
                            <option value="">-- เลือกรายชื่อ --</option>
                            {#each availableNames as n}
                                <option value={n}>{n}</option>
                            {/each}
                        </select>
                    </div>
                    <div>
                        <label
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
                                type="number"
                                step="0.01"
                                bind:value={amount}
                                placeholder="0.00"
                                class="w-full pl-10 pr-4 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:ring-4 focus:ring-indigo-100 focus:border-indigo-500 transition-all font-semibold font-mono text-lg text-gray-800"
                            />
                        </div>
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
