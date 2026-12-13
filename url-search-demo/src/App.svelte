<script lang="ts">
import SelectURL from './components/SelectURL.svelte';
import Evaluator from './components/Evaluator.svelte';
import InformationJudgmentSpec from './components/InformationJudgmentSpec.svelte';
import Footer from './components/Footer.svelte';
import { onMount } from 'svelte';

let page = location.hash === '#evaluation'
  ? 'evaluation'
  : location.hash === '#search'
    ? 'search'
    : 'userevaluation';

const handleHashChange = () => {
  const hash = location.hash;
  if (hash === '#evaluation') {
    page = 'evaluation';
  } else if (hash === '#judgment' || hash === '#userevaluation') {
    page = 'userevaluation';
  } else {
    page = 'search';
  }
};

function changePage(next: string): void {
  page = next;
  location.hash = next === 'userevaluation' ? 'judgment' : next;
}

onMount(() => {
  window.addEventListener('hashchange', handleHashChange);
  return () => window.removeEventListener('hashchange', handleHashChange);
});
</script>

<main>
  <nav class="top-nav" aria-label="機能切替">
    <button class:active={page === 'userevaluation'} type="button" onclick={() => changePage('userevaluation')}>認知情報の状況把握</button>
    <button class:active={page === 'search'} type="button" onclick={() => changePage('search')}>情報源 URL 検索</button>
    <button class:active={page === 'evaluation'} type="button" onclick={() => changePage('evaluation')}>情報の評価台帳</button>
  </nav>
  {#if page === 'userevaluation'}
    <InformationJudgmentSpec />
    <Footer detail="情報判断仕様" />
  {:else if page === 'evaluation'}
    <Evaluator />
    <Footer detail="評価結果" />
  {:else  if page === 'search'}
    <SelectURL />
    <Footer detail="保存先は IndexedDB です。ブラウザデータを削除すると記録も失われる場合があります。評価記録と質問スキーマは JSON で書き出せます。" />
  {/if}
</main>
