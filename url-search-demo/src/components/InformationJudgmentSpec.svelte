<script lang="ts">
  import { onMount } from 'svelte';
  import BaseUserJudgmentSpec from './parts/BaseUserJudgmentSpec.svelte';
  import Header from './Header.svelte';
  import { informationJudgmentDb } from '../func/evaluation-db';
  import { normalizePersonalJudgmentStandard } from '../func/personal-judgment-standard';
  import { blankPublicInformationReview, normalizePublicInformationReview } from '../func/public-information-review';
  import { detailLevels, judgmentCategories, situationStatuses } from '../information-judgment-config';
  import type {
    InformationJudgmentRecord,
    InformationJudgmentSnapshot,
    JudgmentCategoryId,
    JudgmentInformationSource,
    JudgmentSituation,
    PersonalJudgmentStandard,
    SituationStatus
  } from '../types';

  const categoryIds: JudgmentCategoryId[] = ['P', 'J', 'E', 'T', 'R'];
  const maxMetadataBytes = 256 * 1024;
  const maxMetadataLength = 400;

  let standards: PersonalJudgmentStandard[] = [];
  let records: InformationJudgmentRecord[] = [];
  let personalStandards: PersonalJudgmentStandard[] = [];
  let situationStandardIds: Record<JudgmentCategoryId, string> = {
    P: '',
    J: '',
    E: '',
    T: '',
    R: ''
  };
  let form = blankRecord();
  let activeTab: 'standards' | 'information' = 'standards';
  let message = '';
  let saving = false;
  let newSourceUrl = '';
  let fetchingSourceId = '';

  function blankSituation(): JudgmentSituation {
    return { selectedOptions: [], status: 'unknown', evidenceSource: '', notes: '', referenceStandards: [] };
  }

  function blankRecord(): InformationJudgmentRecord {
    const now = new Date().toISOString();
    return {
      id: crypto.randomUUID(),
      createdAt: now,
      updatedAt: now,
      recordedAt: now,
      informationId: '',
      title: '',
      information: '',
      source: '',
      informationSources: [],
      appliedStandards: [],
      detailLevel: 1,
      userSelections: { P: [], J: [], E: [], T: [], R: [] },
      situation: {
        P: blankSituation(),
        J: blankSituation(),
        E: blankSituation(),
        T: blankSituation(),
        R: blankSituation()
      },
      publicInformationReview: blankPublicInformationReview(),
      checkedPrompts: {},
      uncheckedItems: '',
      reason: '',
      history: []
    };
  }

  function normalizeRecord(record: InformationJudgmentRecord): InformationJudgmentRecord {
    const empty = blankRecord();
    return {
      ...empty,
      ...structuredClone(record),
      informationSources: record.informationSources ?? [],
      appliedStandards: (record.appliedStandards ?? []).map(normalizePersonalJudgmentStandard),
      publicInformationReview: normalizePublicInformationReview(record.publicInformationReview),
      userSelections: { ...empty.userSelections, ...record.userSelections },
      situation: Object.fromEntries(categoryIds.map((id) => {
        const savedSituation = record.situation?.[id];
        return [id, {
          ...blankSituation(),
          ...savedSituation,
          selectedOptions: savedSituation?.selectedOptions ?? [],
          referenceStandards: (savedSituation?.referenceStandards ?? []).map(normalizePersonalJudgmentStandard)
        }];
      })) as Record<JudgmentCategoryId, JudgmentSituation>,
      checkedPrompts: record.checkedPrompts ?? {},
      history: (record.history ?? []).map((snapshot) => ({
        ...empty,
        ...snapshot,
        informationSources: snapshot.informationSources ?? [],
        appliedStandards: (snapshot.appliedStandards ?? []).map(normalizePersonalJudgmentStandard),
        publicInformationReview: normalizePublicInformationReview(snapshot.publicInformationReview),
        userSelections: { ...empty.userSelections, ...snapshot.userSelections },
        situation: Object.fromEntries(categoryIds.map((id) => {
          const savedSituation = snapshot.situation?.[id];
          return [id, {
            ...blankSituation(),
            ...savedSituation,
            selectedOptions: savedSituation?.selectedOptions ?? [],
            referenceStandards: (savedSituation?.referenceStandards ?? []).map(normalizePersonalJudgmentStandard)
          }];
        })) as Record<JudgmentCategoryId, JudgmentSituation>,
        checkedPrompts: snapshot.checkedPrompts ?? {}
      }))
    };
  }

  async function refresh(): Promise<void> {
    try {
      const [savedRecords, storedStandards] = await Promise.all([
        informationJudgmentDb.list(),
        informationJudgmentDb.getPersonalStandards()
      ]);
      records = savedRecords
        .map(normalizeRecord)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      personalStandards = storedStandards?.standards ?? [];
      standards = personalStandards;
    } catch (error) {
      message = `保存済み記録を読み込めませんでした: ${error instanceof Error ? error.message : 'IndexedDB を利用できません。'}`;
    }
  }

  async function loadStandards(): Promise<void> {
    try {
      standards = (await informationJudgmentDb.getPersonalStandards())?.standards ?? [];
      onStandardsChange(standards);
    } catch (error) {
      message = `個人の判断基準を読み込めませんでした: ${error instanceof Error ? error.message : 'IndexedDB を利用できません。'}`;
    }
  }

  function refreshForm(): void {
    form = { ...form };
  }

  function setText(key: 'informationId' | 'title' | 'information' | 'source' | 'uncheckedItems' | 'reason', value: string): void {
    form = { ...form, [key]: value };
  }

  function toggleSelection(
    categoryId: JudgmentCategoryId,
    optionId: string,
    selected: boolean,
    target: 'user' | 'situation'
  ): void {
    if (target === 'user') {
      const current = form.userSelections[categoryId];
      form.userSelections = {
        ...form.userSelections,
        [categoryId]: selected
          ? [...new Set([...current, optionId])]
          : current.filter((value) => value !== optionId)
      };
    } else {
      const current = form.situation[categoryId].selectedOptions;
      form.situation = {
        ...form.situation,
        [categoryId]: {
          ...form.situation[categoryId],
          selectedOptions: selected
            ? [...new Set([...current, optionId])]
            : current.filter((value) => value !== optionId)
        }
      };
    }
    refreshForm();
  }

  function updateSituation(
    categoryId: JudgmentCategoryId,
    key: keyof JudgmentSituation,
    value: string | string[] | SituationStatus
  ): void {
    form.situation = {
      ...form.situation,
      [categoryId]: { ...form.situation[categoryId], [key]: value }
    };
    refreshForm();
  }

  function togglePrompt(promptId: string, checked: boolean): void {
    form.checkedPrompts = { ...form.checkedPrompts, [promptId]: checked };
    refreshForm();
  }

  function applyStandard(standard: PersonalJudgmentStandard): void {
    const normalizedStandard = normalizePersonalJudgmentStandard(standard);
    const invalidCategory = judgmentCategories.find((category) =>
      normalizedStandard.userSelections[category.id].some(
        (optionId) => !category.options.some((option) => option.id === optionId)
      )
    );
    if (invalidCategory) {
      message = `個人基準「${standard.title}」の${categoryTitle(invalidCategory.id)}の選択項目が現在の項目と一致しません。基準を編集して保存し直してください。`;
      return;
    }

    form.appliedStandards = [
      ...form.appliedStandards.filter((item) => item.id !== normalizedStandard.id),
      normalizedStandard
    ];
    const appliedCategoryIds = categoryIds.filter(
      (categoryId) => normalizedStandard.userSelections[categoryId].length > 0
    );
    if (appliedCategoryIds.length) {
      form.userSelections = {
        ...form.userSelections,
        ...Object.fromEntries(appliedCategoryIds.map((categoryId) => [
          categoryId,
          [...normalizedStandard.userSelections[categoryId]]
        ]))
      };
      form.checkedPrompts = Object.fromEntries(
        Object.entries(form.checkedPrompts)
          .filter(([promptId]) => !appliedCategoryIds.some((categoryId) => promptId.startsWith(`${categoryId}_`)))
      );
    }
    activeTab = 'information';
    const appliedCategories = appliedCategoryIds.map(categoryTitle).join('、');
    message = appliedCategoryIds.length
      ? `個人基準「${standard.title}」を適用しました。選択があるカテゴリ（${appliedCategories}）の詳細選択だけを置き換え、他カテゴリや状況判定は変更していません。`
      : `個人基準「${standard.title}」を記録に追加しました。詳細選択肢は設定されていないため、userSelectionsは変更していません。`;
    refreshForm();
  }

  function addSituationReference(categoryId: JudgmentCategoryId): void {
    const standard = personalStandards.find(
      (item) => item.id === situationStandardIds[categoryId]
    );
    if (!standard) {
      message = `${categoryTitle(categoryId)}の個人基準を選択してください。`;
      return;
    }

    const normalizedStandard = normalizePersonalJudgmentStandard(standard);
    const category = judgmentCategories.find((item) => item.id === categoryId);
    if (!category || normalizedStandard.userSelections[categoryId].some(
      (optionId) => !category.options.some((option) => option.id === optionId)
    )) {
      message = `個人基準「${standard.title}」の選択項目が現在のカテゴリと一致しません。個人基準を編集してください。`;
      return;
    }

    const current = form.situation[categoryId].referenceStandards;
    if (current.some((item) => item.id === standard.id)) {
      message = `「${standard.title}」はすでに状況確認の参照基準に追加されています。`;
      return;
    }
    form.situation = {
      ...form.situation,
      [categoryId]: {
        ...form.situation[categoryId],
        referenceStandards: [...current, {
          ...normalizedStandard,
          userSelections: Object.fromEntries(categoryIds.map((id) => [
            id,
            [...normalizedStandard.userSelections[id]]
          ])) as Record<JudgmentCategoryId, string[]>
        }]
      }
    };
    message = `「${standard.title}」を${categoryTitle(categoryId)}の状況確認用の参照基準として追加しました。選択項目や状況判定へは自動転記していません。`;
    refreshForm();
  }

  function removeSituationReference(categoryId: JudgmentCategoryId, standardId: string): void {
    form.situation = {
      ...form.situation,
      [categoryId]: {
        ...form.situation[categoryId],
        referenceStandards: form.situation[categoryId].referenceStandards
          .filter((standard) => standard.id !== standardId)
      }
    };
    refreshForm();
  }

  function onStandardsChange(updatedStandards: PersonalJudgmentStandard[]): void {
    standards = updatedStandards;
    personalStandards = updatedStandards;
  }

  async function save(): Promise<void> {
    saving = true;
    try {
      form = normalizeRecord({ ...form, updatedAt: new Date().toISOString() });
      form = normalizeRecord(await informationJudgmentDb.save(form));
      await refresh();
      message = '情報判断をこのブラウザの IndexedDB に保存しました。変更前の内容は履歴に保持しています。';
    } catch (error) {
      message = `保存できませんでした: ${error instanceof Error ? error.message : 'ブラウザのストレージ設定を確認してください。'}`;
    } finally {
      saving = false;
    }
  }

  function edit(record: InformationJudgmentRecord): void {
    form = normalizeRecord(record);
    activeTab = 'information';
    message = '保存済みの情報判断を読み込みました。';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function createNew(): void {
    form = blankRecord();
    activeTab = 'information';
    message = '新しい情報判断を作成しています。';
  }

  async function remove(id: string): Promise<void> {
    if (!confirm('この情報判断と履歴を端末内ストレージから削除しますか？')) return;
    try {
      await informationJudgmentDb.remove(id);
      if (form.id === id) form = blankRecord();
      await refresh();
      message = '情報判断を削除しました。';
    } catch (error) {
      message = `削除できませんでした: ${error instanceof Error ? error.message : 'ブラウザのストレージ設定を確認してください。'}`;
    }
  }

  function validateSourceUrl(rawUrl: string): string {
    let url: URL;
    try {
      url = new URL(rawUrl.trim());
    } catch {
      throw new Error('URL の形式を確認してください。');
    }
    if (url.protocol !== 'https:' || url.username || url.password) {
      throw new Error('安全のため、認証情報を含まない HTTPS URL を登録してください。');
    }
    const hostname = url.hostname.toLowerCase();
    if (
      hostname === 'localhost'
      || hostname.endsWith('.localhost')
      || hostname.endsWith('.local')
      || hostname.startsWith('[')
      || /^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname)
    ) {
      throw new Error('公開 Web サイトの URL を入力してください。');
    }
    return url.href;
  }

  function addInformationSource(): void {
    try {
      const url = validateSourceUrl(newSourceUrl);
      if (form.informationSources.some((source) => source.url === url)) {
        throw new Error('この URL はすでに追加されています。');
      }
      form.informationSources = [
        ...form.informationSources,
        {
          id: crypto.randomUUID(),
          url,
          title: '',
          publisher: '',
          author: '',
          publishedAt: '',
          notes: '',
          categoryIds: []
        }
      ];
      newSourceUrl = '';
      message = '情報源を追加しました。ブラウザー取得を試すか、リンク先を開いて内容を手動で要約できます。';
      refreshForm();
    } catch (error) {
      message = error instanceof Error ? error.message : 'URL を追加できませんでした。';
    }
  }

  function updateInformationSource(
    sourceId: string,
    key: keyof JudgmentInformationSource,
    value: string | JudgmentCategoryId[]
  ): void {
    form.informationSources = form.informationSources.map((source) =>
      source.id === sourceId ? { ...source, [key]: value } : source
    );
    refreshForm();
  }

  function toggleSourceCategory(
    sourceId: string,
    categoryId: JudgmentCategoryId,
    checked: boolean
  ): void {
    const source = form.informationSources.find((item) => item.id === sourceId);
    if (!source) return;
    const categoryIds = checked
      ? [...new Set([...source.categoryIds, categoryId])]
      : source.categoryIds.filter((id) => id !== categoryId);
    updateInformationSource(sourceId, 'categoryIds', categoryIds);
  }

  function removeInformationSource(sourceId: string): void {
    form.informationSources = form.informationSources.filter((source) => source.id !== sourceId);
    refreshForm();
  }

  async function readLimitedResponse(response: Response): Promise<string> {
    if (!response.body) throw new Error('取得した応答に本文がありません。');
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        totalBytes += value.byteLength;
        if (totalBytes > maxMetadataBytes) {
          await reader.cancel();
          throw new Error('応答が大きすぎるため取得を中止しました（上限 256 KB）。');
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }
    const bytes = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return new TextDecoder().decode(bytes);
  }

  function firstText(...values: Array<string | null | undefined>): string {
    return values.map((value) => value?.trim() ?? '').find(Boolean)?.slice(0, maxMetadataLength) ?? '';
  }

  function extractHtmlMetadata(text: string): Omit<JudgmentInformationSource, 'id' | 'url' | 'notes' | 'categoryIds' | 'retrievedAt'> {
    const document = new DOMParser().parseFromString(text, 'text/html');
    const meta = (selector: string) => document.querySelector<HTMLMetaElement>(selector)?.content;
    return {
      title: firstText(meta('meta[property="og:title"]'), document.querySelector('title')?.textContent),
      publisher: firstText(meta('meta[property="og:site_name"]'), meta('meta[name="application-name"]')),
      author: firstText(meta('meta[name="author"]'), meta('meta[property="article:author"]')),
      publishedAt: firstText(
        meta('meta[property="article:published_time"]'),
        meta('meta[name="date"]'),
        meta('meta[property="article:modified_time"]')
      )
    };
  }

  function extractFeedMetadata(text: string): Omit<JudgmentInformationSource, 'id' | 'url' | 'notes' | 'categoryIds' | 'retrievedAt'> {
    const document = new DOMParser().parseFromString(text, 'application/xml');
    if (document.querySelector('parsererror')) throw new Error('XML/RSS の形式を解析できませんでした。');
    const get = (...names: string[]) => {
      for (const name of names) {
        const value = document.getElementsByTagName(name)[0]?.textContent;
        if (value?.trim()) return value.trim();
      }
      return '';
    };
    return {
      title: firstText(get('title')),
      publisher: firstText(get('source'), get('webMaster'), get('managingEditor'), get('generator')),
      author: firstText(get('author'), get('dc:creator')),
      publishedAt: firstText(get('pubDate'), get('published'), get('updated'))
    };
  }

  function extractJsonMetadata(text: string): Omit<JudgmentInformationSource, 'id' | 'url' | 'notes' | 'categoryIds' | 'retrievedAt'> {
    const parsed: unknown = JSON.parse(text);
    const item = Array.isArray(parsed) ? parsed[0] : parsed;
    if (!item || typeof item !== 'object') throw new Error('JSON にメタデータを見つけられませんでした。');
    const data = item as Record<string, unknown>;
    const value = (...keys: string[]) => {
      for (const key of keys) {
        const candidate = data[key];
        if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
        if (candidate && typeof candidate === 'object' && 'name' in candidate) {
          const name = candidate.name;
          if (typeof name === 'string' && name.trim()) return name.trim();
        }
      }
      return '';
    };
    return {
      title: firstText(value('title', 'headline', 'name')),
      publisher: firstText(value('publisher', 'site_name', 'source')),
      author: firstText(value('author', 'creator')),
      publishedAt: firstText(value('publishedAt', 'datePublished', 'published_at', 'pubDate', 'date'))
    };
  }

  async function fetchInformationSource(sourceId: string): Promise<void> {
    const source = form.informationSources.find((item) => item.id === sourceId);
    if (!source) return;
    fetchingSourceId = sourceId;
    try {
      const url = validateSourceUrl(source.url);
      const response = await fetch(url, {
        method: 'GET',
        mode: 'cors',
        credentials: 'omit',
        cache: 'no-store'
      });
      if (!response.ok) throw new Error(`サイトが HTTP ${response.status} を返しました。`);
      const contentType = response.headers.get('content-type')?.toLowerCase() ?? '';
      const isHtml = contentType.includes('text/html');
      const isJson = contentType.includes('json');
      const isXml = contentType.includes('xml') || contentType.includes('rss') || contentType.includes('atom');
      if (!isHtml && !isJson && !isXml) {
        throw new Error('この形式からはメタデータを取得できません。公開 HTML・JSON・RSS/XML を指定してください。');
      }
      const text = await readLimitedResponse(response);
      const metadata = isHtml
        ? extractHtmlMetadata(text)
        : isJson
          ? extractJsonMetadata(text)
          : extractFeedMetadata(text);
      if (!metadata.title && !metadata.publisher && !metadata.author && !metadata.publishedAt) {
        throw new Error('ページから取得できるタイトル等のメタデータがありません。リンクを開いて手動で記録してください。');
      }
      form.informationSources = form.informationSources.map((item) =>
        item.id === sourceId
          ? { ...item, ...metadata, retrievedAt: new Date().toISOString() }
          : item
      );
      message = '公開メタデータを取得しました。記事本文・投稿本文は取り込まず、判断内容は必要な範囲で要約してください。';
      refreshForm();
    } catch (error) {
      message = error instanceof TypeError
        ? '取得できませんでした。サイト側の CORS 制限・接続制限の可能性があります。リンクを開き、タイトルや内容を手動で記録してください。'
        : `URL から取得できませんでした: ${error instanceof Error ? error.message : 'ブラウザーの取得制限を確認してください。'}`;
    } finally {
      fetchingSourceId = '';
    }
  }

  function safeSourceHref(url: string): string {
    try {
      return validateSourceUrl(url);
    } catch {
      return '';
    }
  }

  function selectedLabels(categoryId: JudgmentCategoryId, optionIds: string[]): string {
    const category = judgmentCategories.find((item) => item.id === categoryId);
    return optionIds.map((id) => category?.options.find((option) => option.id === id)?.label ?? id).join('、');
  }

  function standardSelectionSummary(standard: PersonalJudgmentStandard): string {
    return categoryIds
      .filter((categoryId) => standard.userSelections[categoryId].length)
      .map((categoryId) => `${categoryId}: ${selectedLabels(categoryId, standard.userSelections[categoryId])}`)
      .join(' / ') || '詳細選択肢なし';
  }

  function snapshotSummary(snapshot: InformationJudgmentSnapshot): string {
    return categoryIds
      .filter((id) => snapshot.userSelections[id]?.length)
      .map((id) => `${id}: ${selectedLabels(id, snapshot.userSelections[id])}`)
      .join(' / ') || 'ユーザー選択なし';
  }

  function checkedPromptLabels(snapshot: InformationJudgmentSnapshot): string[] {
    return judgmentCategories.flatMap((category) =>
      category.prompts
        .filter((prompt) => snapshot.checkedPrompts?.[prompt.id])
        .map((prompt) => prompt.label)
    );
  }

  function categoryTitle(categoryId: JudgmentCategoryId): string {
    return judgmentCategories.find((item) => item.id === categoryId)?.title ?? categoryId;
  }

  function snapshotDate(snapshot: InformationJudgmentSnapshot): string {
    return new Date(snapshot.recordedAt).toLocaleString('ja-JP');
  }

  onMount(() => {
    void refresh();
    void loadStandards();
  });
