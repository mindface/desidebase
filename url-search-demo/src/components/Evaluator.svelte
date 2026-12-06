<script lang="ts">
  import { onMount } from 'svelte';
  import {
    addSubject,
    blankRecord,
    evidenceHasAnswers,
    groupHasAnswers,
    intakeStatus,
    maybeRecordIntakeHistory,
    newChange,
    newCognitiveRecord,
    newComparison,
    newImpact,
    newSnapshot,
    normalizeRecord,
    pendingImpacts,
    providerHasAnswers,
    visibleSections
  } from '../func/evaluation';
  import { downloadJson, evaluationDb, evaluationExport } from '../func/evaluation-db';
  import {
    basicFields,
    changeTypes,
    comparabilityLevels,
    detailLevels,
    evidenceFields,
    evidenceLevels,
    finalChecks,
    impactKinds,
    impactStatuses,
    ledgerGroups,
    providerFields,
    verificationFields
  } from '../ledger-config';
  import IntakeScale from '../IntakeScale.svelte';
  import { defaultIntakeSchema, optionLabel, parseIntakeSchema } from '../intake-schema';
  import type { EvaluationExport, EvaluationRecord, IntakeSchema, LedgerSectionId, StoredSchema } from '../types';

  let schema: IntakeSchema = defaultIntakeSchema;
  let schemaMeta: StoredSchema | null = null;
  let records: EvaluationRecord[] = [];
  let message = '';
  let saving = false;
  let form = blankRecord(schema);
  let subjectType = schema.subjectTypes[0]?.id ?? 'general';
  let subjectLabel = '';
  let subjectNotes = '';

  $: status = intakeStatus(schema, form.intake.answers);
  $: visible = visibleSections(form, schema);
  $: pending = pendingImpacts(form);
  $: subjectTypeOptions = schema.subjectTypes;
  $: activeSubjects = form.subjects.filter((item) => !item.archived);

  function refreshForm(): void {
    form = form;
  }

  function setField(key: string, value: string): void {
    form.fields[key] = value;
    refreshForm();
  }

  function setCheck(key: string, value: boolean): void {
    form.checks[key] = value;
    refreshForm();
  }

  function setIntake(id: string, value: string): void {
    form.intake.answers[id] = value;
    refreshForm();
  }

  async function refresh(): Promise<void> {
    try {
      const stored = await evaluationDb.getIntakeSchema();
      schema = stored?.schema ?? defaultIntakeSchema;
      schemaMeta = stored ?? null;
      if (!schema.subjectTypes.some((item) => item.id === subjectType)) {
        subjectType = schema.subjectTypes[0]?.id ?? 'general';
      }
      records = (await evaluationDb.list())
        .map((item) => normalizeRecord(item, schema))
        .sort((a, b) => (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt));
    } catch {
      message = 'IndexedDBを利用できません。ブラウザのストレージ設定を確認してください。';
    }
  }

  async function save(): Promise<void> {
    saving = true;
    try {
      form = maybeRecordIntakeHistory(normalizeRecord(form, schema), schema, '保存時の自己判断');
      form.updatedAt = new Date().toISOString();
      form.answeredSchemaVersion = schema.schema_version;
      form = { ...form };
      await evaluationDb.save(form);
      await refresh();
      message = 'この端末・このブラウザの IndexedDB に保存しました。';
    } catch {
      message = '保存できませんでした。ブラウザのストレージ設定を確認してください。';
    } finally {
      saving = false;
    }
  }

  function edit(item: EvaluationRecord): void {
    form = normalizeRecord(structuredClone(item), schema);
    message = '保存済みの評価記録を読み込みました。';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function remove(id: string): Promise<void> {
    if (!confirm('この評価記録を端末内ストレージから削除しますか？')) return;
    await evaluationDb.remove(id);
    if (form.id === id) form = blankRecord(schema);
    await refresh();
    message = '評価記録を削除しました。';
  }

  async function loadIntakeSchema(event: Event): Promise<void> {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const parsed = parseIntakeSchema(JSON.parse(await file.text()));
      schemaMeta = await evaluationDb.saveIntakeSchema(parsed, 'upload', file.name);
      schema = parsed;
      form = normalizeRecord(form, schema);
      message = `質問スキーマ「${file.name}」をこのブラウザに保存しました。5段階のラベルはJSON側で変更できます。`;
    } catch (error) {
      message = `質問スキーマを読み込めませんでした: ${error instanceof Error ? error.message : 'JSON の形式が不正です。'}`;
    } finally {
      input.value = '';
    }
  }

  async function restoreDefaultSchema(): Promise<void> {
    await evaluationDb.clearIntakeSchema();
    schema = defaultIntakeSchema;
    schemaMeta = null;
    form = normalizeRecord(form, schema);
    message = '標準の5段階自己判断スキーマに戻しました。';
  }

  function exportSchema(): void {
    downloadJson('intake-schema.json', schema);
  }

  function exportCurrent(): void {
    downloadJson(`evaluation-${form.id.slice(0, 8)}.json`, evaluationExport([form], schema));
  }

  async function exportAll(): Promise<void> {
    downloadJson('evaluation-export.json', evaluationExport(records, schema));
  }

  async function importRecords(event: Event): Promise<void> {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      const data = parsed as Record<string, unknown>;
      if (data.kind === 'intake-schema') {
        const next = parseIntakeSchema(parsed);
        schemaMeta = await evaluationDb.saveIntakeSchema(next, 'upload', file.name);
        schema = next;
        message = `質問スキーマ「${file.name}」を取り込みました。`;
        input.value = '';
        return;
      }
      const incoming = data.kind === 'evaluation-export'
        ? (parsed as EvaluationExport).records
        : [parsed as EvaluationRecord];
      if (!Array.isArray(incoming) || incoming.length === 0) throw new Error('評価記録が見つかりません。');
      for (const item of incoming) {
        const record = normalizeRecord(item, schema);
        await evaluationDb.save(record);
      }
      if (data.kind === 'evaluation-export' && (parsed as EvaluationExport).intakeSchema) {
        const next = parseIntakeSchema((parsed as EvaluationExport).intakeSchema);
        schemaMeta = await evaluationDb.saveIntakeSchema(next, 'upload', file.name);
        schema = next;
      }
      await refresh();
      message = `${incoming.length} 件の評価記録を取り込みました。`;
    } catch (error) {
      message = `取り込みできませんでした: ${error instanceof Error ? error.message : 'JSON の形式が不正です。'}`;
    } finally {
      input.value = '';
    }
  }

  function addSubjectToForm(): void {
    form = addSubject(form, schema, subjectType, subjectLabel, subjectNotes);
    subjectLabel = '';
    subjectNotes = '';
    message = '課題対象を追加しました。対象タイプに応じた確認項目が表示されます。';
  }

  function archiveSubject(id: string): void {
    form.subjects = form.subjects.map((item) => (item.id === id ? { ...item, archived: true } : item));
    refreshForm();
  }

  function restoreSubject(id: string): void {
    form.subjects = form.subjects.map((item) => (item.id === id ? { ...item, archived: false } : item));
    refreshForm();
  }

  function sectionOpen(id: LedgerSectionId): boolean {
    return visible.has(id);
  }

  function groupIndexTitle(index: number, title: string): string {
    return `${index + 2}. ${title}`;
  }

  onMount(refresh);
