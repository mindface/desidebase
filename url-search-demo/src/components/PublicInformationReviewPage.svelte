<script lang="ts">
  import { onMount } from 'svelte';
  import Header from './Header.svelte';
  import PublicInformationReview from './parts/PublicInformationReview.svelte';
  import { informationJudgmentDb } from '../func/evaluation-db';
  import { normalizePublicInformationReview } from '../func/public-information-review';
  import type { InformationJudgmentRecord } from '../types';

  let records = $state.raw<InformationJudgmentRecord[]>([]);
  let selectedRecord = $state.raw<InformationJudgmentRecord | null>(null);
  let dirty = $state(false);
  let loading = $state(true);
  let saving = $state(false);
  let message = $state('');

  async function loadRecords(): Promise<void> {
    loading = true;
    try {
      records = (await informationJudgmentDb.list())
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      if (selectedRecord) {
        const refreshedRecord = records.find((record) => record.id === selectedRecord?.id);
        selectedRecord = refreshedRecord
          ? {
              ...structuredClone(refreshedRecord),
              publicInformationReview: normalizePublicInformationReview(refreshedRecord.publicInformationReview)
            }
          : null;
      } else if (records.length) {
        selectRecord(records[0].id);
      }
    } catch (error) {
      message = `情報判断を読み込めませんでした: ${error instanceof Error ? error.message : 'IndexedDB を利用できません。'}`;
    } finally {
      loading = false;
    }
  }

  function selectRecord(id: string): void {
    if (dirty && !confirm('未保存の公的資料確認内容を破棄して、別の情報判断を開きますか？')) return;
    const record = records.find((item) => item.id === id);
    if (!record) return;
    selectedRecord = {
      ...structuredClone(record),
      publicInformationReview: normalizePublicInformationReview(record.publicInformationReview)
    };
    dirty = false;
    message = '';
  }

  function updateReview(review: NonNullable<InformationJudgmentRecord['publicInformationReview']>): void {
    if (!selectedRecord) return;
    selectedRecord = { ...selectedRecord, publicInformationReview: review };
    dirty = true;
  }

  async function save(): Promise<void> {
    if (!selectedRecord) {
      message = '先に保存済み情報判断を選択してください。';
      return;
    }
    saving = true;
    try {
      const saved = await informationJudgmentDb.save({
        ...selectedRecord,
        updatedAt: new Date().toISOString()
      });
      selectedRecord = {
        ...saved,
        publicInformationReview: normalizePublicInformationReview(saved.publicInformationReview)
      };
      dirty = false;
      await loadRecords();
      message = '公的資料の確認内容を情報判断に保存しました。変更前の内容は履歴に保持しています。';
    } catch (error) {
      message = `保存できませんでした: ${error instanceof Error ? error.message : 'ブラウザのストレージ設定を確認してください。'}`;
    } finally {
      saving = false;
    }
  }

  onMount(() => {
    void loadRecords();
  });
</script>

<Header
  title="公的資料の確認プロセス"
  lead="カテゴリごとに確認方法と参照サイトを選び、情報判断の記録へ保存します。"
  notice="公的資料は確認の手掛かりです。情報の正誤や信頼度は自動判定しません。"
/>

<section class="form-section public-review-record-picker">
  <div class="saved-heading">
    <div>
      <h2>対象の情報判断</h2>
      <p class="section-note">確認プロセスと参照URLは選択した情報判断の記録に含めて保存します。</p>
    </div>
    {#if dirty}
      <span class="public-review-unsaved">未保存の変更があります</span>
    {/if}
  </div>
  {#if loading}
    <p class="muted">保存済み情報判断を読み込み中です。</p>
  {:else if records.length}
    <label>保存済み情報判断を選択
      <select
        value={selectedRecord?.id ?? ''}
        onchange={(event) => selectRecord(event.currentTarget.value)}
      >
        {#each records as item (item.id)}
          <option value={item.id}>{item.title || '名称未入力'} · {item.informationId || 'ID未入力'}</option>
        {/each}
      </select>
    </label>
  {:else}
    <p class="muted">保存済み情報判断がありません。先に「認知情報の状況把握」から情報判断を作成・保存してください。</p>
  {/if}
  {#if message}<p class="load-message" aria-live="polite">{message}</p>{/if}
</section>

{#if selectedRecord}
  <PublicInformationReview
    informationId={selectedRecord.informationId}
    informationTitle={selectedRecord.title}
    review={selectedRecord.publicInformationReview}
    onChange={updateReview}
  />
  <div class="form-actions bottom public-review-save">
    <button type="button" onclick={save} disabled={saving || !dirty}>
      {saving ? '保存中…' : '公的資料の確認内容を保存'}
    </button>
  </div>
{/if}
