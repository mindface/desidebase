# Markdown 調査・検証システム: 要件・仕様・技術提案（v0.1）

作成日: 2026-11-22  
対象データ: `../t01.json`（ソース台帳、schema_version 0.2）  
本書の結論: 初期版は **静的 Web アプリ + ブラウザ内保存 + JSON 入出力** とし、共有・承認・定期取得が必要になった段階でサーバー API を追加する。Python は検証・評価・変換の CLI から始め、無料枠のサーバーを先に用意しない。

## 1. 現状の整理と要件改善

### 1.1 現在あるもの

`t01.json` は日本の情報源を `source_id`、信頼階層、確認方法とともに登録した**ソース台帳**である。これは重要な基礎データだが、個別の調査結果を保存・再現するには次が不足している。

- 調べる対象（Markdown ファイル、URL、またはテーマ）と、その版・ハッシュ
- 検証可能な最小単位である claim
- claim を裏づけ／反証する evidence と原文箇所
- 取得時点、ライセンス、評価結果、変更履歴
- 調査者・審査者の操作履歴

### 1.2 改善後の目的

Markdown に書かれた主張を抽出・登録し、証拠と結び付けて、**「何を、いつの時点で、どの原文に基づいて、どの基準で判定したか」**を追跡できるようにする。AI は抽出候補の作成までに留め、確定判定を自動化しない。

### 1.3 MVP（最初に作る範囲）

1. `.md` をブラウザで選択し、本文・ファイル名・SHA-256 を記録する。
2. claim を手入力で追加・編集する（AI 抽出は後続）。
3. `t01.json` のソースを検索し、証拠 URL・該当箇所・支持/反証を登録する。
4. 既存ルールに従い、確認ラベル・確認レベルを**決定的なルール**で仮計算する。
5. 調査案件一式を JSON でエクスポート／インポートする。
6. CSV/JSON の一覧出力と、根拠リンク付きの Markdown レポートを生成する。

MVP ではログイン、共同編集、Web の自動クロール、PDF OCR、LLM、外部への自動公開を対象外にする。これにより、無料かつ個人のブラウザ内だけで運用できる。

### 1.4 受入条件

- Markdown を読み込んだ後、元ファイルの SHA-256 と調査日時を確認できる。
- すべての「確認済み」結果から、少なくとも一つの証拠 URL と原文箇所へ遡れる。
- 評価規則・ソース台帳・入力データの各バージョンを出力 JSON に含める。
- 入力が同じなら、評価結果（ラベル／レベル／理由コード）が同じになる。
- 「未確認」を「誤り」と表示しない。
- ブラウザ保存領域を消去しても、エクスポート済み JSON から復元できる。

## 2. 用語と運用境界

| 用語 | 定義 |
|---|---|
| 調査案件 (case) | 1つの Markdown／テーマについて行う調査単位 |
| claim | 真偽または整合性を検証できる、一文に分解した主張 |
| evidence | claim への支持・反証を示す取得物または手動確認記録 |
| source | 証拠の発信元の類型。既存 `t01.json` の1件 |
| snapshot | evidence を取得した時点の内容・ハッシュ・メタデータ |
| evaluation | 根拠集合を評価規則に通して得た結果 |
| origin | 同じ原データ・依頼元・配信元に由来する証拠を束ねる識別子 |

対象は公開情報とユーザーがアップロードした Markdown に限定する。個人情報、ログイン必須情報、規約で取得・保存を禁じられた内容は登録しない。著作物の本文は必要最小限の引用・位置情報に留め、公開時は原則としてリンクと要約のみを出す。

## 3. 機能仕様

### 3.1 画面

| 画面 | 主な機能 |
|---|---|
| 案件一覧 | 新規作成、JSON の復元・書き出し、最終更新・再確認件数の表示 |
| Markdown 読込 | ファイル選択、プレビュー、SHA-256 算出、段落アンカー表示 |
| claim 一覧・編集 | 登録、分解、時点／範囲／単位の必須チェック、重複候補の表示 |
| 証拠登録 | ソース台帳検索、URL、取得日、該当箇所、支持種別、origin の登録 |
| 評価 | ルール実行、結果理由、反証・失効・不足項目の表示 |
| レポート | claim 単位の結果、根拠、評価バージョンを Markdown/CSV で出力 |

### 3.2 状態遷移

`下書き → 証拠収集中 → 仮評価 → 審査待ち → 確定`

証拠の更新・失効・反証追加があれば、確定後でも `要再確認` に戻す。MVP は一人利用を前提とするため「審査待ち」「確定」は手動状態とし、将来の共同利用時に権限・承認者を必須化する。

### 3.3 評価規則（MVP）

`document.md` の 5・6 章を評価ルールの基準とする。実装では文章を直接解釈せず、次のようなバージョン付き設定へ転記する。

```json
{
  "evaluation_rule_version": "1.0.0",
  "confirmed": {
    "requires_direct_s1": true,
    "minimum_independent_origins": 2,
    "allow_single_machine_verifiable_s1": true,
    "disallow_active_high_quality_contradiction": true
  },
  "levels": {"L0": 0, "L1": 1, "L2": 2, "L3": 3, "L4": 4}
}
```

