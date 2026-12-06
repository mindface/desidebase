<script lang="ts">
  import bundledCatalog from '../../tooljson/t01.json';
  import Evaluator from './components/Evaluator.svelte';
  import InformationJudgmentSpec from './components/InformationJudgmentSpec.svelte';
  import Footer from './components/footer.svelte';
  import type { Catalog, Source } from './types';
  import {
    initDB,
    loadUser,
    dbReady
  } from "./store/appStore";

  let activeTab = "home";

  const stages = [
    { value: 'all', label: 'すべての区分' },
    { value: 'A', label: 'A: 公共データ' },
    { value: 'B', label: 'B: 規格・専門団体' },
    { value: 'C', label: 'C: 事業者エビデンス' },
    { value: 'X', label: 'X: 補助・媒介' }
  ];
  const tiers = ['all', 'S1', 'S2', 'S3', 'S4', 'S5'] as const;

  let catalog: Catalog = bundledCatalog as Catalog;
  let query = '';
  let stage = 'all';
  let tier = 'all';
  let urlsOnly = false;
  let loadMessage = '';
  let page = location.hash === '#evaluation'
    ? 'evaluation'
    : location.hash === '#judgment'
      ? 'userevaluation'
      : 'search';

  function changePage(next: string): void {
    page = next;
    location.hash = next === 'evaluation' ? 'evaluation' : next === 'userevaluation' ? 'judgment' : '';
  }

  function searchText(source: Source): string {
    return [source.source_id, source.name, source.stage, source.tier, source.url ?? '', source.verify_by]
      .join(' ')
      .toLocaleLowerCase('ja-JP');
  }

  function resetFilters(): void {
    query = '';
    stage = 'all';
    tier = 'all';
    urlsOnly = false;
  }

  function restoreBundled(): void {
    catalog = bundledCatalog as Catalog;
    loadMessage = '同梱の t01.json に戻しました。';
    resetFilters();
  }

  async function loadLocalCatalog(event: Event): Promise<void> {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    try {
      const parsed: unknown = JSON.parse(await file.text());
      const candidate = parsed as Catalog;
      if (!Array.isArray(candidate.sources)) {
        throw new Error('sources 配列が見つかりません。');
      }
      const valid = candidate.sources.every(
        (source) => source && typeof source.source_id === 'string' && typeof source.name === 'string'
      );
      if (!valid) throw new Error('各 source に source_id と name が必要です。');

      catalog = candidate;
      loadMessage = `「${file.name}」をブラウザ内で読み込みました（${candidate.sources.length} 件）。`;
      resetFilters();
    } catch (error) {
      loadMessage = `読み込めませんでした: ${error instanceof Error ? error.message : 'JSON の形式が不正です。'}`;
    } finally {
      input.value = '';
    }
  }

  $: sources = catalog.sources ?? [];
  $: normalizedQuery = query.trim().toLocaleLowerCase('ja-JP');
  $: results = sources.filter((source) => {
    const matchesQuery = !normalizedQuery || searchText(source).includes(normalizedQuery);
    const matchesStage = stage === 'all' || source.stage === stage;
    const matchesTier = tier === 'all' || source.tier === tier;
    const matchesUrl = !urlsOnly || Boolean(source.url);
    return matchesQuery && matchesStage && matchesTier && matchesUrl;
  });
  $: sourceCount = sources.length;
  $: urlCount = sources.filter((source) => source.url).length;
</script>

<svelte:head>
  <title>情報源 URL 検索</title>
</svelte:head>

