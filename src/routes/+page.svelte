<script>
    import { onMount } from "svelte";
    import Form from "$lib/components/Form.svelte";
    import Tracking from "$lib/components/Tracking.svelte";

    let activeTab = "form";
    /** @type {any} */
    let appData = null;
    let loading = true;
    /** @type {string | null} */
    let error = null;

    function goToTrackingTab() {
        activeTab = "status";
    }

    async function fetchData() {
        loading = true;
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
            loading = false;
        }
    }

    onMount(() => {
        fetchData();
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

{#if loading}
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
            on:click={fetchData}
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
                    on:refresh={fetchData}
                    on:gotoTracking={goToTrackingTab}
                />
            </div>
        {:else}
            <div class="animate-in fade-in slide-in-from-bottom-2 duration-300">
                <Tracking {appData} on:refresh={fetchData} />
            </div>
        {/if}
    </div>
{/if}