評価は以下の優先順位とする。

1. claim が必須項目を欠く、または曖昧なら `評価不能 / L0`。
2. 有効な反証が優勢なら `反証`、支持・反証が拮抗なら `矛盾あり`。
3. 証拠が失効または基準より古ければ `要再確認`。
4. 成立条件を満たせば `確認済み / L3`（原データ再現手順があれば `L4`）。
5. 一部のみ一致なら `部分確認`、有効証拠が足りなければ `未確認`。独立 origin 数により L0–L2 を付与する。

スコアは並べ替え用の補助値に限り、ラベルをスコアだけで決めない。`source_id` が同じでも evidence の実際の原典が異なる場合は origin を分けられるようにし、逆に転載は同じ origin に必ず統合する。

## 4. データ仕様

### 4.1 配置

```text
tooljson/
  t01.json                       # 既存: ソース台帳（編集は管理作業）
  cases/
    CASE-YYYY-001.json           # 調査案件。共有・バックアップする単位
  md/
    document.md                   # 評価方針の原案
    requirements_and_technical_proposal.md
```

ブラウザ内では IndexedDB に案件を保存するが、正本はエクスポートした `cases/*.json` とする。添付が大きい場合は JSON に本文を埋め込まず、`snapshot` のハッシュ、URL、ローカルファイル名だけを保存する。

### 4.2 案件 JSON の最小形

```json
{
  "schema_version": "1.0.0",
  "case_id": "CASE-20261122-001",
  "title": "調査名",
  "created_at": "2026-11-22T10:00:00+09:00",
  "source_catalog": {"file": "t01.json", "schema_version": "0.2", "sha256": "..."},
  "evaluation_rule_version": "1.0.0",
  "documents": [{
    "document_id": "DOC-001", "filename": "input.md", "mime_type": "text/markdown",
    "sha256": "...", "imported_at": "2026-11-22T10:00:00+09:00"
  }],
  "claims": [{
    "claim_id": "CLM-001", "document_id": "DOC-001", "statement": "X市の2024年度の保育所待機児童数は12人である。",
    "subject": "X市", "predicate": "保育所待機児童数", "value": 12, "unit": "人",
    "as_of": "2024-04-01", "scope": "X市全域", "claim_type": "数値", "layer": "実態",
    "status": "evidence_collecting", "source_anchor": {"heading": "見出し", "line_start": 12, "line_end": 12}
  }],
  "evidences": [{
    "evidence_id": "EVD-001", "claim_id": "CLM-001", "source_id": "SRC-JP-001",
    "url": "https://example.go.jp/table", "retrieved_at": "2026-11-22T10:05:00+09:00",
    "published_at": "2024-05-01", "relationship": "supports", "origin_id": "ORG-001",
    "locator": {"type": "table_cell", "value": "表2・B12"}, "excerpt": "必要最小限の引用",
    "content_sha256": "...", "license": "不明", "snapshot_status": "metadata_only"
  }],
  "evaluations": [{
    "evaluation_id": "EVL-001", "claim_id": "CLM-001", "label": "未確認", "level": "L1",
    "evaluated_at": "2026-11-22T10:10:00+09:00", "rule_version": "1.0.0",
    "evidence_ids": ["EVD-001"], "reason_codes": ["DIRECT_S1", "ONLY_ONE_INDEPENDENT_ORIGIN"]
  }],
  "audit_log": []
}
```

### 4.3 必須バリデーション

- 全 ID は案件内で一意、参照先 (`document_id` / `claim_id` / `source_id`) は存在すること。
- `as_of`、`published_at`、`retrieved_at` は ISO 8601 とする。時刻不明なら日付のみを許容し `precision: "day"` を持たせる。
- `relationship` は `supports | contradicts | partial | unrelated` のいずれか。
- `locator`（ページ・段落・表セル・タイムコード等）は evidence ごとに必須。
- `content_sha256` は実体を保存した場合に必須。未保存なら `snapshot_status: metadata_only` と明記する。
- `source_id` を新設・変更する操作は案件編集から分離し、台帳の版を上げる。

## 5. 推奨アーキテクチャ

### A. 推奨: ブラウザ完結（MVP）

```text
利用者のブラウザ
  Markdown / t01.json を File API で読む
  React/Vite 等の静的 SPA
  IndexedDB: 案件・検索インデックス
  Web Crypto: SHA-256
  JSON/CSV/Markdown をローカルへ出力
             ↓ 配信のみ
GitHub Pages または Cloudflare Pages
```

