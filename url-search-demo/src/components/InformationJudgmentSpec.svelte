<script lang="ts">
  import { onMount } from 'svelte';
  import Header from './Header.svelte';
  import { informationJudgmentDb } from '../func/evaluation-db';
  import { detailLevels, judgmentCategories, situationStatuses } from '../information-judgment-config';
  import type {
    InformationJudgmentRecord,
    InformationJudgmentSnapshot,
    JudgmentCategoryId,
    JudgmentSituation,
    SituationStatus
  } from '../types';

  const categoryIds: JudgmentCategoryId[] = ['P', 'J', 'E', 'T', 'R'];

  let records: InformationJudgmentRecord[] = [];
  let form = blankRecord();
  let message = '';
  let saving = false;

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
      detailLevel: 1,
      userSelections: { P: [], J: [], E: [], T: [], R: [] },
      situation: {
        P: blankSituation(),
        J: blankSituation(),
        E: blankSituation(),
        T: blankSituation(),
        R: blankSituation()
      },
      checkedPrompts: {},
      uncheckedItems: '',
      reason: '',
      history: []
    };
  }

  function blankSituation(): JudgmentSituation {
    return { selectedOptions: [], status: 'unknown', evidenceSource: '', notes: '' };
  }

  async function refresh(): Promise<void> {
    try {
      records = (await informationJudgmentDb.list())
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    } catch (error) {
      message = `保存済み記録を読み込めませんでした: ${error instanceof Error ? error.message : 'IndexedDB を利用できません。'}`;
    }
  }

  function updateForm(): void {
    form = { ...form };
  }

  function toggleSelection(
    categoryId: JudgmentCategoryId,
    optionId: string,
    selected: boolean,
    target: 'user' | 'situation'
  ): void {
    const values = target === 'user'
      ? form.userSelections[categoryId]
      : form.situation[categoryId].selectedOptions;
    const next = selected
      ? [...new Set([...values, optionId])]
      : values.filter((value) => value !== optionId);

    if (target === 'user') {
      form.userSelections = { ...form.userSelections, [categoryId]: next };
    } else {
      form.situation = {
        ...form.situation,
        [categoryId]: { ...form.situation[categoryId], selectedOptions: next }
      };
    }
    updateForm();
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
    updateForm();
  }

  function togglePrompt(promptId: string, checked: boolean): void {
    form.checkedPrompts = { ...form.checkedPrompts, [promptId]: checked };
    updateForm();
  }

  function setText(key: 'informationId' | 'title' | 'information' | 'source' | 'uncheckedItems' | 'reason', value: string): void {
    form = { ...form, [key]: value };
  }

  async function save(): Promise<void> {
    saving = true;
    try {
      form = { ...form, updatedAt: new Date().toISOString() };
      form = await informationJudgmentDb.save(form);
      await refresh();
      message = '認知情報の判断記録をこのブラウザの IndexedDB に保存しました。変更前の内容は履歴に保持しています。';
    } catch (error) {
      message = `保存できませんでした: ${error instanceof Error ? error.message : 'ブラウザのストレージ設定を確認してください。'}`;
    } finally {
      saving = false;
    }
  }

  function edit(record: InformationJudgmentRecord): void {
    form = structuredClone(record);
    message = '保存済みの判断記録を読み込みました。';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function createNew(): void {
    form = blankRecord();
    message = '新しい認知情報の判断記録を作成しています。';
  }

  async function remove(id: string): Promise<void> {
    if (!confirm('この判断記録と履歴を端末内ストレージから削除しますか？')) return;
    try {
      await informationJudgmentDb.remove(id);
      if (form.id === id) form = blankRecord();
      await refresh();
      message = '判断記録を削除しました。';
    } catch (error) {
      message = `削除できませんでした: ${error instanceof Error ? error.message : 'ブラウザのストレージ設定を確認してください。'}`;
    }
  }

  function selectedLabels(categoryId: JudgmentCategoryId, optionIds: string[]): string {
    const category = judgmentCategories.find((item) => item.id === categoryId);
    return optionIds.map((id) => category?.options.find((option) => option.id === id)?.label ?? id).join('、');
  }

  function snapshotSummary(snapshot: InformationJudgmentSnapshot): string {
    const selected = categoryIds
      .filter((id) => snapshot.userSelections[id].length)
      .map((id) => `${id}: ${selectedLabels(id, snapshot.userSelections[id])}`)
      .join(' / ');
    return selected || 'ユーザー選択なし';
  }

  function checkedPromptLabels(snapshot: InformationJudgmentSnapshot): string[] {
    return judgmentCategories.flatMap((category) =>
      category.prompts
        .filter((prompt) => snapshot.checkedPrompts[prompt.id])
        .map((prompt) => prompt.label)
    );
  }

  function categoryTitle(categoryId: JudgmentCategoryId): string {
    return judgmentCategories.find((item) => item.id === categoryId)?.title ?? categoryId;
  }

  onMount(() => {
    void refresh();
  });
</script>

<svelte:head>
  <title>認知情報の状況把握</title>
</svelte:head>

<Header
  title="認知情報の状況把握"
  lead="自分の判断起因と、情報から確認できた状況を分けて記録します。"
  notice="この機能は情報の正誤や信頼度を自動判定しません。記録はこのブラウザの IndexedDB に保存し、サーバー送信や URL へのアクセスは行いません。"
/>

<details class="saved set-absolute set-top set-right">
  <summary>保存済み記録</summary>
  <div class="saved-heading">
    <button class="secondary" type="button" onclick={createNew}>新規</button>
  </div>
  <p>{records.length} 件（このブラウザ内）</p>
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

<div class="judgment-layout">
  <section class="target-section p-2 set-sticky set-top bg-white max-h-full overflow-auto">
    <div class="inner bg-white">
      <h2>情報対象</h2>
      <p class="section-note">判断する情報と情報源を記録します。入力を省略しても保存できます。</p>
      <div class="field">
        <p class="p-y-2">
          <label>情報対象 ID<input value={form.informationId} oninput={(event) => setText('informationId', event.currentTarget.value)} placeholder="例: INFO-001" /></label>
        </p>
        <p class="p-y-2">
          <label>情報の名称<input value={form.title} oninput={(event) => setText('title', event.currentTarget.value)} placeholder="判断対象を識別できる名称" /></label>
        </p>
        <p class="p-y-2">
          <label class="wide">情報の原文・概要<textarea value={form.information} oninput={(event) => setText('information', event.currentTarget.value)}></textarea></label>
        </p>
        <p class="p-y-2">
          <label class="wide">情報源<textarea value={form.source} oninput={(event) => setText('source', event.currentTarget.value)} placeholder="URL、資料名、発信元など。ここではアクセス確認しません。"></textarea></label>
        </p>
        <p class="p-y-2">
          <label class="wide">判断理由<textarea value={form.reason} oninput={(event) => setText('reason', event.currentTarget.value)}></textarea></label>
        </p>
        <p class="p-y-2">
          <label class="wide">未確認項目・後から再確認する内容<textarea value={form.uncheckedItems} oninput={(event) => setText('uncheckedItems', event.currentTarget.value)} placeholder="未確認のまま残す内容と、確認できない理由など"></textarea></label>
        </p>
        <label class="wide">判断条件の詳細度
          <select value={form.detailLevel} onchange={(event) => { form.detailLevel = Number(event.currentTarget.value); updateForm(); }}>
            {#each detailLevels as level}
              <option value={level.value}>{level.value} · {level.label}</option>
            {/each}
          </select>
        </label>
      </div>
    </div>
    <p class="muted">詳細度は判断条件の明確さを示し、信頼度や正確性のスコアではありません。</p>
  </section>

  <div class="form-area">
    <div class="form-actions">
      <p class="muted">記録 ID: {form.id.slice(0, 8)}…</p>
      <button type="button" onclick={save} disabled={saving}>{saving ? '保存中…' : 'IndexedDB に保存'}</button>
    </div>
    {#if message}<p class="load-message" aria-live="polite">{message}</p>{/if}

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
            <legend>ユーザー選択（複数選択可）</legend>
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
                <p>選択後に必要な項目を確認できます。詳細度に応じて確認項目が増えます。</p>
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

          <details>
            <summary>
              <div class="category-heading">
                <div>
                  <h3>状況判定</h3>
                  <p class="section-note">原資料や提示内容から確認できた情報を記録します。ユーザー選択の内容を自動転記しません。</p>
                </div>
              </div>
            </summary>
            <fieldset class="situation-fieldset">
              <legend>状況判定（ユーザー選択とは別に記録）</legend>
              <p class="muted">原資料や提示内容から確認できた情報を記録します。ユーザー選択の内容を自動転記しません。</p>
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
                  <input
                    value={form.situation[category.id].evidenceSource}
                    oninput={(event) => updateSituation(category.id, 'evidenceSource', event.currentTarget.value)}
                    placeholder="資料名、URL、記録など"
                  />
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
      <h2>判定結果の整理</h2>
      <p class="section-note">総合スコアには集約せず、5カテゴリそれぞれのユーザー選択と状況判定を並べて確認します。</p>
      <div class="judgment-summary">
        {#each judgmentCategories as category (category.id)}
          <article>
            <h3>{category.id} · {category.title}</h3>
            <p><strong>ユーザー選択:</strong> {selectedLabels(category.id, form.userSelections[category.id]) || '未選択'}</p>
            <p><strong>状況判定:</strong> {form.situation[category.id].status} · {selectedLabels(category.id, form.situation[category.id].selectedOptions) || '項目未選択'}</p>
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
                <summary>{new Date(snapshot.recordedAt).toLocaleString('ja-JP')} · {snapshot.title || '名称未入力'} · 詳細度 {snapshot.detailLevel}</summary>
                <p>情報対象 ID: {snapshot.informationId || '未入力'}</p>
                <p>情報の原文・概要: {snapshot.information || '未入力'}</p>
                <p>情報源: {snapshot.source || '未入力'}</p>
                <p>判断理由: {snapshot.reason || '未入力'}</p>
                <p>未確認項目: {snapshot.uncheckedItems || '未入力'}</p>
                <p>追加確認済み: {checkedPromptLabels(snapshot).join('、') || 'なし'}</p>
                <p>ユーザー選択: {snapshotSummary(snapshot)}</p>
                {#each categoryIds as categoryId}
                  <p>
                    {categoryTitle(categoryId)}の状況判定: {snapshot.situation[categoryId].status}
                    · {selectedLabels(categoryId, snapshot.situation[categoryId].selectedOptions) || '項目未選択'}
                    · 根拠: {snapshot.situation[categoryId].evidenceSource || '未入力'}
                    · メモ: {snapshot.situation[categoryId].notes || '未入力'}
                  </p>
                {/each}
              </details>
            </li>
          {/each}
        </ol>
      </details>
    {/if}

    <div class="form-actions bottom">
      <button type="button" onclick={save} disabled={saving}>{saving ? '保存中…' : '判断記録を保存'}</button>
    </div>
  </div>
</div>
