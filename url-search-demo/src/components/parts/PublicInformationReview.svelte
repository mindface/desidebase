<script lang="ts">
  import { judgmentCategories } from '../../information-judgment-config';
  import { publicReviewProcesses, publicReviewStatuses } from '../../public-information-review-config';
  import type {
    JudgmentCategoryId,
    PublicInformationReview,
    PublicReviewCheck,
    PublicPicoDescription,
    PublicPicoReview,
    PublicReviewReference,
    PublicReviewStatus
  } from '../../types';

  interface Props {
    informationId: string;
    informationTitle: string;
    review: PublicInformationReview;
    onChange: (review: PublicInformationReview) => void;
  }

  let { informationId, informationTitle, review, onChange }: Props = $props();
  const categoryIds: JudgmentCategoryId[] = ['P', 'J', 'E', 'T', 'R'];
  let urlDrafts = $state<Record<JudgmentCategoryId, string>>({ P: '', J: '', E: '', T: '', R: '' });
  let titleDrafts = $state<Record<JudgmentCategoryId, string>>({ P: '', J: '', E: '', T: '', R: '' });
  let referenceError = $state('');

  function updateCategory(
    categoryId: JudgmentCategoryId,
    updater: (categoryReview: PublicInformationReview[JudgmentCategoryId]) => PublicInformationReview[JudgmentCategoryId]
  ): void {
    onChange({
      ...review,
      [categoryId]: updater(review[categoryId])
    });
  }

  function toggleProcess(categoryId: JudgmentCategoryId, processId: string, selected: boolean): void {
    updateCategory(categoryId, (categoryReview) => ({
      ...categoryReview,
      selectedProcesses: selected
        ? [...new Set([...categoryReview.selectedProcesses, processId])]
        : categoryReview.selectedProcesses.filter((id) => id !== processId)
    }));
  }

  function updateCheck(
    categoryId: JudgmentCategoryId,
    checkId: string,
    key: keyof PublicReviewCheck,
    value: PublicReviewStatus | string
  ): void {
    updateCategory(categoryId, (categoryReview) => ({
      ...categoryReview,
      checks: {
        ...categoryReview.checks,
        [checkId]: {
          status: categoryReview.checks[checkId]?.status ?? 'unchecked',
          note: categoryReview.checks[checkId]?.note ?? '',
          checkedAt: categoryReview.checks[checkId]?.checkedAt ?? '',
          [key]: value,
          ...(key === 'status' && value !== 'unchecked' ? { checkedAt: new Date().toISOString() } : {})
        }
      }
    }));
  }

  function safeReferenceUrl(rawUrl: string): string {
    let url: URL;
    try {
      url = new URL(rawUrl.trim());
    } catch {
      throw new Error('URL の形式を確認してください。');
    }
    const hostname = url.hostname.toLowerCase();
    if (
      url.protocol !== 'https:'
      || url.username
      || url.password
      || hostname === 'localhost'
      || hostname.endsWith('.localhost')
      || hostname.endsWith('.local')
      || hostname.startsWith('[')
      || /^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname)
    ) {
      throw new Error('公開サイトの HTTPS URL を入力してください。');
    }
    return url.href;
  }

  function addReference(categoryId: JudgmentCategoryId): void {
    referenceError = '';
    try {
      const url = safeReferenceUrl(urlDrafts[categoryId]);
      if (review[categoryId].references.some((reference) => reference.url === url)) {
        throw new Error('このURLはすでに追加されています。');
      }
      const reference: PublicReviewReference = {
        id: crypto.randomUUID(),
        url,
        title: titleDrafts[categoryId].trim() || url,
        note: ''
      };
      updateCategory(categoryId, (categoryReview) => ({
        ...categoryReview,
        references: [...categoryReview.references, reference]
      }));
      urlDrafts[categoryId] = '';
      titleDrafts[categoryId] = '';
    } catch (error) {
      referenceError = error instanceof Error ? error.message : 'URLを追加できませんでした。';
    }
  }

  function updateReferenceNote(categoryId: JudgmentCategoryId, referenceId: string, note: string): void {
    updateCategory(categoryId, (categoryReview) => ({
      ...categoryReview,
      references: categoryReview.references.map((reference) =>
        reference.id === referenceId ? { ...reference, note } : reference
      )
    }));
  }

  function removeReference(categoryId: JudgmentCategoryId, referenceId: string): void {
    updateCategory(categoryId, (categoryReview) => ({
      ...categoryReview,
      references: categoryReview.references.filter((reference) => reference.id !== referenceId)
    }));
  }

  function updatePicoDescription(
    categoryId: JudgmentCategoryId,
    group: 'study' | 'personal',
    key: keyof PublicPicoDescription,
    value: string
  ): void {
    updateCategory(categoryId, (categoryReview) => {
      const pico: PublicPicoReview = categoryReview.pico ?? {
        study: { patient: '', intervention: '', comparison: '', outcome: '' },
        personal: { patient: '', intervention: '', comparison: '', outcome: '' },
        applicability: 'unknown',
        note: ''
      };
      return {
        ...categoryReview,
        pico: {
          ...pico,
          [group]: { ...pico[group], [key]: value }
        }
      };
    });
  }

  function updatePico(
    categoryId: JudgmentCategoryId,
    key: 'applicability' | 'note',
    value: PublicPicoReview['applicability'] | string
  ): void {
    updateCategory(categoryId, (categoryReview) => ({
      ...categoryReview,
      pico: {
        study: { patient: '', intervention: '', comparison: '', outcome: '' },
        personal: { patient: '', intervention: '', comparison: '', outcome: '' },
        applicability: 'unknown',
        note: '',
        ...categoryReview.pico,
        [key]: value
      }
    }));
  }

  function selectedProcesses(categoryId: JudgmentCategoryId) {
    return publicReviewProcesses.filter((process) =>
      review[categoryId].selectedProcesses.includes(process.id) && process.categories[categoryId]
    );
  }

  function checkValue(categoryId: JudgmentCategoryId, checkId: string): PublicReviewCheck {
    return review[categoryId].checks[checkId] ?? { status: 'unchecked', note: '', checkedAt: '' };
  }
