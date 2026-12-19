<script lang="ts">
  import { onMount } from 'svelte';
  import { informationJudgmentDb } from '../../func/evaluation-db';
  import { judgmentCategories } from '../../information-judgment-config';
  import type { JudgmentCategoryId, PersonalJudgmentStandard } from '../../types';

  interface Props {
    onApply: (standard: PersonalJudgmentStandard) => void;
    onStandardsChange: (standards: PersonalJudgmentStandard[]) => void;
  }

  const categoryIds: JudgmentCategoryId[] = ['P', 'J', 'E', 'T', 'R'];

  function emptySelections(): Record<JudgmentCategoryId, string[]> {
    return { P: [], J: [], E: [], T: [], R: [] };
  }

  function copySelections(
    selections: Record<JudgmentCategoryId, string[]>
  ): Record<JudgmentCategoryId, string[]> {
    return {
      P: [...selections.P],
      J: [...selections.J],
      E: [...selections.E],
      T: [...selections.T],
      R: [...selections.R]
    };
  }

  let { onApply, onStandardsChange }: Props = $props();

  let standards = $state<PersonalJudgmentStandard[]>([]);
  let title = $state('');
  let criterion = $state('');
  let userSelections = $state<Record<JudgmentCategoryId, string[]>>(emptySelections());
  let editingStandardId = $state<string | null>(null);
  let message = $state('');
  let saving = $state(false);

  function resetEditor(): void {
    editingStandardId = null;
    title = '';
    criterion = '';
    userSelections = emptySelections();
  }

  function startNew(): void {
    resetEditor();
  }

  function editStandard(standard: PersonalJudgmentStandard): void {
    editingStandardId = standard.id;
    title = standard.title;
    criterion = standard.criterion;
    userSelections = Object.fromEntries(
      categoryIds.map((id) => [id, [...standard.userSelections[id]]])
    ) as Record<JudgmentCategoryId, string[]>;
  }

  function toggleOption(categoryId: JudgmentCategoryId, optionId: string, selected: boolean): void {
    userSelections = {
      ...userSelections,
      [categoryId]: selected
        ? [...new Set([...userSelections[categoryId], optionId])]
        : userSelections[categoryId].filter((value) => value !== optionId)
    };
  }

  async function loadStandards(): Promise<void> {
    try {
      standards = (await informationJudgmentDb.getPersonalStandards())?.standards ?? [];
      onStandardsChange(standards);
    } catch (error) {
      message = `個人の判断基準を読み込めませんでした: ${error instanceof Error ? error.message : 'IndexedDB を利用できません。'}`;
    }
  }

  async function saveStandard(): Promise<void> {
    if (!title.trim()) {
      message = '判断基準の名称を入力してください。';
      return;
    }
    if (!criterion.trim()) {
      message = 'ご自身の判断基準を入力してください。';
      return;
    }

    saving = true;
    try {
      const current = standards.find((item) => item.id === editingStandardId);
      const standard: PersonalJudgmentStandard = {
        id: current?.id ?? crypto.randomUUID(),
        title: title.trim(),
        criterion: criterion.trim(),
        userSelections: Object.fromEntries(
          categoryIds.map((id) => [id, [...userSelections[id]]])
        ) as Record<JudgmentCategoryId, string[]>,
        updatedAt: new Date().toISOString()
      };
      const next = current
        ? standards.map((item) => item.id === current.id ? standard : item)
        : [...standards, standard];
      standards = (await informationJudgmentDb.savePersonalStandards(next)).standards;
      onStandardsChange(standards);
      message = '個人の判断基準をこのブラウザに保存しました。';
      resetEditor();
    } catch (error) {
      message = `保存できませんでした: ${error instanceof Error ? error.message : 'ブラウザのストレージ設定を確認してください。'}`;
    } finally {
      saving = false;
    }
  }

  async function removeStandard(id: string): Promise<void> {
    if (!confirm('この個人の判断基準を削除しますか？適用済みの情報判断記録には影響しません。')) return;
    try {
      standards = (await informationJudgmentDb.savePersonalStandards(
        standards.filter((item) => item.id !== id)
      )).standards;
      onStandardsChange(standards);
      message = '個人の判断基準を削除しました。適用済み記録はその時点の内容を保持します。';
    } catch (error) {
      message = `削除できませんでした: ${error instanceof Error ? error.message : 'ブラウザのストレージ設定を確認してください。'}`;
    }
  }

  function selectionSummary(standard: PersonalJudgmentStandard): string {
    return judgmentCategories
      .filter((category) => standard.userSelections[category.id].length)
      .map((category) => {
        const labels = standard.userSelections[category.id]
          .map((id) => category.options.find((option) => option.id === id)?.label ?? id)
          .join('、');
        return `${category.id}: ${labels}`;
      })
      .join(' / ') || '対応する詳細選択肢なし';
  }

  onMount(() => {
    void loadStandards();
  });