</script>

<Header
  title="情報判断の設計"
  lead="個人の標準的な判断基準を、情報ごとの詳細な選択と状況確認につなげます。"
  notice="ユーザー自身の判断と原資料から確認した状況は別々に記録します。情報の正誤や信頼度は自動判定しません。"
/>

<div class="judgment-tabs" role="tablist" aria-label="情報判断の設定">
  <button
    id="standards-tab"
    class:active={activeTab === 'standards'}
    role="tab"
    aria-selected={activeTab === 'standards'}
    aria-controls="standards-panel"
    type="button"
    onclick={() => { activeTab = 'standards'; }}
  >個人の判断基準</button>
  <button
    id="information-tab"
    class:active={activeTab === 'information'}
    role="tab"
    aria-selected={activeTab === 'information'}
    aria-controls="information-panel"
    type="button"
    onclick={() => { activeTab = 'information'; }}
  >情報ごとの詳細判断</button>
</div>

{#if activeTab === 'standards'}
  <div id="standards-panel" role="tabpanel" aria-labelledby="standards-tab">
    <BaseUserJudgmentSpec onApply={applyStandard} onStandardsChange={onStandardsChange} />
  </div>
{:else}
  <div id="information-panel" role="tabpanel" aria-labelledby="information-tab">
    <details class="saved saved-records">
      <summary>保存済み情報判断（{records.length} 件）</summary>
      <div class="saved-heading">
        <p>このブラウザ内</p>
        <button class="secondary" type="button" onclick={() => createNew()}>新規作成</button>
      </div>

      {#if records.length}
        <ul>
          {#each records as item (item.id)}
            <li>
              <button class:selected={item.id === form.id} class="record" type="button" onclick={() => edit(item)}>
                {item.title || '名称未入力'}
                <small>{item.informationId || 'ID未入力'} · 更新 {new Date(item.updatedAt).toLocaleString('ja-JP')}</small>
              </button>
              <button class="icon-button" type="button" aria-label={`${item.title || '名称未入力'}を削除`} onclick={() => remove(item.id)}>×</button>
            </li>
          {/each}
        </ul>
      {:else}
        <p class="muted">まだ保存された記録はありません。</p>
      {/if}
    </details>
    <details class="saved saved-records saved-standards">
      <summary>保存済み個人基準（{standards.length} 件）</summary>
      <div class="saved-heading">
        <p>適用すると現在の入力フォームに反映します。既存記録へ適用する場合は先に保存済み情報判断を選択し、反映後に「情報判断を保存」を押してください。</p>
        <button class="secondary" type="button" onclick={() => { activeTab = 'standards'; }}>基準を管理</button>
      </div>

      {#if standards.length}
        <ul>
          {#each standards as standard (standard.id)}
            <li>
              <button
                class:selected={form.appliedStandards.some((item) => item.id === standard.id)}
                class="record"
                type="button"
                onclick={() => applyStandard(standard)}
              >
                {standard.title}
                <small>{standardSelectionSummary(standard)} · 更新 {new Date(standard.updatedAt).toLocaleString('ja-JP')}</small>
              </button>
            </li>
          {/each}
        </ul>
      {:else}
        <p class="muted">まだ個人基準がありません。基準を管理から登録できます。</p>
      {/if}
    </details>
    <div class="judgment-workspace">
      <aside class="target-section">
        <h2>判断対象</h2>
        <p class="section-note">判断したい情報と、自分が設定した基準を適用した記録です。</p>
        <label>情報対象 ID
          <input value={form.informationId} oninput={(event) => setText('informationId', event.currentTarget.value)} placeholder="例: INFO-001" />
        </label>
        <label>情報の名称
          <input value={form.title} oninput={(event) => setText('title', event.currentTarget.value)} placeholder="判断対象を識別できる名称" />
        </label>
        <label>自分の要約・判断したい内容
          <textarea value={form.information} oninput={(event) => setText('information', event.currentTarget.value)}></textarea>
        </label>
        <label>判断理由
          <textarea value={form.reason} oninput={(event) => setText('reason', event.currentTarget.value)}></textarea>
        </label>
        <label>未確認項目・後から再確認する内容
          <textarea value={form.uncheckedItems} oninput={(event) => setText('uncheckedItems', event.currentTarget.value)}></textarea>
        </label>
        <label>判断条件の詳細度
          <select value={form.detailLevel} onchange={(event) => { form.detailLevel = Number(event.currentTarget.value); refreshForm(); }}>
            {#each detailLevels as level}
              <option value={level.value}>{level.value} · {level.label}</option>
            {/each}
          </select>
        </label>
        <p class="muted">詳細度は判断条件の明確さであり、信頼度や正確性のスコアではありません。</p>

        {#if form.appliedStandards.length}
          <div class="applied-standards">
            <h3>適用した個人基準</h3>
            {#each form.appliedStandards as standard (standard.id)}
              <article>
                <strong>{standard.title}</strong>
                <p>{standard.criterion}</p>
                <small>{standardSelectionSummary(standard)}</small>
              </article>
            {/each}
          </div>
        {/if}

        <div class="form-actions">
          <p class="muted">ID: {form.id.slice(0, 8)}…</p>
          <button type="button" onclick={save} disabled={saving}>{saving ? '保存中…' : '情報判断を保存'}</button>
        </div>
      </aside>

      <div class="form-area">
        {#if message}<p class="load-message" aria-live="polite">{message}</p>{/if}

        <section class="form-section sources-section">
          <h2>情報源 URL と確認メモ</h2>
          <p class="section-note">SNS・ニュース・公共情報などの URL を追加します。取得できる場合も公開メタデータのみを読み込み、記事本文・投稿本文は取り込みません。要約や確認メモは自分の言葉で記録してください。</p>
          <form class="source-add" onsubmit={(event) => { event.preventDefault(); addInformationSource(); }}>
            <label>情報源 URL
              <input bind:value={newSourceUrl} type="url" placeholder="https://example.org/article" autocomplete="url" />
            </label>
            <button type="submit">URL を追加</button>
          </form>

          {#if form.informationSources.length}
            <div class="information-sources">
              {#each form.informationSources as source (source.id)}
                <article class="information-source">
                  <div class="source-title">
                    <h3>{source.title || source.publisher || source.url}</h3>
                    {#if safeSourceHref(source.url)}
                      <a href={safeSourceHref(source.url)} target="_blank" rel="noopener noreferrer">リンク先を開く ↗</a>
                    {/if}
                  </div>
                  <p class="source-url">{source.url}</p>
                  <div class="source-actions">
                    <button
                      class="secondary"
                      type="button"
                      disabled={fetchingSourceId === source.id}
                      onclick={() => fetchInformationSource(source.id)}
                    >{fetchingSourceId === source.id ? 'メタデータ取得中…' : '公開メタデータを取得'}</button>
                    <button class="icon-button" type="button" aria-label="情報源を削除" onclick={() => removeInformationSource(source.id)}>×</button>
                  </div>
                  <div class="field-grid">
                    <label>タイトル
                      <input value={source.title} oninput={(event) => updateInformationSource(source.id, 'title', event.currentTarget.value)} />
                    </label>
                    <label>発信元
                      <input value={source.publisher} oninput={(event) => updateInformationSource(source.id, 'publisher', event.currentTarget.value)} />
                    </label>
                    <label>著者・発信者
                      <input value={source.author} oninput={(event) => updateInformationSource(source.id, 'author', event.currentTarget.value)} />
                    </label>
                    <label>公開・更新日時
                      <input value={source.publishedAt} oninput={(event) => updateInformationSource(source.id, 'publishedAt', event.currentTarget.value)} />
                    </label>
                    <label class="wide">自分の要約・確認メモ
                      <textarea value={source.notes} oninput={(event) => updateInformationSource(source.id, 'notes', event.currentTarget.value)} placeholder="原資料を見て自分が確認した要点、判断に使う範囲など"></textarea>
                    </label>
                  </div>
                  <fieldset>
                    <legend>関連する判断カテゴリ</legend>
                    <div class="source-category-list">
                      {#each judgmentCategories as category}
                        <label>
                          <input
                            type="checkbox"
                            checked={source.categoryIds.includes(category.id)}
                            onchange={(event) => toggleSourceCategory(source.id, category.id, event.currentTarget.checked)}
                          />
                          {category.id} · {category.title}
                        </label>
                      {/each}
                    </div>
                  </fieldset>
                  {#if source.retrievedAt}
                    <p class="muted">メタデータ取得日時: {new Date(source.retrievedAt).toLocaleString('ja-JP')}</p>
                  {/if}
                </article>
              {/each}
            </div>
          {:else}
            <p class="muted">情報源 URL はまだありません。</p>
          {/if}
          <p class="fetch-limit">URL 取得は利用者がボタンを押した時だけブラウザーから直接行います。相手サイトが CORS を許可しない場合は取得できないため、リンクを開いて確認してください。認証情報は送信せず、応答は 256 KB で打ち切ります。</p>
        </section>

        {#each judgmentCategories as category (category.id)}
          <section class="form-section judgment-category">
            <details>
              <summary>
                <div class="category-heading">
                  <div>
                    <p class="category-id">{category.id}</p>
                    <h2>{category.title}</h2>
                    <p class="section-note">{category.description}</p>
                  </div>
                </div>
              </summary>

              <fieldset>
                <legend>自分の詳細選択（複数選択可）</legend>
                <div class="judgment-options">
                  {#each category.options as option (option.id)}
                    <label>
                      <input
                        type="checkbox"
                        checked={form.userSelections[category.id].includes(option.id)}
                        onchange={(event) => toggleSelection(category.id, option.id, event.currentTarget.checked, 'user')}
                      />
                      <span><code>{option.id}</code> {option.label}</span>
                    </label>
                  {/each}
                </div>
                {#if form.userSelections[category.id].length}
                  <div class="prompt-list">
                    <h3>関連する追加確認</h3>
                    <p>詳細度に応じて、個人基準をより細かく確認するための項目が表示されます。</p>
                    {#each category.prompts.filter((prompt) => prompt.minDetail <= form.detailLevel) as prompt (prompt.id)}
                      <label>
                        <input
                          type="checkbox"
                          checked={form.checkedPrompts[prompt.id] ?? false}
                          onchange={(event) => togglePrompt(prompt.id, event.currentTarget.checked)}
                        />
                        {prompt.label}
                      </label>
                    {/each}
                  </div>
                {/if}
              </fieldset>

              <details class="situation-details">
                <summary>
                  <div>
                    <h3>原資料から確認できた状況</h3>
                    <p class="section-note">個人の判断選択とは分けて、原資料や提示内容から確認したことを記録します。</p>
                  </div>
                </summary>
                <fieldset class="situation-fieldset">
                  <legend>状況判定（ユーザー選択からは独立）</legend>
                  <div class="situation-reference">
                    <div class="situation-reference-heading">
                      <div>
                        <h4>参考にする個人の判断基準</h4>
                        <p class="muted">基準は確認観点として参照します。選択肢や確認状態は自動転記せず、原資料を確認してから下の状況を個別に入力します。</p>
                      </div>
                      <button class="secondary" type="button" onclick={() => { activeTab = 'standards'; }}>
                        個人基準を作成・編集
                      </button>
                    </div>
                    <div class="source-add">
                      <label>{categoryTitle(category.id)}の個人基準
                        <select
                          value={situationStandardIds[category.id]}
                          onchange={(event) => {
                            situationStandardIds = {
                              ...situationStandardIds,
                              [category.id]: event.currentTarget.value
                            };
                          }}
                        >
                          <option value="">参考基準を選択</option>
                          {#each personalStandards.filter((standard) => standard.userSelections[category.id].length || standard.categoryId === category.id) as standard (standard.id)}
                            <option value={standard.id}>{standard.title}</option>
                          {/each}
                        </select>
                      </label>
                      <button
                        type="button"
                        class="secondary"
                        onclick={() => addSituationReference(category.id)}
                        disabled={!personalStandards.some((standard) => standard.userSelections[category.id].length || standard.categoryId === category.id)}
                      >参照基準に追加</button>
                    </div>
                    {#if !personalStandards.some((standard) => standard.userSelections[category.id].length || standard.categoryId === category.id)}
                      <p class="muted">この分類の個人基準は未登録です。先に作成・編集してください。</p>
                    {/if}
                    {#if form.situation[category.id].referenceStandards.length}
                      <ul class="situation-reference-list">
                        {#each form.situation[category.id].referenceStandards as standard (standard.id)}
                          <li>
                            <div>
                              <strong>{standard.title}</strong>
                              <p>{standard.criterion}</p>
                              <small>基準の選択項目: {selectedLabels(category.id, standard.userSelections[category.id]) || 'なし'}</small>
                            </div>
                            <button
                              class="icon-button"
                              type="button"
                              aria-label={`参照基準「${standard.title}」を外す`}
                              onclick={() => removeSituationReference(category.id, standard.id)}
                            >×</button>
                          </li>
                        {/each}
                      </ul>
                    {/if}
                  </div>
                  <div class="judgment-options">
                    {#each category.options as option (option.id)}
                      <label>
                        <input
                          type="checkbox"
                          checked={form.situation[category.id].selectedOptions.includes(option.id)}
                          onchange={(event) => toggleSelection(category.id, option.id, event.currentTarget.checked, 'situation')}
                        />
                        <span><code>{option.id}</code> {option.label}</span>
                      </label>
                    {/each}
                  </div>
                  <div class="field-grid">
                    <label>確認状態
                      <select
                        value={form.situation[category.id].status}
                        onchange={(event) => updateSituation(category.id, 'status', event.currentTarget.value)}
                      >
                        {#each situationStatuses as status}
                          <option value={status.value}>{status.label}</option>
                        {/each}
                      </select>
                    </label>
                    <label>状況判定の根拠となる情報源
                      <select
                        value={form.situation[category.id].evidenceSource}
                        onchange={(event) => updateSituation(category.id, 'evidenceSource', event.currentTarget.value)}
                      >
                        <option value="">情報源を選択</option>
                        {#each form.informationSources.filter((source) => source.categoryIds.includes(category.id)) as source}
                          <option value={source.url}>{source.title || source.publisher || source.url}</option>
                        {/each}
                      </select>
                    </label>
                    <label class="wide">確認した内容・未確認の範囲
                      <textarea
                        value={form.situation[category.id].notes}
                        oninput={(event) => updateSituation(category.id, 'notes', event.currentTarget.value)}
                      ></textarea>
                    </label>
                  </div>
                </fieldset>
              </details>
            </details>
          </section>
        {/each}

        <section class="form-section">
          <h2>判断内容の確認</h2>
          <p class="section-note">ユーザー自身の詳細選択と、情報源から確認した状況をカテゴリ別に表示します。総合スコアには集約しません。</p>
          <div class="judgment-summary">
            {#each judgmentCategories as category}
              <article>
                <h3>{category.id} · {category.title}</h3>
                <p><strong>自分の詳細選択:</strong> {selectedLabels(category.id, form.userSelections[category.id]) || '未選択'}</p>
                <p><strong>状況:</strong> {form.situation[category.id].status} · {selectedLabels(category.id, form.situation[category.id].selectedOptions) || '未選択'}</p>
                {#if form.situation[category.id].evidenceSource}<p><strong>根拠:</strong> {form.situation[category.id].evidenceSource}</p>{/if}
                {#if form.situation[category.id].notes}<p>{form.situation[category.id].notes}</p>{/if}
              </article>
            {/each}
          </div>
        </section>

        {#if form.history.length}
          <details class="form-section judgment-history">
            <summary>過去の判断履歴（{form.history.length} 件）</summary>
            <ol class="history-list">
              {#each [...form.history].reverse() as snapshot}
                <li>
                  <details>
                    <summary>{snapshotDate(snapshot)} · {snapshot.title || '名称未入力'} · 詳細度 {snapshot.detailLevel}</summary>
                    <p>情報対象 ID: {snapshot.informationId || '未入力'}</p>
                    <p>判断した内容: {snapshot.information || '未入力'}</p>
                    <p>ユーザー選択: {snapshotSummary(snapshot)}</p>
                    {#each categoryIds as categoryId}
                      <p>
                        {categoryTitle(categoryId)}の状況: {snapshot.situation[categoryId]?.status ?? 'unknown'}
                        · {selectedLabels(categoryId, snapshot.situation[categoryId]?.selectedOptions ?? []) || '項目未選択'}
                        · 根拠: {snapshot.situation[categoryId]?.evidenceSource || '未入力'}
                        · メモ: {snapshot.situation[categoryId]?.notes || '未入力'}
                      </p>
                    {/each}
                    <p>適用した個人基準: {snapshot.appliedStandards?.map((standard) => standard.title).join('、') || 'なし'}</p>
                    <p>情報源: {snapshot.informationSources?.map((source) => source.url).join('、') || snapshot.source || 'なし'}</p>
                    <p>判断理由: {snapshot.reason || '未入力'}</p>
                    <p>未確認項目: {snapshot.uncheckedItems || '未入力'}</p>
                    <p>追加確認済み: {checkedPromptLabels(snapshot).join('、') || 'なし'}</p>
                  </details>
                </li>
              {/each}
            </ol>
          </details>
        {/if}

        <div class="form-actions bottom">
          <button type="button" onclick={save} disabled={saving}>{saving ? '保存中…' : '情報判断を保存'}</button>
        </div>
      </div>
    </div>
  </div>
{/if}
