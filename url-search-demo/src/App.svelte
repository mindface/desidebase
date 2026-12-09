<script lang="ts">
import SelectURL from './components/SelectURL.svelte';
import Evaluator from './components/Evaluator.svelte';
import InformationJudgmentSpec from './components/InformationJudgmentSpec.svelte';
import Footer from './components/Footer.svelte';

let page = location.hash === '#evaluation'
  ? 'evaluation'
  : location.hash === '#judgment'
    ? 'userevaluation'
    : 'search';

function changePage(next: string): void {
  page = next;
  location.hash = next === 'evaluation' ? 'evaluation' : next === 'userevaluation' ? 'judgment' : '';
}
</script>

<main>
  <nav class="top-nav" aria-label="機能切替">
    <button class:active={page === 'search'} type="button" onclick={() => changePage('search')}>情報源 URL 検索</button>
    <button class:active={page === 'evaluation'} type="button" onclick={() => changePage('evaluation')}>情報の評価台帳</button>
    <button class:active={page === 'userevaluation'} type="button" aria-current={page === 'userevaluation' ? 'page' : undefined} onclick={() => changePage('userevaluation')}>認知情報の状況把握</button>
  </nav>
  {#if page === 'search'}
  <SelectURL />
  <Footer detail="保存先は IndexedDB です。ブラウザデータを削除すると記録も失われる場合があります。評価記録と質問スキーマは JSON で書き出せます。" />
  {:else if page === 'evaluation'}
    <Evaluator />
    <Footer detail="評価結果" />
  {:else  if page === 'userevaluation'}
    <InformationJudgmentSpec />
    <Footer detail="情報判断仕様" />
  {/if}
</main>