</script>

<section class="form-section public-review">
  <div class="public-review-heading">
    <div>
      <h2>公的資料を使った情報の見極め</h2>
      <p class="section-note">
        公的資料に基づく確認プロセスをカテゴリごとに選び、チェック結果・根拠URL・メモを記録します。
        正誤や信頼度は自動判定せず、原資料で確認した内容を保存します。
      </p>
    </div>
  </div>

  <div class="public-review-target">
    <strong>対象:</strong> {informationTitle || '名称未入力'}
    <small>{informationId || 'ID未入力'} · 記録はこの情報判断に関連付けて保存されます。</small>
  </div>

  {#if referenceError}<p class="load-message" aria-live="polite">{referenceError}</p>{/if}

  {#each judgmentCategories as category (category.id)}
    <details class="public-review-category">
      <summary>
        <span class="category-id">{category.id}</span>
        <strong>{category.title}</strong>
        <span class="public-review-count">
          {review[category.id].selectedProcesses.length} プロセス · {review[category.id].references.length} URL
        </span>
      </summary>
      <p class="section-note">{category.description}</p>

      <fieldset class="public-process-picker">
        <legend>{category.id}で使う確認プロセス</legend>
        {#each publicReviewProcesses.filter((process) => process.categories[category.id]) as process (process.id)}
          <label>
            <input
              type="checkbox"
              checked={review[category.id].selectedProcesses.includes(process.id)}
              onchange={(event) => toggleProcess(category.id, process.id, event.currentTarget.checked)}
            />
            <span>
              <strong>{process.title}</strong>
              <small>{process.categories[category.id]?.description}</small>
            </span>
          </label>
        {/each}
      </fieldset>

      {#each selectedProcesses(category.id) as process (process.id)}
        {@const processCategory = process.categories[category.id]}
        <section class="public-process">
          <h3>{process.title}</h3>
          <p>{processCategory?.description}</p>
          <div class="public-process-sources">
            {#each process.references as reference}
              <a href={reference.url} target="_blank" rel="noopener noreferrer">{reference.title}</a>
            {/each}
          </div>
          {#if category.id === 'T' && process.id === 'ejim-advanced'}
            {@const pico = review.T.pico ?? {
              study: { patient: '', intervention: '', comparison: '', outcome: '' },
              personal: { patient: '', intervention: '', comparison: '', outcome: '' },
              applicability: 'unknown' as const,
              note: ''
            }}
            <section class="public-pico">
              <h4>研究と自分のPICO</h4>
              <p>P：対象、I：介入・方法、C：比較、O：結果を研究と自分それぞれについて記録します。</p>
              {#each [{ key: 'study', title: '研究・資料のPICO' }, { key: 'personal', title: '自分のPICO' }] as group}
                <fieldset>
                  <legend>{group.title}</legend>
                  <div class="public-pico-grid">
                    {#each [
                      { key: 'patient', label: 'P · 対象' },
                      { key: 'intervention', label: 'I · 介入・方法' },
                      { key: 'comparison', label: 'C · 比較' },
                      { key: 'outcome', label: 'O · 結果' }
                    ] as field}
                      <label>{field.label}
                        <textarea
                          value={pico[group.key as 'study' | 'personal'][field.key as keyof PublicPicoDescription]}
                          oninput={(event) => updatePicoDescription(category.id, group.key as 'study' | 'personal', field.key as keyof PublicPicoDescription, event.currentTarget.value)}
                        ></textarea>
                      </label>
                    {/each}
                  </div>
                </fieldset>
              {/each}
              <label>自分への適用可能性
                <select
                  value={pico.applicability}
                  onchange={(event) => updatePico(category.id, 'applicability', event.currentTarget.value as PublicPicoReview['applicability'])}
                >
                  <option value="unknown">未判断</option>
                  <option value="matched">おおむね一致</option>
                  <option value="partially_matched">一部異なる・追加確認が必要</option>
                  <option value="not_matched">一致しない</option>
                </select>
              </label>
              <label>適用条件・不一致・留意点
                <textarea
                  value={pico.note}
                  oninput={(event) => updatePico(category.id, 'note', event.currentTarget.value)}
                ></textarea>
              </label>
            </section>
          {/if}
          <div class="public-process-checks">
            {#each processCategory?.items ?? [] as item (item.id)}
              {@const checkId = `${process.id}:${item.id}`}
              {@const check = checkValue(category.id, checkId)}
              <article class="public-process-check">
                <strong>{item.label}</strong>
                <div class="public-check-fields">
                  <label>確認状態
                    <select
                      value={check.status}
                      onchange={(event) => updateCheck(category.id, checkId, 'status', event.currentTarget.value as PublicReviewStatus)}
                    >
                      <option value="unchecked">未確認</option>
                      {#each publicReviewStatuses as status}
                        <option value={status.value}>{status.label}</option>
                      {/each}
                    </select>
                  </label>
                  <label>確認メモ
                    <textarea
                      value={check.note}
                      oninput={(event) => updateCheck(category.id, checkId, 'note', event.currentTarget.value)}
                      placeholder="原資料で確認した内容、条件、未確認点など"
                    ></textarea>
                  </label>
                </div>
              </article>
            {/each}
          </div>
        </section>
      {/each}

      <section class="public-reference-manager">
        <h3>{category.id}の参照サイトURL</h3>
        <form class="source-add" onsubmit={(event) => { event.preventDefault(); addReference(category.id); }}>
          <label>サイトURL（HTTPS）
            <input bind:value={urlDrafts[category.id]} type="url" placeholder="https://example.go.jp/..." autocomplete="url" />
          </label>
          <label>サイト名・資料名（任意）
            <input bind:value={titleDrafts[category.id]} placeholder="資料名・ページ名" />
          </label>
          <button type="submit">URLを追加</button>
        </form>
        {#if review[category.id].references.length}
          <ul class="public-reference-list">
            {#each review[category.id].references as reference (reference.id)}
              <li>
                <div>
                  <a href={reference.url} target="_blank" rel="noopener noreferrer">{reference.title}</a>
                  <small>{reference.url}</small>
                  <label>参照メモ
                    <textarea
                      value={reference.note}
                      oninput={(event) => updateReferenceNote(category.id, reference.id, event.currentTarget.value)}
                      placeholder="この資料のどの部分を確認に使うか"
                    ></textarea>
                  </label>
                </div>
                <button class="icon-button" type="button" aria-label={`${reference.title}を削除`} onclick={() => removeReference(category.id, reference.id)}>×</button>
              </li>
            {/each}
          </ul>
        {:else}
          <p class="muted">カテゴリ固有の参照URLはまだありません。選択したプロセスの公的資料リンクは上に表示されます。</p>
        {/if}
      </section>
    </details>
  {/each}
</section>
