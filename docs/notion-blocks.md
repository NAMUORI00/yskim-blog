# Notion 블록 지원 현황

Notion 페이지를 발행하면 `scripts/notion-content.mjs`가 각 블록을 Markdown/HTML로
변환합니다. 아래는 블록 타입별 처리 방식입니다. 표에 없는(또는 향후 추가될) 블록은
**빌드를 깨뜨리지 않고** 안전하게 무시됩니다.

## 텍스트·구조

| 블록 | 렌더링 |
| ---- | ------ |
| 문단(paragraph) | 본문 문단. **굵게/기울임/취소선/밑줄/인라인 코드/링크** 보존 |
| 제목 1·2·3 | `<h1>`/`<h2>`/`<h3>` |
| 불릿·번호 목록 | `<ul>`/`<ol>` (중첩 포함) |
| 체크박스(to_do) | `- [ ]` / `- [x]` |
| 토글(toggle) | `<details><summary>` (자식 블록 포함) |
| 인용(quote) | `<blockquote>` |
| 콜아웃(callout) | 아이콘 + 자식 블록을 포함한 `<blockquote>` |
| 코드(code) | 언어별 하이라이트가 적용된 코드 블록 |
| 구분선(divider) | `<hr>` |
| 표(table) | Markdown 표 → `<table>` |
| 컬럼(column_list/column) | 자식 블록을 순서대로 렌더(모바일에서 자연스레 세로 배치) |
| 동기화 블록(synced_block) | 원본 자식 블록을 그대로 렌더 |
| 수식(equation) | KaTeX 블록/인라인 수식 |

## 미디어·임베드

| 블록 | 렌더링 |
| ---- | ------ |
| 이미지(image) | 업로드한 이미지를 블로그에 저장해 표시. 아래의 공개 자료 그림은 설명과 출처를 함께 표시 |
| 동영상(video) | YouTube/Vimeo → 반응형 `<iframe>`, 업로드 → `<video>` |
| 오디오(audio) | `<audio>` 플레이어 |
| PDF(pdf) | `<object>` 인라인 미리보기 + 다운로드 링크 |
| 파일(file) | 파일명·확장자 배지가 있는 다운로드 카드 |
| 임베드(embed) | 동영상이면 `<iframe>`, 트윗이면 임베드 트윗, 아니면 링크 |
| 트위터/X 임베드 | 트윗 URL(embed·bookmark) → `platform.twitter.com/widgets.js`로 렌더된 트윗 |
| 다이어그램(`mermaid` 코드 블록) | mermaid(CDN)로 클라이언트 렌더된 SVG 다이어그램. 라이트/다크 테마 반영 |
| 북마크/링크 미리보기(bookmark, link_preview, link_to_page) | 제목·도메인을 보여주는 링크 카드 |

자세한 미디어 호스팅 방식(`download` vs `proxy`)은 [media-hosting.md](media-hosting.md)를 참고하세요.

### 본문에 화면이나 설명 그림을 넣을 때

프로그램을 처음 소개하는 문단 가까이에 공식 문서나 제작자가 공개한 화면을 둡니다. 그림 설명에는 독자가 화면에서 찾아볼 부분을 짚고 원본 링크를 넣습니다. 제작자의 예시 화면을 쓸 때는 누구의 예시인지 밝힙니다.

문제 해결 글에서는 독자가 헷갈릴 만한 지점을 먼저 고릅니다. 가령 정지 요청을 보낸 시각과 실제로 멈춘 시각이 다르다면 두 사건을 시간순으로 그릴 수 있습니다. 기존 그림이나 표가 그 차이를 보여 주면 그대로 활용합니다. 새로 그릴 때는 본문에서 확인한 결과와 가정을 구분하고 작은 화면에서도 글자가 읽히는지 확인합니다.

이 글들에 쓰는 그림은 `static/media/programs/`에 저장하고 같은 폴더의 `sources.json`에 대체 텍스트, 크기, 출처를 기록합니다. 노션에서는 그림을 넣을 자리에 이미지 블록을 만들고 해당 파일의 블로그 공개 URL을 입력합니다. 그림 설명과 원본 링크는 노션에서 고칠 수 있습니다.

## 안전 처리

- `unsupported`·`breadcrumb`·`table_of_contents` 등 마땅한 표현이 없는 블록은
  **조용히 생략**되어 빌드가 중단되지 않습니다.
- 만료되는 Notion 임시 URL, `file://`, 미변환 아티팩트는 검증 단계
  (`assertNoUnsupportedGeneratedMarkdown`, `validate-content.sh`)에서 차단됩니다.
