<script>
    import { onMount } from "svelte";
    import Form from "$lib/components/Form.svelte";
    import Tracking from "$lib/components/Tracking.svelte";

    let activeTab = "form";
    /** @type {any} */
    let appData = null;
    let initialLoading = true;
    /** @type {string | null} */
    let error = null;
    /** @type {{ documentId?: string, submittedIds?: Array<{name: string, documentId: string}> } | null} */
    let toastData = null;

    /** @param {CustomEvent} e */
    function handleToast(e) {
        toastData = e.detail;
        // Removed auto-close timer so the user has time to read the document ID
    }

    function goToTrackingTab() {
        activeTab = "status";
    }

    async function fetchData(isInitial = false) {
        if (isInitial) initialLoading = true;
        error = null;
        try {
            const res = await fetch("/api/records");
            const data = await res.json();
            if (data.success) {
                appData = data;
            } else {
                error = data.error || "Unknown server error";
            }
        } catch (e) {
            error = e instanceof Error ? e.message : "Unknown error";
        } finally {
            if (isInitial) initialLoading = false;
        }
    }

    onMount(() => {
        fetchData(true);
    });
</script>

<!-- Navigation Tabs -->
<div
    class="bg-gray-200/80 p-1 rounded-2xl flex mb-6 shadow-inner backdrop-blur-sm"
>
    <button
        class="flex-1 py-3 px-4 rounded-xl text-sm font-bold transition-all duration-200 flex items-center justify-center gap-2 {activeTab ===
        'form'
            ? 'bg-white text-indigo-600 shadow-sm'
            : 'text-gray-500 hover:text-gray-700'}"
        on:click={() => (activeTab = "form")}
    >
        <i class="fas fa-plus-circle"></i> ลงบันทึกรายการ
    </button>
    <button
        class="flex-1 py-3 px-4 rounded-xl text-sm font-bold transition-all duration-200 flex items-center justify-center gap-2 {activeTab ===
        'status'
            ? 'bg-white text-indigo-600 shadow-sm'
            : 'text-gray-500 hover:text-gray-700'}"
        on:click={() => (activeTab = "status")}
    >
        <i class="fas fa-history"></i> ติดตามเอกสารของฉัน
    </button>
</div>

{#if initialLoading}
    <div
        class="flex flex-col items-center justify-center py-20 animate-pulse text-indigo-500"
    >
        <i class="fas fa-circle-notch animate-spin text-3xl mb-4"></i>
        <p class="font-semibold">กำลังโหลดข้อมูล...</p>
    </div>
{:else if error}
    <div
        class="bg-red-50 text-red-600 p-6 rounded-2xl border border-red-100 shadow-sm flex flex-col items-center text-center"
    >
        <i class="fas fa-exclamation-triangle text-3xl mb-3"></i>
        <p class="font-bold">เกิดข้อผิดพลาดในการโหลดข้อมูล</p>
        <p class="text-sm mt-1">{error}</p>
        <button
            on:click={() => fetchData(true)}
            class="mt-4 px-4 py-2 bg-red-100 hover:bg-red-200 rounded-lg text-sm font-bold transition-colors"
        >
            ลองใหม่อีกครั้ง
        </button>
    </div>
{:else}
    <div class="relative">
        {#if activeTab === "form"}
            <div class="animate-in fade-in slide-in-from-bottom-2 duration-300">
                <Form
                    {appData}
                    on:refresh={() => fetchData()}
                    on:toast={handleToast}
                    on:gotoTracking={goToTrackingTab}
                />
            </div>
        {:else}
            <div class="animate-in fade-in slide-in-from-bottom-2 duration-300">
                <Tracking {appData} on:refresh={() => fetchData()} />
            </div>
        {/if}
    </div>
{/if}

{#if toastData}
    <div
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm animate-in fade-in duration-200"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
    >
        <div class="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-300">
            <!-- Header -->
            <div class="bg-indigo-600 px-6 py-5 flex items-center gap-3">
                <div class="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                    <i class="fas fa-check text-white text-xl"></i>
                </div>
                <div>
                    <h3 id="modal-title" class="text-white font-bold text-lg">บันทึกข้อมูลสำเร็จ</h3>
                    <p class="text-indigo-100 text-sm">กรุณาจดเลขที่เอกสารเพื่อดำเนินการต่อ</p>
                </div>
            </div>

            <!-- Content -->
            <div class="p-6">
                {#if toastData.submittedIds && toastData.submittedIds.length > 0}
                    <div class="mb-4 text-sm font-semibold text-gray-700">เลขที่เอกสารแต่ละรายการ:</div>
                    <div class="space-y-3 max-h-60 overflow-y-auto custom-scrollbar pr-2">
                        {#each toastData.submittedIds as row}
                            <div class="flex flex-col sm:flex-row sm:items-center justify-between p-3 bg-gray-50 rounded-xl border border-gray-100 gap-2">
                                <span class="text-gray-700 font-medium truncate">{row.name}</span>
                                <div class="flex items-center gap-3 shrink-0">
                                    <span class="font-mono font-bold text-indigo-700 text-lg">{row.documentId || "—"}</span>
                                </div>
                            </div>
                        {/each}
                    </div>
                {:else if toastData.documentId !== undefined}
                    <div class="flex flex-col items-center justify-center p-6 bg-gray-50 rounded-2xl border border-gray-100 mb-2">
                        <span class="text-gray-500 text-sm font-medium mb-1">เลขที่เอกสารของคุณคือ</span>
                        <span class="font-mono font-bold text-indigo-700 text-4xl tracking-wider">{toastData.documentId || "—"}</span>
                    </div>
                {/if}
            </div>

            <!-- Footer -->
            <div class="p-6 pt-0 flex gap-3">
                <button
                    type="button"
                    class="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold py-3 px-4 rounded-xl transition-colors"
                    on:click={() => { toastData = null; }}
                >
                    รับทราบและปิด
                </button>
            </div>
        </div>
    </div>
{/if}
