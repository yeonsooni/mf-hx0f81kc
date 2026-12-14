# 마이피드 feed.json 스키마 (v1)

호스팅 주소의 `feed.json` 은 **암호화된 봉투**입니다. 사생활 보호를 위해 내용(피드 전체)을 AES-256-GCM 으로 암호화해 올립니다.

## 봉투(envelope)
```json
{ "v": 1, "alg": "AES-256-GCM", "kdf": "PBKDF2-SHA256", "iter": 200000,
  "salt": "<base64 16B>", "iv": "<base64 12B>", "ct": "<base64 ciphertext+16B tag>" }
```
- 키 = PBKDF2-HMAC-SHA256(암호 UTF-8, salt, iter, 32바이트)
- 평문 = AES-GCM 복호화(key, iv, ct) 결과의 UTF-8 JSON (AAD 없음)
- Swift: CryptoKit `AES.GCM.open` (ct 끝 16바이트가 tag) + CommonCrypto `CCKeyDerivationPBKDF`
- 암호는 앱 첫 실행 때 한 번 입력해 Keychain에 저장하면 됩니다.

## 평문 JSON
```json
{
  "schema": 1, "app": "마이피드",
  "generated_at": "2026-12-15T02:30:00+09:00",   // ISO 8601, +09:00
  "window_days": 30,
  "groups": [ { "id": "music", "name": "음악", "topics": [ { "id": "jazzguitar", "name": "재즈기타", "short": "재즈Gt" } ] } ],
  "items": [ {
    "id": "a3f9...",             // 안정적 id (원문 URL의 SHA-1 앞 16자, 원본 카드는 "card-...")
    "kind": "article|video|card", // card = 직접 쓴 카드
    "topic": "jazzguitar",        // groups[].topics[].id
    "group": "music",
    "title": "…", "summary": "…",  // 원문 언어(ko/en/de) 그대로, 카드는 summary 가 본문(\n 줄바꿈)
    "title_ko": "…", "summary_ko": "…",  // 선택: 한국어 번역이 있을 때만
    "title_ex": "…", "body_ex": "…",     // 선택: 쉽게 풀어보기 한국어 헤드라인·설명(3~5문장). 있으면 앱이 이것을 본문으로 보여 줌
    "source": "JazzTimes",
    "url": "https://…",            // 절대 URL (card 는 빈 문자열일 수 있음)
    "image": "https://…" | null,   // 절대 URL
    "published_at": "2026-12-14T09:00:00+09:00",
    "added_at": "2026-12-14T22:10:00+09:00",   // 이 피드에 처음 들어온 시각 ("새 글" 판단용)
    "lang": "ko|en|de"
  } ]
}
```
items 는 주제가 고르게 섞이도록 이미 정렬되어 있습니다(최신순 + 주제 인터리브).
