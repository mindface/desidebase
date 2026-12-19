<script lang="ts">
  import { onMount } from 'svelte';
  import SelectURL from './components/SelectURL.svelte';
  import Evaluator from './components/Evaluator.svelte';
  import InformationJudgmentSpec from './components/InformationJudgmentSpec.svelte';
  import PublicInformationReviewPage from './components/PublicInformationReviewPage.svelte';
  import Footer from './components/Footer.svelte';

  const appTabs = [
    {
      id: 'userevaluation',
      hash: '#judgment',
      label: '認知情報の状況把握',
      component: InformationJudgmentSpec,
      footer: '情報判断仕様'
    },
    {
      id: 'public-review',
      hash: '#public-review',
      label: '公的資料の確認プロセス',
      component: PublicInformationReviewPage,
      footer: '公的資料の確認プロセス'
    },
    {
      id: 'search',
      hash: '#search',
      label: '情報源 URL 検索',
      component: SelectURL,
      footer: '情報源台帳'
    },
    {
      id: 'evaluation',
      hash: '#evaluation',
      label: '情報の評価台帳',
      component: Evaluator,
      footer: '評価結果'
    }
  ] as const;

  type AppTabId = (typeof appTabs)[number]['id'];

  function tabFromHash(hash: string): AppTabId {
    if (hash === '#userevaluation') return 'userevaluation';
    return appTabs.find((tab) => tab.hash === hash)?.id ?? 'userevaluation';
  }

  let activeTabId = $state<AppTabId>(tabFromHash(location.hash));
  let activeTabTitle = $derived(
    appTabs.find((tab) => tab.id === activeTabId)?.label ?? appTabs[0].label
  );

  function changeTab(id: AppTabId): void {
    activeTabId = id;
    location.hash = appTabs.find((tab) => tab.id === id)?.hash ?? appTabs[0].hash;
  }

  function handleHashChange(): void {
    activeTabId = tabFromHash(location.hash);
  }

  onMount(() => {
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  });
</script>

<svelte:head>
  <title>{activeTabTitle}</title>
</svelte:head>

<main>
  <div class="top-nav" role="tablist" aria-label="アプリ機能">
    {#each appTabs as tab (tab.id)}
      <button
        id={`${tab.id}-tab`}
        class:active={activeTabId === tab.id}
        role="tab"
        aria-selected={activeTabId === tab.id}
        aria-controls={`${tab.id}-panel`}
        type="button"
        onclick={() => changeTab(tab.id)}
      >{tab.label}</button>
    {/each}
  </div>
  {#each appTabs as tab (tab.id)}
    {@const TabComponent = tab.component}
    <div
      id={`${tab.id}-panel`}
      role="tabpanel"
      aria-labelledby={`${tab.id}-tab`}
      hidden={activeTabId !== tab.id}
    >
      <TabComponent />
      <Footer detail={tab.footer} />
    </div>
  {/each}
</main>