<main>
  <nav class="top-nav" aria-label="機能切替">
    <button class:active={page === 'search'} type="button" onclick={() => changePage('search')}>情報源 URL 検索</button>
    <button class:active={page === 'evaluation'} type="button" onclick={() => changePage('evaluation')}>情報の評価台帳</button>
    <button class:active={page === 'userevaluation'} type="button" aria-current={page === 'userevaluation' ? 'page' : undefined} onclick={() => changePage('userevaluation')}>認知情報の状況把握</button>
  </nav>
  {#if page === 'search'}
  <header class="hero">
    <p class="eyebrow">REFERENCE DEMO · CLIENT-SIDE ONLY</p>
    <h1>情報源 URL 検索</h1>
    <p class="lead">現行のソース台帳を、ブラウザ内だけで絞り込みます。</p>
    <p class="notice">この画面は URL へアクセス、存在確認、クロール、保存をしません。表示する情報は台帳の登録内容です。</p>
  </header>

  <section class="summary" aria-label="台帳の概要">
    <div><strong>{sourceCount}</strong><span>登録情報源</span></div>
    <div><strong>{urlCount}</strong><span>URL 登録済み</span></div>
    <div><strong>{catalog.schema_version ?? '—'}</strong><span>台帳スキーマ</span></div>
  </section>

  <section class="controls" aria-label="検索条件">
    <label class="search-label" for="search">キーワード</label>
    <input id="search" bind:value={query} placeholder="例: 統計、go.jp、EDINET、SRC-JP-001" autocomplete="off" />

    <div class="filter-row">
      <label>区分
        <select bind:value={stage}>
          {#each stages as option}
            <option value={option.value}>{option.label}</option>
          {/each}
        </select>
      </label>

      <label>信頼階層
        <select bind:value={tier}>
          {#each tiers as option}
            <option value={option}>{option === 'all' ? 'すべて' : option}</option>
          {/each}
        </select>
      </label>

      <label class="check"><input type="checkbox" bind:checked={urlsOnly} /> URL 登録済みのみ</label>
      <button class="secondary" type="button" onclick={resetFilters}>条件をリセット</button>
    </div>
  </section>

  <section class="local-file" aria-label="ローカル台帳の読み込み">
    <div>
      <h2>別の台帳をローカル読込</h2>
      <p>同形式の JSON を選ぶと、そのファイルだけをこのタブ内で検索できます。サーバーへ送信しません。</p>
    </div>
    <div class="file-actions">
      <label class="file-button">JSON を選択<input type="file" accept="application/json,.json" onchange={loadLocalCatalog} /></label>
      <button class="secondary" type="button" onclick={restoreBundled}>同梱台帳に戻す</button>
    </div>
    {#if loadMessage}<p class="load-message" aria-live="polite">{loadMessage}</p>{/if}
  </section>

  <section class="results" aria-live="polite">
    <div class="results-heading">
      <h2>検索結果</h2>
      <p><strong>{results.length}</strong> / {sourceCount} 件</p>
    </div>

    {#if results.length}
      <ul class="cards">
        {#each results as source (source.source_id)}
          <li>
            <article>
              <div class="card-topline">
                <code>{source.source_id}</code>
                <div class="badges"><span class="stage stage-{source.stage}">{source.stage}</span><span class="tier">{source.tier}</span></div>
              </div>
              <h3>{source.name}</h3>
              {#if source.url}
                <a class="url" href={source.url} target="_blank" rel="noreferrer noopener">{source.url}<span aria-hidden="true"> ↗</span></a>
              {:else}
                <p class="no-url">個別 URL は未登録</p>
              {/if}
              <details>
                <summary>確認時の観点</summary>
                <p>{source.verify_by}</p>
              </details>
            </article>
          </li>
        {/each}
      </ul>
    {:else}
      <div class="empty"><p>一致する情報源はありません。</p><button type="button" onclick={resetFilters}>検索条件をリセット</button></div>
    {/if}
  </section>

  <footer>
    <p>データ出典: リポジトリ内 <code>tooljson/t01.json</code>（このデモへの同梱時点の内容）。検証時は各情報源の利用規約・公開日・原典を確認してください。</p>
  </footer>
  {:else if page === 'evaluation'}
    <Evaluator />
    <Footer />
  {:else}
    <InformationJudgmentSpec />
    <Footer />
  {/if}
</main>