</script>

<section class="form-section personal-standard-editor">
  <h2>判断基準を作成・編集</h2>
  <p class="section-note">自由記述の基準と、カテゴリごとの詳細選択肢を登録します。適用すると選択があるカテゴリだけを情報記録へ反映します。個人基準の更新は過去の記録に遡及しません。</p>
  <div class="field">
    <div class="field p-2">
      <p class="field-label">判断基準の名称</p>
      <label>
        <input bind:value={title} placeholder="例: 発信元を確認してから判断する" />
      </label>
    </div>
    <div class="field p-2">
      <p class="field-label">自分が決めた判断基準</p>
      <label>
        <textarea bind:value={criterion} placeholder="どのような条件・理由で判断するかを自分の言葉で記入"></textarea>
      </label>
    </div>
  </div>
  <div class="standard-options mb-2">
    <legend>この基準に対応するカテゴリ別の詳細選択肢</legend>
    {#each judgmentCategories as category (category.id)}
      <div class="standard-category-options mb-2 p-2 rounded border">
        <legend>{category.id} · {category.title}</legend>
        <div class="judgment-options">
          {#each category.options as option (option.id)}
            <label>
              <input
                type="checkbox"
                checked={userSelections[category.id].includes(option.id)}
                onchange={(event) => toggleOption(category.id, option.id, event.currentTarget.checked)}
              />
              <span><code>{option.id}</code> {option.label}</span>
            </label>
          {/each}
        </div>
      </div>
    {/each}
  </div>
  <div class="form-actions">
    <button type="button" onclick={saveStandard} disabled={saving}>{saving ? '保存中…' : '基準を保存'}</button>
    <button class="secondary" type="button" onclick={startNew}>入力をクリア</button>
  </div>
  {#if message}<p class="load-message" aria-live="polite">{message}</p>{/if}
</section>

<section class="form-section">
  <div class="saved-heading">
    <div>
      <h2>登録済みの個人基準</h2>
      <p class="section-note">{standards.length} 件（このブラウザ内）。「情報判断へ適用」すると対象記録の詳細選択に反映されます。</p>
    </div>
  </div>
  {#if standards.length}
    <ul class="personal-standards">
      {#each standards as standard (standard.id)}
        <li>
          <div>
            <h3>{standard.title}</h3>
            <p>{standard.criterion}</p>
            <small>{selectionSummary(standard)}</small>
          </div>
          <div class="file-actions">
            <button
              type="button"
              onclick={() => onApply({
                ...standard,
                userSelections: copySelections(standard.userSelections)
              })}
            >情報判断へ適用</button>
            <button class="secondary" type="button" onclick={() => editStandard(standard)}>編集</button>
            <button class="icon-button" type="button" aria-label={`${standard.title}を削除`} onclick={() => removeStandard(standard.id)}>×</button>
          </div>
        </li>
      {/each}
    </ul>
  {:else}
    <p class="muted">まだ個人基準がありません。上のフォームから登録できます。</p>
  {/if}
</section>
