<script>
	import "../app.css";
</script>

<svelte:head>
	<title>E-Budget ระบบเบิกค่าใช้จ่ายออนไลน์</title>
	<meta
		name="viewport"
		content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no"
	/>
	<link
		href="https://fonts.googleapis.com/css2?family=Sarabun:wght@300;400;500;600;700&family=Inter:wght@400;500;600&display=swap"
		rel="stylesheet"
	/>
	<link
		href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css"
		rel="stylesheet"
	/>
</svelte:head>

<div
	class="min-h-screen bg-gray-50 text-gray-800 font-sarabun antialiased pb-20 overflow-x-hidden"
>
	<!-- Header Component Idea -->
	<header class="text-center pt-8 pb-6">
		<div class="inline-block relative">
			<div
				class="absolute inset-0 bg-indigo-500 blur-xl opacity-20 rounded-full"
			></div>
			<img
				src="https://i.pinimg.com/736x/5a/2b/a1/5a2ba15f3bbceb0f182f33b6c44de193.jpg"
				alt="Logo"
				class="relative w-24 h-24 rounded-2xl mx-auto mb-4 object-cover shadow-lg border border-white/50 ring-4 ring-white"
			/>
		</div>
		<h1
			class="text-2xl font-bold bg-gradient-to-br from-gray-900 to-gray-600 bg-clip-text text-transparent"
		>
			E-Budget
		</h1>
		<p class="text-sm font-medium text-gray-500 mt-1">
			ระบบเบิกค่าใช้จ่ายออนไลน์
		</p>
	</header>

	<main class="max-w-xl mx-auto px-4">
		<slot />
	</main>
</div>

<style global>
	:global(body) {
		font-family: "Sarabun", sans-serif;
		background-color: #f9fafb;
	}
</style>