- 静的ファイルを GitHub Pages で配信できるため、公開リポジトリなら無料で開始できる。[GitHub Pages 公式](https://docs.github.com/en/pages/getting-started-with-github-pages)
- IndexedDB はブラウザ内の構造化データと検索に使う。OPFS は大きい添付・将来のブラウザ内 SQLite に適するが、ブラウザの保存容量・消去の影響を受けるため、必ずエクスポート機能を提供する。[MDN: OPFS](https://developer.mozilla.org/en-US/docs/Web/API/File_System_API/Origin_private_file_system.) [MDN: 保存容量](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)
- 外部 URL は MVP でサーバー側取得しない。CORS、robots.txt、利用規約、著作物保存の問題を回避し、ユーザーが URL と確認箇所を登録する。

適用範囲: 個人または少人数、Markdown 中心、手動調査、端末間同期が不要または JSON で許容できる場合。

### B. 拡張: 無料枠のサーバーレス API

```text
静的 SPA ── HTTPS ── Cloudflare Worker（Python ではなく TypeScript を推奨）
                            ├ D1 (SQLite): 案件・claim・evidence・評価
                            └ R2: 許可済みの添付・スナップショット
別プロセス: Python CLI / GitHub Actions
  JSON Schema 検証、データ移行、許可済み API の定期取得、レポート生成
```

共有、ログイン、承認、案件の検索 API が必要になってから採用する。Cloudflare D1 は SQLite 互換のマネージド DB で Free/有料プラン双方で利用できる。無料枠は上限に達するとクエリが失敗するため、上限監視と JSON バックアップを必須にする。[D1 概要](https://developers.cloudflare.com/d1/) [D1 料金・上限](https://developers.cloudflare.com/d1/platform/pricing/) [Workers 料金](https://developers.cloudflare.com/workers/platform/pricing/)

Python を主役にするなら、Web API を Python で常時稼働させるより、次の役割に限定するのが無料枠と相性がよい。

- `validate_case.py`: JSON Schema 検証・参照整合性・ハッシュ検証
- `evaluate.py`: ルールベース評価（純粋関数、テスト容易）
- `import_export.py`: 台帳・案件・CSV・Markdown の相互変換
- `collectors/`: **明示許可した公式 API のみ**を取得するコネクタ

Worker は TypeScript、評価コアは Python と TypeScript で同じテストベクトルを共有するか、評価をブラウザ側 TypeScript に一本化する。MVP の評価規則を Python とフロントエンドに二重実装しない。

### 採用判断

| 要件 | 採用案 |
|---|---|
| 個人利用・公開 Markdown・手動調査 | A（ブラウザ完結） |
| 端末をまたぐ同期のみ | A + JSON を Git 管理またはクラウドストレージへ手動保存 |
| 複数人の同時編集・承認履歴 | B + 認証基盤 |
| 毎日／毎週の自動再取得 | B または GitHub Actions + Python。ただしサイトごとの利用条件を承認してから |
| PDF/OCR・大量全文検索・添付多数 | 有料化または専用サーバーを再検討 |

## 6. 非機能・安全性

- **再現性**: ハッシュ、時刻、評価ルール版、ソース台帳版、評価理由コードを固定する。
- **バックアップ**: 案件の変更後と終了時に JSON をダウンロードする。IndexedDB のみを正本にしない。
- **セキュリティ**: Markdown は HTML をそのまま描画しない。サニタイズした表示または HTML 無効化を行う。URL は `http/https` のみ許可し、リンクは安全な属性で開く。
- **個人情報**: コメント・引用・添付に個人情報を入力しない注意を画面に出す。共有版では削除／匿名化を確認する。
- **監査性**: 編集・削除は物理削除でなく、`audit_log` に旧値のハッシュ、操作者、日時、理由を残す（MVP の操作者は `local-user`）。
- **性能目標**: 1案件 1,000 claim・10,000 evidence まで、ローカル検索・評価を通常端末で 2 秒以内の目安とする。超過時はページング・索引・添付の外部化を検討する。

## 7. 実装順序

1. `t01.json` の JSON Schema と、案件 JSON の JSON Schema を定義する。
2. Python CLI で `validate` と `evaluate` を作り、固定テストケースを用意する。
3. 静的 SPA で、台帳読込・Markdown 読込・claim/evidence 登録・JSON 入出力を実装する。
4. CLI と SPA が同じケースで同じ評価結果を返すことをテストする。
5. レポート出力、監査ログ、再確認リストを追加する。
6. 実利用で共同編集または自動取得が必要になった時点で、B を導入する。

## 8. 着手前に決める事項

- 最初の利用形態は「個人用」か「複数人で共有」か。
- 1案件あたりの Markdown 数、claim 数、添付ファイル量の上限。
- サーバーに保存してよい情報の範囲と、ログインの必要性。
- どの公式 API を自動取得対象にするか（ドメイン単位で利用規約・レート・保存可否を台帳化）。
- 「確認済み」に必要な独立根拠 2 件の例外を誰が承認できるか。
- JSON を Git で管理するか、暗号化バックアップをどこに置くか。

## 9. 今回の決定事項

`t01.json` は当面そのままソース台帳として維持する。調査実体をこのファイルに混在させず、案件ごとの `CASE-*.json` に分離する。初期実装はブラウザ完結・手動証拠登録・JSON バックアップを採用し、Python は検証／評価／変換用の CLI として開始する。