</script>

<header class="hero compact">
  <p class="eyebrow">EVALUATION LEDGER · LOCAL ONLY</p>
  <h1>情報の評価台帳</h1>
  <p class="lead">事実・根拠・因果・適用条件を分け、選択に利用できる状態かを記録します。</p>
  <p class="notice">評価記録はあなたの端末・ブラウザの IndexedDB にのみ保存します。サーバー送信や URL へのアクセスは行いません。</p>
</header>

<div class="evaluation-layout">
  <aside class="saved">
    <div class="saved-heading">
      <h2>保存済み記録</h2>
      <button class="secondary" type="button" onclick={() => { form = blankRecord(schema); message = '新しい評価記録を作成しました。'; }}>新規</button>
    </div>
    <p>{records.length} 件（このブラウザ内）</p>
    <div class="file-actions compact-actions">
      <button class="secondary" type="button" onclick={exportCurrent}>この記録をJSON</button>
      <button class="secondary" type="button" onclick={exportAll}>全件をJSON</button>
      <label class="file-button secondary">記録を読込<input type="file" accept="application/json,.json" onchange={importRecords} /></label>
    </div>
    {#if records.length}
      <ul>
        {#each records as item (item.id)}
          <li>
            <button class:selected={item.id === form.id} class="record" onclick={() => edit(item)}>
              {item.fields?.name || '名称未入力'}
              <small>{item.fields?.informationId || 'ID未入力'} · {item.final?.decision || '保留'} · 対象{item.subjects?.filter((s) => !s.archived).length ?? 0}</small>
            </button>
            <button class="icon-button" type="button" aria-label="削除" onclick={() => remove(item.id)}>×</button>
          </li>
        {/each}
      </ul>
    {:else}
      <p class="muted">まだ保存された記録はありません。</p>
    {/if}
  </aside>

  <div class="form-area">
    <div class="form-actions">
      <p class="muted">ID: {form.id.slice(0, 8)}…</p>
      <button type="button" onclick={save} disabled={saving}>{saving ? '保存中…' : 'IndexedDB に保存'}</button>
    </div>
    {#if message}<p class="load-message">{message}</p>{/if}

    <section class="form-section intake-section">
      <h2>0. 最初の状態確認</h2>
      <p class="section-note">
        {schema.title}。各項目は標準5段階の自己判断です。JSONを差し替えると質問文・段階ラベル・点数を変更できます。回答は記録に保存され、後から更新すると台帳の表示も変わります。
      </p>
      <div class="schema-bar">
        <p>
          利用中スキーマ: {schemaMeta?.filename ?? '標準（同梱）'}
          <small>（版 {schema.schema_version}{schemaMeta?.source === 'upload' ? ' · アップロード' : ''}）</small>
        </p>
        <div class="file-actions">
          <button class="secondary" type="button" onclick={exportSchema}>標準/現行JSONを保存</button>
          <label class="file-button secondary">質問JSONを読込<input type="file" accept="application/json,.json" onchange={loadIntakeSchema} /></label>
          <button class="secondary" type="button" onclick={restoreDefaultSchema}>標準に戻す</button>
        </div>
      </div>
      {#each schema.questions as question (question.id)}
        <IntakeScale question={question} value={form.intake.answers[question.id] ?? ''} onSelect={(value) => setIntake(question.id, value)} />
      {/each}
      {#if status.complete}
        <div class:deep={status.isDeepCase} class="case-result">
          <strong>{status.isDeepCase ? '深掘りケース' : '通常ケース'}</strong>
          <span>
            自己判断スコア {status.deepScore} / 閾値 {status.threshold}。
            {status.isDeepCase
              ? '影響・不確実性・複雑さを踏まえ、根拠・因果・変更履歴まで表示しています。'
              : 'まず必要最小限の項目を表示しています。自己判断や課題対象を更新すると、表示する質問が増えます。'}
          </span>
        </div>
      {:else}
        <p class="muted">すべての段階に回答すると、表示する台帳項目を判定します。</p>
      {/if}

      <div class="subsection">
        <div class="subsection-heading">
          <div>
            <h3>課題の対象</h3>
            <p>対象が増えると、そのタイプに応じた確認項目と追加質問が台帳に加わいます。外しても過去の回答は残します。</p>
          </div>
        </div>
        <div class="subject-add">
          <label>対象タイプ
            <select bind:value={subjectType}>
              {#each subjectTypeOptions as type}
                <option value={type.id}>{type.label}</option>
              {/each}
            </select>
          </label>
          <label>対象名<input bind:value={subjectLabel} placeholder="例: 待機児童数、対象部署" /></label>
          <label>メモ<input bind:value={subjectNotes} placeholder="範囲や版など" /></label>
          <button type="button" class="secondary" onclick={addSubjectToForm}>対象を追加</button>
        </div>
        {#if form.subjects.length}
          <ul class="subject-list">
            {#each form.subjects as subject (subject.id)}
              <li class:archived={subject.archived}>
                <strong>{subject.label}</strong>
                <span>{schema.subjectTypes.find((item) => item.id === subject.type)?.label ?? subject.type}</span>
                {#if subject.notes}<small>{subject.notes}</small>{/if}
                {#if subject.archived}
                  <button class="secondary" type="button" onclick={() => restoreSubject(subject.id)}>再表示</button>
                {:else}
                  <button class="secondary" type="button" onclick={() => archiveSubject(subject.id)}>対象から外す</button>
                {/if}
              </li>
            {/each}
          </ul>
        {/if}
        {#if activeSubjects.length}
          <p class="muted">有効な対象: {activeSubjects.map((item) => item.label).join('、')}</p>
        {/if}
      </div>

      <div class="subsection">
        <div class="subsection-heading">
          <div>
            <h3>課題に応じた追加質問</h3>
            <p>対象固有の確認項目です。対象追加時に自動で増えるほか、手でも追加できます。</p>
          </div>
          <button type="button" class="secondary" onclick={() => { form.intake.additionalQuestions = [...form.intake.additionalQuestions, { id: crypto.randomUUID(), question: '', answer: '', reason: '' }]; refreshForm(); }}>質問を追加</button>
        </div>
        {#each form.intake.additionalQuestions as item, i (item.id)}
          <div class="additional-question">
            <label>質問<input value={item.question} placeholder="例: 対象者に特有の制約はありますか" oninput={(e) => { form.intake.additionalQuestions[i].question = e.currentTarget.value; refreshForm(); }} /></label>
            <label>回答<textarea value={item.answer} oninput={(e) => { form.intake.additionalQuestions[i].answer = e.currentTarget.value; refreshForm(); }}></textarea></label>
            <label>追加理由<textarea value={item.reason} oninput={(e) => { form.intake.additionalQuestions[i].reason = e.currentTarget.value; refreshForm(); }}></textarea></label>
            <button class="icon-button" type="button" aria-label="この質問を削除" onclick={() => { form.intake.additionalQuestions.splice(i, 1); refreshForm(); }}>×</button>
          </div>
        {/each}
      </div>

      {#if form.intakeHistory.length}
        <details class="archived-section">
          <summary>自己判断の履歴（{form.intakeHistory.length} 件）</summary>
          <ul class="history-list">
            {#each form.intakeHistory as entry (entry.id)}
              <li>
                <strong>{entry.isDeepCase ? '深掘り' : '通常'} · スコア {entry.deepScore}</strong>
                <small>{entry.recordedAt}{entry.note ? ` · ${entry.note}` : ''}</small>
                <p>
                  {schema.questions.map((question) => `${question.id}:${optionLabel(question, entry.answers[question.id] ?? '') || '—'}`).join(' / ')}
                </p>
              </li>
            {/each}
          </ul>
        </details>
      {/if}
    </section>

    {#if sectionOpen('basic')}
      <section class="form-section">
        <h2>1. 情報の基本識別</h2>
        <div class="field-grid">
          {#each basicFields as item}
            <label class:wide={['summary', 'history'].includes(item[0])}>
              {item[1]}
              {#if ['summary', 'history'].includes(item[0])}
                <textarea value={form.fields[item[0]] ?? ''} oninput={(e) => setField(item[0], e.currentTarget.value)}></textarea>
              {:else}
                <input value={form.fields[item[0]] ?? ''} oninput={(e) => setField(item[0], e.currentTarget.value)} />
              {/if}
            </label>
          {/each}
        </div>
      </section>
    {/if}

    {#each ledgerGroups as group, index}
      {#if sectionOpen(group.id)}
        <section class="form-section">
          <h2>{groupIndexTitle(index, group.title)}</h2>
          <p class="section-note">{group.note}</p>
          <div class="field-grid">
            {#each group.fields as item}
              <label>{item[1]}<textarea value={form.fields[item[0]] ?? ''} oninput={(e) => setField(item[0], e.currentTarget.value)}></textarea></label>
            {/each}
          </div>
          {#if group.checks.length}
            <div class="check-list">
              {#each group.checks as item}
                <label><input type="checkbox" checked={form.checks[item] ?? false} onchange={(e) => setCheck(item, e.currentTarget.checked)} /> {item}</label>
              {/each}
            </div>
          {/if}
        </section>
      {:else if groupHasAnswers(form, group)}
        <details class="form-section archived-section">
          <summary>{groupIndexTitle(index, group.title)}（非表示中・過去の回答あり）</summary>
          <p class="section-note">自己判断や対象を変えると再表示されます。内容は削除していません。</p>
          <div class="field-grid">
            {#each group.fields as item}
              {#if form.fields[item[0]]}
                <label>{item[1]}<textarea value={form.fields[item[0]] ?? ''} oninput={(e) => setField(item[0], e.currentTarget.value)}></textarea></label>
              {/if}
            {/each}
          </div>
        </details>
      {/if}
    {/each}

    {#if sectionOpen('evidence')}
      <section class="form-section">
        <h2>6. 情報の根拠レベル</h2>
        <p class="section-note">根拠カテゴリごとに、出典・確認範囲・例外を独立して記録します。</p>
        {#each evidenceLevels as level}
          <details class="evidence">
            <summary>
              <input type="checkbox" checked={form.evidence[level[0]]?.selected ?? false} onchange={(e) => { form.evidence[level[0]] ??= {}; form.evidence[level[0]].selected = e.currentTarget.checked; refreshForm(); }} onclick={(e) => e.stopPropagation()} />
              {level[0]} · {level[1]}
            </summary>
            <div class="field-grid">
              {#each evidenceFields as item}
                <label>{item[1]}<textarea value={String(form.evidence[level[0]]?.[item[0]] ?? '')} oninput={(e) => { form.evidence[level[0]] ??= {}; form.evidence[level[0]][item[0]] = e.currentTarget.value; refreshForm(); }}></textarea></label>
              {/each}
            </div>
          </details>
        {/each}
      </section>
    {:else if evidenceHasAnswers(form)}
      <details class="form-section archived-section"><summary>6. 情報の根拠レベル（非表示中・過去の回答あり）</summary></details>
    {/if}

    {#if sectionOpen('provider')}
      <section class="form-section">
        <h2>7. 情報提供主体の確認</h2>
        <p class="section-note">主体の説明と、第三者が独立して確認した内容を分けて記録してください。</p>
        <div class="field-grid">
          {#each providerFields as item}
            <label>{item[1]}<textarea value={form.fields[`provider_${item[0]}`] ?? ''} oninput={(e) => setField(`provider_${item[0]}`, e.currentTarget.value)}></textarea></label>
          {/each}
        </div>
      </section>
    {:else if providerHasAnswers(form)}
      <details class="form-section archived-section"><summary>7. 情報提供主体の確認（非表示中・過去の回答あり）</summary></details>
    {/if}

    {#if sectionOpen('verification')}
      <section class="form-section">
        <h2>8. 検証状態</h2>
        <label>状態
          <select value={form.verification.status} onchange={(e) => { form.verification.status = e.currentTarget.value; refreshForm(); }}>
            {#each [['V0', '説明された事実'], ['V1', '検証中'], ['V2', '検証済み'], ['V3', '再現確認']] as item}
              <option value={item[0]}>{item[0]} {item[1]}</option>
            {/each}
          </select>
        </label>
        <div class="field-grid">
          {#each verificationFields as item}
            <label>{item[1]}<textarea value={form.verification[item[0]] ?? ''} oninput={(e) => { form.verification[item[0]] = e.currentTarget.value; refreshForm(); }}></textarea></label>
          {/each}
        </div>
      </section>
    {/if}

    {#if sectionOpen('understanding')}
      <section class="form-section">
        <h2>9. 理論・理解可能性の確認</h2>
        <label>理解レベル
          <select value={form.understanding.level} onchange={(e) => { form.understanding.level = e.currentTarget.value; refreshForm(); }}>
            {#each [['T1', '定義理解'], ['T2', '構造理解'], ['T3', '論理理解'], ['T4', '予測可能'], ['T5', '実証確認'], ['T6', '再現・適用確認']] as item}
              <option value={item[0]}>{item[0]} {item[1]}</option>
            {/each}
          </select>
        </label>
        <label>理解確認メモ<textarea value={form.understanding.notes} oninput={(e) => { form.understanding.notes = e.currentTarget.value; refreshForm(); }} placeholder="自分の言葉で説明できること、成立しない条件、事例との照合など"></textarea></label>
      </section>
    {/if}

    {#if sectionOpen('evolution')}
      <section class="form-section evolution">
        <h2>10. 情報の詳細化・変化・影響範囲</h2>
        <p class="section-note">情報の変化と、利用者の認知・判断の変化を分けて記録します。変更の影響は確定せず、確認状態を残します。</p>
        <div class="evolution-summary" aria-label="現在の状態">
          <div><span>情報詳細度</span><strong>{detailLevels.find((item) => item[0] === form.evolution.detailLevel)?.[1]}</strong></div>
          <div><span>比較可能性</span><strong>{form.evolution.comparability}</strong></div>
          <div><span>変容性</span><strong>{form.evolution.variability}</strong></div>
          <div><span>再確認待ち</span><strong>{pending.length} 件</strong></div>
        </div>
        <div class="field-grid">
          <label>情報詳細度
            <select value={form.evolution.detailLevel} onchange={(e) => { form.evolution.detailLevel = e.currentTarget.value; refreshForm(); }}>
              {#each detailLevels as item}<option value={item[0]}>{item[0]} {item[1]}</option>{/each}
            </select>
          </label>
          <label>現在の比較可能性
            <select value={form.evolution.comparability} onchange={(e) => { form.evolution.comparability = e.currentTarget.value; refreshForm(); }}>
              {#each comparabilityLevels as item}<option>{item}</option>{/each}
            </select>
          </label>
          <label>現在の変容性
            <select value={form.evolution.variability} onchange={(e) => { form.evolution.variability = e.currentTarget.value; refreshForm(); }}>
              {#each ['変化なし', '数値変化', '条件変化', '定義・対象の変化'] as item}<option>{item}</option>{/each}
            </select>
          </label>
          <label>選択厳密性
            <select value={form.evolution.selectionStrictness} onchange={(e) => { form.evolution.selectionStrictness = e.currentTarget.value; refreshForm(); }}>
              {#each ['仮説利用', '根拠確認', '条件付き実証', '運用・再現確認'] as item}<option>{item}</option>{/each}
            </select>
          </label>
        </div>
        <div class="subsection">
          <div class="subsection-heading">
            <div><h3>情報スナップショット</h3><p>観測時点ごとの値・定義・条件を上書きせずに残します。</p></div>
            <button type="button" class="secondary" onclick={() => { form.evolution.snapshots = [...form.evolution.snapshots, newSnapshot()]; refreshForm(); }}>観測を追加</button>
          </div>
          {#if form.evolution.snapshots.length}
            {#each form.evolution.snapshots as snapshot, i (snapshot.id)}
              <details class="dynamic-card" open>
                <summary>{snapshot.metricName || '名称未入力の観測'} <small>{snapshot.observedAt || '日時未入力'}</small></summary>
                <button class="icon-button card-delete" type="button" aria-label="この観測を削除" onclick={() => { form.evolution.snapshots.splice(i, 1); refreshForm(); }}>×</button>
                <div class="field-grid">
                  {#each /** @type {Array<[keyof typeof snapshot, string, string]>} */ ([['observedAt', '観測日時', 'datetime-local'], ['sourceVersion', '情報源版・更新版', 'text'], ['changeType', '変更種別', 'select'], ['metricName', '指標名', 'text'], ['value', '値', 'text'], ['unit', '単位', 'text'], ['definition', '定義', 'text'], ['measurementMethod', '測定方法', 'text'], ['verificationStatus', '検証状態', 'select'], ['target', '対象・母集団', 'text'], ['period', '期間', 'text'], ['location', '場所・環境', 'text'], ['conditions', '適用条件・除外条件', 'textarea']]) as item}
                    <label>
                      {item[1]}
                      {#if item[2] === 'select'}
                        <select value={snapshot[item[0]]} onchange={(e) => { form.evolution.snapshots[i][item[0]] = e.currentTarget.value; refreshForm(); }}>
                          {#if item[0] === 'changeType'}
                            {#each changeTypes as option}<option>{option}</option>{/each}
                          {:else}
                            {#each ['V0', 'V1', 'V2', 'V3'] as option}<option>{option}</option>{/each}
                          {/if}
                        </select>
                      {:else if item[2] === 'textarea'}
                        <textarea value={snapshot[item[0]]} oninput={(e) => { form.evolution.snapshots[i][item[0]] = e.currentTarget.value; refreshForm(); }}></textarea>
                      {:else}
                        <input type={item[2]} value={snapshot[item[0]]} oninput={(e) => { form.evolution.snapshots[i][item[0]] = e.currentTarget.value; refreshForm(); }} />
                      {/if}
                    </label>
                  {/each}
                </div>
              </details>
            {/each}
          {:else}
            <p class="muted">観測を追加すると、将来の変更と比較できる基準点になります。</p>
          {/if}
        </div>
        <div class="subsection">
          <div class="subsection-heading">
            <div><h3>新旧比較可能性</h3><p>定義、対象、期間、測定方法が異なる場合は、比較条件と除外項目を残します。</p></div>
            <button type="button" class="secondary" onclick={() => { form.evolution.comparisons = [...form.evolution.comparisons, newComparison()]; refreshForm(); }}>比較を追加</button>
          </div>
          {#each form.evolution.comparisons as comparison, i (comparison.id)}
            <details class="dynamic-card" open>
              <summary>{comparison.comparability} <small>{comparison.fromSnapshotId || '比較元未指定'} → {comparison.toSnapshotId || '比較先未指定'}</small></summary>
              <button class="icon-button card-delete" type="button" aria-label="この比較を削除" onclick={() => { form.evolution.comparisons.splice(i, 1); refreshForm(); }}>×</button>
              <div class="field-grid">
                {#each [['fromSnapshotId', '比較元スナップショットID'], ['toSnapshotId', '比較先スナップショットID'], ['differences', '確認した条件差'], ['usableMetrics', '比較に利用できる指標'], ['excludedMetrics', '比較から除外した指標'], ['reason', '比較判定の理由']] as item}
                  <label>{item[1]}<textarea value={comparison[item[0]]} oninput={(e) => { form.evolution.comparisons[i][item[0]] = e.currentTarget.value; refreshForm(); }}></textarea></label>
                {/each}
                <label>比較可能性
                  <select value={comparison.comparability} onchange={(e) => { form.evolution.comparisons[i].comparability = e.currentTarget.value; refreshForm(); }}>
                    {#each comparabilityLevels as option}<option>{option}</option>{/each}
                  </select>
                </label>
              </div>
            </details>
          {/each}
        </div>
        <div class="subsection">
          <div class="subsection-heading">
            <div><h3>認知・選択の履歴</h3><p>情報の検証状態とは別に、その時点での理解範囲と次の確認行動を残します。</p></div>
            <button type="button" class="secondary" onclick={() => { form.evolution.cognitiveHistory = [...form.evolution.cognitiveHistory, newCognitiveRecord()]; refreshForm(); }}>認知記録を追加</button>
          </div>
          {#each form.evolution.cognitiveHistory as record, i (record.id)}
            <details class="dynamic-card" open>
              <summary>{record.understandingLevel} · {record.selectionStrictness} <small>{record.recordedAt || '日時未入力'}</small></summary>
              <button class="icon-button card-delete" type="button" aria-label="この認知記録を削除" onclick={() => { form.evolution.cognitiveHistory.splice(i, 1); refreshForm(); }}>×</button>
              <div class="field-grid">
                <label>記録日時<input type="datetime-local" value={record.recordedAt} oninput={(e) => { form.evolution.cognitiveHistory[i].recordedAt = e.currentTarget.value; refreshForm(); }} /></label>
                <label>視認済み詳細度
                  <select value={record.visibleDetailLevel} onchange={(e) => { form.evolution.cognitiveHistory[i].visibleDetailLevel = e.currentTarget.value; refreshForm(); }}>
                    {#each detailLevels as option}<option value={option[0]}>{option[0]} {option[1]}</option>{/each}
                  </select>
                </label>
                <label>理解レベル
                  <select value={record.understandingLevel} onchange={(e) => { form.evolution.cognitiveHistory[i].understandingLevel = e.currentTarget.value; refreshForm(); }}>
                    {#each ['T1', 'T2', 'T3', 'T4', 'T5', 'T6'] as option}<option>{option}</option>{/each}
                  </select>
                </label>
                <label>選択厳密性
                  <select value={record.selectionStrictness} onchange={(e) => { form.evolution.cognitiveHistory[i].selectionStrictness = e.currentTarget.value; refreshForm(); }}>
                    {#each ['仮説利用', '根拠確認', '条件付き実証', '運用・再現確認'] as option}<option>{option}</option>{/each}
                  </select>
                </label>
                <label>理解・確認済み事項<textarea value={record.known} oninput={(e) => { form.evolution.cognitiveHistory[i].known = e.currentTarget.value; refreshForm(); }}></textarea></label>
                <label>未確認事項<textarea value={record.unknown} oninput={(e) => { form.evolution.cognitiveHistory[i].unknown = e.currentTarget.value; refreshForm(); }}></textarea></label>
                <label class="wide">次の確認行動<textarea value={record.nextAction} oninput={(e) => { form.evolution.cognitiveHistory[i].nextAction = e.currentTarget.value; refreshForm(); }}></textarea></label>
              </div>
            </details>
          {/each}
        </div>
        <div class="subsection">
          <div class="subsection-heading">
            <div><h3>変更影響範囲分析</h3><p>変更から指標・比較・因果関係・最終判断へ至る影響を、直接・間接・未確認に分けます。</p></div>
            <button type="button" class="secondary" onclick={() => { form.evolution.changes = [...form.evolution.changes, newChange()]; refreshForm(); }}>変更を追加</button>
          </div>
          {#each form.evolution.changes as change, ci (change.id)}
            <details class="dynamic-card change-card" open>
              <summary>{change.changedItem || '変更対象未入力'} <small>{change.changeType} · {change.assessmentStatus}</small></summary>
              <button class="icon-button card-delete" type="button" aria-label="この変更を削除" onclick={() => { form.evolution.changes.splice(ci, 1); refreshForm(); }}>×</button>
              <div class="field-grid">
                <label>変更日時<input type="datetime-local" value={change.changedAt} oninput={(e) => { form.evolution.changes[ci].changedAt = e.currentTarget.value; refreshForm(); }} /></label>
                <label>変更対象<input value={change.changedItem} oninput={(e) => { form.evolution.changes[ci].changedItem = e.currentTarget.value; refreshForm(); }} /></label>
                <label>変更種別
                  <select value={change.changeType} onchange={(e) => { form.evolution.changes[ci].changeType = e.currentTarget.value; refreshForm(); }}>
                    {#each changeTypes as option}<option>{option}</option>{/each}
                  </select>
                </label>
                <label>影響評価状態
                  <select value={change.assessmentStatus} onchange={(e) => { form.evolution.changes[ci].assessmentStatus = e.currentTarget.value; refreshForm(); }}>
                    {#each ['未確認', '確認中', '確認済み'] as option}<option>{option}</option>{/each}
                  </select>
                </label>
                <label>変更前<textarea value={change.before} oninput={(e) => { form.evolution.changes[ci].before = e.currentTarget.value; refreshForm(); }}></textarea></label>
                <label>変更後<textarea value={change.after} oninput={(e) => { form.evolution.changes[ci].after = e.currentTarget.value; refreshForm(); }}></textarea></label>
                <label class="wide">変更根拠・出典<textarea value={change.source} oninput={(e) => { form.evolution.changes[ci].source = e.currentTarget.value; refreshForm(); }}></textarea></label>
              </div>
              <div class="impact-heading">
                <h4>影響先</h4>
                <button type="button" class="secondary" onclick={() => { form.evolution.changes[ci].impacts = [...form.evolution.changes[ci].impacts, newImpact()]; refreshForm(); }}>影響先を追加</button>
              </div>
              {#each change.impacts as impact, ii (impact.id)}
                <div class="impact-row">
                  <label>影響先<input value={impact.targetName} placeholder="例: 一人あたり費用、最終判断" oninput={(e) => { form.evolution.changes[ci].impacts[ii].targetName = e.currentTarget.value; refreshForm(); }} /></label>
                  <label>種別
                    <select value={impact.targetType} onchange={(e) => { form.evolution.changes[ci].impacts[ii].targetType = e.currentTarget.value; refreshForm(); }}>
                      {#each ['指標', '前提条件', '根拠', '比較', '因果関係', '適合性', '最終判断'] as option}<option>{option}</option>{/each}
                    </select>
                  </label>
                  <label>影響区分
                    <select value={impact.impact} onchange={(e) => { form.evolution.changes[ci].impacts[ii].impact = e.currentTarget.value; refreshForm(); }}>
                      {#each impactKinds as option}<option>{option}</option>{/each}
                    </select>
                  </label>
                  <label>対応・確認状態
                    <select value={impact.status} onchange={(e) => { form.evolution.changes[ci].impacts[ii].status = e.currentTarget.value; refreshForm(); }}>
                      {#each impactStatuses as option}<option>{option}</option>{/each}
                    </select>
                  </label>
                  <label class="impact-reason">根拠・理由<textarea value={impact.reason} oninput={(e) => { form.evolution.changes[ci].impacts[ii].reason = e.currentTarget.value; refreshForm(); }}></textarea></label>
                  <button class="icon-button" type="button" aria-label="この影響先を削除" onclick={() => { form.evolution.changes[ci].impacts.splice(ii, 1); refreshForm(); }}>×</button>
                </div>
              {/each}
            </details>
          {/each}
          {#if pending.length}
            <div class="pending-list">
              <strong>再確認待ち: {pending.length} 件</strong>
              <ul>{#each pending as impact}<li>{impact.targetName} — {impact.status}（{impact.impact}）</li>{/each}</ul>
            </div>
          {/if}
        </div>
      </section>
    {/if}

    {#if sectionOpen('final')}
      <section class="form-section">
        <h2>11. 選択利用レベル・最終確認</h2>
        <div class="check-list">
          {#each finalChecks as item}
            <label><input type="checkbox" checked={form.checks[item] ?? false} onchange={(e) => setCheck(item, e.currentTarget.checked)} /> {item}</label>
          {/each}
        </div>
        <h3>最終判定</h3>
        <div class="field-grid">
          {#each [['factLevel', '情報の事実確認レベル'], ['scope', '適用可能範囲'], ['additionalVerification', '追加検証の必要性'], ['reason', '最終判断の理由'], ['next', '次に確認する情報']] as item}
            <label>{item[1]}<textarea value={form.final[item[0]] ?? ''} oninput={(e) => { form.final[item[0]] = e.currentTarget.value; refreshForm(); }}></textarea></label>
          {/each}
          <label>検証状態
            <select value={form.final.verificationState} onchange={(e) => { form.final.verificationState = e.currentTarget.value; refreshForm(); }}>
              {#each ['V0', 'V1', 'V2', 'V3'] as item}<option>{item}</option>{/each}
            </select>
          </label>
          <label>理解レベル
            <select value={form.final.understandingLevel} onchange={(e) => { form.final.understandingLevel = e.currentTarget.value; refreshForm(); }}>
              {#each ['T1', 'T2', 'T3', 'T4', 'T5', 'T6'] as item}<option>{item}</option>{/each}
            </select>
          </label>
          <label>利用レベル
            <select value={form.final.usageLevel} onchange={(e) => { form.final.usageLevel = e.currentTarget.value; refreshForm(); }}>
              {#each [['U0', '未確認情報'], ['U1', '理解可能情報'], ['U2', '根拠確認情報'], ['U3', '条件付き実証情報'], ['U4', '再現・運用確認情報']] as item}
                <option value={item[0]}>{item[0]} {item[1]}</option>
              {/each}
            </select>
          </label>
          <label>最終判断
            <select value={form.final.decision} onchange={(e) => { form.final.decision = e.currentTarget.value; refreshForm(); }}>
              {#each ['採用', '条件付き採用', '保留', '不採用'] as item}<option>{item}</option>{/each}
            </select>
          </label>
        </div>
      </section>
    {/if}

    <div class="form-actions bottom">
      <button type="button" onclick={save} disabled={saving}>{saving ? '保存中…' : '評価記録を保存'}</button>
    </div>
  </div>
</div>
