<script lang="ts">
  let { title, lead, notice } = $props();
</script>

<header class="compact">
  <h1>{title}</h1>
  <p class="lead">{lead}</p>
  <p class="notice">{notice}</p>
</header>