---
title: "정적 블로그에서 글 하나를 고치면 어디까지 다시 빌드할까?"
date: 2026-09-15
draft: false
slug: "tech-k29"
categories:
  - "웹 프로그래밍"
subcategories:
  - "콘텐츠 관리 시스템"
  - "정적 사이트 생성"
tags:
  - "workflow"
summary: "글 하나를 고치면 그 글의 페이지만 다시 만들어도 된다. 모든 글에 쓰는 틀이나 주소가 같은 사진을 바꿨을 때는 이전 결과물이 남는 곳이 더 많다."
cover: ""
canonical: ""
comments: false
notion_id: "3dbdcd44-779f-8127-8361-f6d27490358b"
generated_by: "notion"
---
방문자가 접속할 때마다 서버가 즉석에서 화면을 만드는 동적 웹과 달리, 정적 웹사이트는 완성된 파일을 미리 만들어 배포한다. 원본 글과 이미지를 모아 웹페이지 파일로 변환하는 과정을 빌드라고 부른다. 글을 보관하고 관리하는 콘텐츠 관리 시스템(CMS)이나 마크다운 파일의 글도 원본 수집, HTML 변환, 이미지 처리, 배포를 거쳐 공개된다. 이때 글 한 편과 이미지 한 장(`photo.jpg`)이라도 초안 상태(`draft`)나 파일 경로 설정에 따라 최종 공개 결과가 달라진다.


## 마크다운 문서와 정적 파일 변환


정적 웹페이지를 만들 때는 원본 마크다운 문서를 HTML 파일로 변환하고 본문에 연결된 이미지를 함께 처리한다. 아래와 같은 마크다운 파일 하나를 정적 웹페이지로 변환하는 경우를 예로 든다.


```markdown
---
title: "첫 글"
date: 2026-09-15
draft: false
---

본문 내용이 여기에 온다.

![사진](photo.jpg)
```


문서 맨 위에 `---`로 구분해 제목이나 날짜 같은 문서 정보를 적는 영역을 **프런트매터**(front matter)라고 한다. 원본 문서로 사이트를 만드는 도구를 **정적 사이트 생성기**(SSG, Static Site Generator)라고 부른다. 이 도구는 빌드할 때 프런트매터 값을 읽어 문서를 최종 결과물에 포함할지 결정한다. 대표적인 도구인 Hugo의 기본 규칙에서 `draft: false`는 초안 제외 조건에 걸리지 않는다는 뜻이다. 여기에 발행일이나 만료일, 빌드 명령의 옵션도 최종 포함 여부에 영향을 준다.


`hugo build` 명령을 실행하면 Hugo는 `content/` 폴더의 마크다운 본문을 Goldmark 파서로 해석해 HTML 조각으로 변환한다. 이어서 `layouts/` 폴더에 정의된 화면 틀인 템플릿과 결합해 완성된 HTML 파일을 `public/` 폴더에 출력한다.


본문에 연결된 `photo.jpg`는 파일을 어느 폴더에 두고 템플릿에서 어떻게 다루느냐에 따라 처리 방식이 갈린다. `static/` 폴더에 넣은 파일은 별도의 가공 없이 원래 이름 그대로 `public/` 폴더에 복사된다. 반면 파일을 `assets/` 폴더에 두면 이미지 처리 파이프라인을 거칠 수 있다. 이때는 템플릿에서 호출한 리소스 처리 함수에 따라 크기를 줄이거나 포맷을 변환한 파일을 출력한다. 다만 `assets/` 폴더에 파일을 넣는 것만으로는 변환이 자동으로 일어나지 않으며 템플릿에서 리소스 함수를 실제로 호출해야 한다. 파일 내용으로 계산한 고유 문자열인 해시값을 파일명에 붙이는 지문 처리를 쓸 때도 마찬가지다. 리소스 함수를 거친 최종 반환 URL이 HTML에 제대로 반영되었는지까지 함께 챙겨야 한다. 이렇게 생성된 정적 파일들은 독자와 가까운 서버에서 파일을 빠르게 전달하는 전송망인 CDN에 배포된다.


![마크다운 문서가 draft: false 조건을 통과하면 SSG 빌드를 거쳐 정적 파일로 생성되고 CDN 캐시를 통해 독자에게 전달되며, 조건을 통과하지 못하면 빌드에서 제외되는 흐름도](/images/notion/tech-k29/image-1.png)


그림 1. 프런트매터의 초안 조건 판정에 따라 마크다운 문서가 정적 파일로 빌드되어 CDN으로 전달되는 흐름


## 헤드리스 CMS와 웹훅 기반 빌드


마크다운 파일을 저장소에 직접 두고 편집하는 대신, 별도의 CMS에서 글을 관리할 수도 있다. 그중 **헤드리스 CMS**(headless CMS)는 콘텐츠의 저장과 관리만 맡고 화면을 그리는 렌더링은 분리해 둔 시스템이다. 작성자용 자체 편집기나 미리보기는 제공할 수 있지만, 외부로는 프로그램 간 통신 창구인 API로 JSON 같은 데이터만 내보낸다. 이 JSON 데이터를 받아 HTML 페이지를 만드는 일은 정적 사이트 생성기나 프런트엔드 프레임워크가 맡는다.


콘텐츠 저장소와 화면을 분리하면 같은 글 데이터를 웹사이트, 모바일 앱, 뉴스레터에서 각기 다른 형태로 가져다 쓸 수 있다. 나중에 화면을 그리는 기술 스택을 바꾸더라도 기존 콘텐츠 저장소는 그대로 유지할 수 있다. 반면 새 화면 구성에 필요한 데이터 항목이 달라지면 CMS의 입력 항목과 데이터 모델은 그에 맞춰 조정해야 한다.


반대로 CMS가 테마 렌더링까지 한꺼번에 담당하면 초기 구성은 단순하지만 콘텐츠 구조와 화면 설정이 강하게 묶인다. 물론 WordPress처럼 자체 테마 렌더링을 지원하는 도구도 API를 통해 데이터만 제공하는 헤드리스 구성이 가능하다. 따라서 도구의 종류보다 실제 콘텐츠 제공 경로와 렌더링 주체가 어떻게 나뉘어 있는지 봐야 한다.


분리된 CMS와 빌드 환경은 특정 변화가 생겼을 때 알림 요청을 자동으로 보내는 **웹훅**(webhook)으로 연결한다. 작성자가 CMS에서 글을 발행하거나 상태를 바꾸면 CMS가 빌드 서버에 HTTP POST 요청을 보내 변경 사실을 알린다. 이 신호를 받은 빌드 서버는 CMS API에서 최신 콘텐츠 JSON을 가져와 전체 사이트를 다시 생성하고 배포한다.


![CMS 작성자가 글을 발행하면 헤드리스 CMS가 빌드 서버에 웹훅 POST를 보내고, 빌드 서버가 JSON을 받아 SSG 빌드를 수행한 뒤 CDN에 정적 파일을 배포하는 시퀀스 다이어그램](/images/notion/tech-k29/image-2.png)


그림 2. 헤드리스 CMS의 발행 웹훅을 받은 빌드 서버가 JSON을 가져와 정적 파일을 빌드하고 배포하는 과정


## 이미지 URL과 CDN 캐시 갱신


빌드 서버가 만든 HTML과 이미지 파일은 빠른 전송을 위해 보통 CDN에 배포된다. CDN은 한 번 전달한 파일을 임시 사본인 캐시로 저장해 두고 다음 요청에 빠르게 돌려준다. 이때 이미지 파일명을 원래 이름인 `photo.jpg` 그대로 두면 사진을 바꿀 때 문제가 생길 수 있다. 새 사진으로 교체해 다시 빌드하더라도 CDN에 이전 `photo.jpg` 캐시가 남아 있으면 독자의 브라우저에는 여전히 옛 이미지가 보인다.


고정된 파일명에서 이 문제를 해결하려면 배포할 때 CDN에 기존 캐시를 지우는 **퍼지** 요청을 보내야 한다. 또는 `photo.jpg?v=2`처럼 주소 뒤에 물음표로 값을 덧붙이는 쿼리 문자열로 버전을 구분할 수도 있다. 다만 쿼리 문자열 방식은 CDN이 캐시 사본을 구분하는 기준인 캐시 키에 쿼리 문자열까지 포함하도록 설정된 환경에서만 동작한다. CDN이 쿼리 문자열을 무시하도록 설정되어 있다면 주소를 바꿔도 캐시가 갱신되지 않는다.


빌드 과정에서 파일 내용의 해시값을 파일명에 붙이면 이 문제를 구조적으로 피할 수 있다. 해시가 포함된 파일명은 이미지 내용이 바뀔 때만 최종 URL이 달라진다. 같은 해시 URL이 가리키는 파일 내용은 변하지 않으므로, 접근 정책에 맞는 정적 자원이라면 CDN의 캐시 보관 기간을 길게 잡아도 안전하다. 이후 이미지를 수정하면 해시값도 함께 바뀌어 HTML에 새 URL이 기록된다. 독자의 브라우저는 이전 캐시와 충돌하지 않고 새 URL로 바뀐 이미지를 요청한다.


![고정 파일명 photo.jpg를 유지하면 동일 URL 요청으로 인해 CDN 이전 캐시에서 구버전 이미지가 표시되고, 내용 해시 파일명을 사용하면 해시가 바뀌어 새 URL로 요청되므로 새 이미지가 즉시 표시되는 비교 도식](/images/notion/tech-k29/image-3.png)


그림 3. 이미지를 교체했을 때 고정 파일명과 내용 해시 파일명에 따라 달라지는 CDN 캐시 응답 비교


## 초안 미리보기와 발행 제어


이미지와 캐시 갱신뿐만 아니라 공개 결과물에 어떤 글을 포함할지도 정적 웹사이트의 빌드 시점에 결정된다. 프런트매터가 `draft: true`로 설정된 글은 일반 빌드 과정에서 제외되므로 `public/` 폴더에 HTML 파일이 생성되지 않는다. 글을 정식으로 발행하기 전에 화면 구성을 미리 보려면 초안을 포함하는 별도의 빌드가 필요하다. Hugo에서는 `--buildDrafts` 옵션을 붙여 초안까지 포함한 빌드를 실행할 수 있다.


초안을 포함한 미리보기 빌드 결과물을 배포할 때는 공개 범위도 함께 따져야 한다. 이 결과물을 인증 없는 공개 CDN에 그대로 올리면 아직 발행하지 않은 초안이라도 외부에서 접근할 수 있다. 출력 폴더 경로를 나누거나 미리보기 전용 도메인을 따로 연결하는 것은 배포 대상을 구분하는 방법일 뿐, 비공개 상태를 보장하지는 않는다. 작성자만 볼 수 있는 제한된 미리보기 환경을 만들려면 배포 경로 분리와 별개로 인증 같은 접근 제어를 앞에 두어야 한다.


## Read the Docs의 미리보기 빌드


GitHub Pages에서는 권장 도구인 Jekyll로 마크다운 문서에 YAML 프런트매터와 Liquid 템플릿을 결합해 정적 사이트를 만든다. 정식 반영 전에 미리보기 문서를 따로 빌드하는 흐름은 기술 문서 플랫폼인 Read the Docs에서도 쓰인다. 새 프로젝트에 기본으로 켜져 있는 풀 리퀘스트 빌드는 현재 GitHub와 GitLab 저장소만 지원하며, 수정 제안을 합치기 전에 문서를 미리 빌드한다. GitHub 앱을 쓰면 별도 웹훅 설정이 필요 없지만, GitLab이나 예전 GitHub 연동에서는 웹훅이 풀 리퀘스트 이벤트도 보내게 해야 한다. 이때 빌드 시간을 줄이려고 PDF 같은 추가 포맷 생성은 생략하며, 플랫폼 내부의 검색 색인도 만들지 않는다.


미리보기 주소를 나누는 일과 외부 접근을 막는 일을 분리한 구조는 정적 배포 플랫폼인 Cloudflare Pages에서도 볼 수 있다. 개발 브랜치에 새 커밋을 올리면 무작위 해시가 붙은 서브도메인 주소로 미리보기 배포가 자동으로 만들어진다. 임시 미리보기가 검색 순위에 영향을 주지 않도록 응답 헤더에는 `X-Robots-Tag: noindex`가 기본으로 붙는다. 다만 미리보기 주소는 기본값이 공개 상태라, 팀원이나 조직 등 지정한 대상만 보게 하려면 Cloudflare Access 정책으로 방문자 인증을 걸어야 한다.


Cloudflare Pages를 GitHub에 연결하면 코드를 검토하는 화면에서 미리보기 주소를 받을 수 있다. 수정한 페이지를 실제 서비스에 올리기 전에 웹 브라우저로 열어 보는 경로다.


<figure class="program-screen"><a href="/media/programs/dev-cloudflare-preview.webp" aria-label="그림 크게 보기"><img src="/media/programs/dev-cloudflare-preview.webp" width="1440" height="567" loading="lazy" decoding="async" alt="같은 댓글 안에 Preview URL과 Branch Preview URL 두 줄이 나란히 보인다."></a><figcaption>Cloudflare 공식 문서에 실린 GitHub 댓글 예시. 이번에 만든 수정본의 주소와 해당 브랜치를 계속 따라가는 미리보기 주소가 따로 있다. <a href="https://github.com/cloudflare/cloudflare-docs/blob/9849621b82009740ec8458ee720b6e94f949b787/src/assets/images/pages/configuration/ghpreviewurls.png">Cloudflare Developer Documentation</a> <a rel="license" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a></figcaption></figure>


내용이 바뀔 때만 새 주소를 매기는 버전별 URL 설계는 IETF 표준인 RFC 8246이 나온 배경이기도 하다. 기존 HTTP는 캐시 유효 기간 안에도 서버 원본이 바뀔 수 있어, 버전별 URL을 써도 사용자가 새로고침하면 브라우저가 조건부 요청을 다시 보낸다. RFC 8246은 유효 기간 동안 응답이 바뀌지 않음을 서버가 알리는 `Cache-Control: immutable` 확장을 정의했다. 해시 URL처럼 바뀌지 않는 자원에 이 지시어를 붙이면 클라이언트와 프록시는 유효 기간 동안 조건부 재검증 요청을 생략할 수 있다. 다만 유효 기간이 지나면 평소처럼 재검증하며, 강제 새로고침을 하거나 HTTPS처럼 인증된 연결이 아닐 때는 무시하도록 권고한다.


## 글 한 편을 고쳐도 전체를 다시 만드는 비용


정적 웹사이트는 마크다운 문서나 헤드리스 CMS의 데이터를 빌드 시점에 미리 HTML과 이미지 파일로 변환해 CDN에 배포한다. 프런트매터의 `draft` 값과 템플릿의 리소스 함수 호출이 빌드 결과물을 결정하며, 헤드리스 CMS는 웹훅으로 빌드 서버에 변경 사실을 알린다. 빌드 과정에서 이미지 파일명에 내용 해시값을 붙이면 배포 뒤 이전 CDN 캐시와 충돌하지 않고 새 이미지를 바로 보여 줄 수 있다. 또한 초안을 포함한 미리보기 빌드 결과물은 배포 경로 분리와 별개로 인증 같은 접근 제어를 두어야 외부 노출을 막을 수 있다.


글이 바뀔 때마다 사이트 전체를 다시 만드는 구성에서는 문서 수가 늘어날수록 전체 빌드에 걸리는 시간도 길어진다. 다음에는 전체 빌드 시간과 바뀐 글만 다시 처리하는 **증분 빌드**를 비교해 볼 만하다. 반대로 모든 글이 쓰는 틀을 고쳤다면, 글 한 편만 다시 만들어서는 나머지 페이지에 바뀐 모양이 나타나지 않는다.


---


## 참고 자료

- [Hugo - Introduction](https://gohugo.io/about/introduction/)
- [Hugo - hugo build](https://gohugo.io/commands/hugo_build/)
- [Hugo - Content Organization](https://gohugo.io/content-management/organization/)
- [About GitHub Pages and Jekyll](https://docs.github.com/en/pages/setting-up-a-github-pages-site-with-jekyll/about-github-pages-and-jekyll)
- [How to configure pull request builds - Read the Docs](https://docs.readthedocs.com/platform/stable/guides/pull-requests.html)
- [Preview deployments, Cloudflare Pages docs](https://developers.cloudflare.com/pages/configuration/preview-deployments/)
- [RFC 8246 - HTTP Immutable Responses](https://httpwg.org/specs/rfc8246.html)

## 함께 읽기


먼저 읽을 글: [HTTP 401과 403, 로그인과 권한을 나눠 읽기](https://blog.namuori.net/posts/tech-k24/)


이어 읽을 글: [노션에서 바꾼 그림은 언제 블로그에 뜰까?](https://blog.namuori.net/posts/tech-s20/), [노션의 글과 그림을 마크다운으로 옮기는 나무가든 발행기](https://blog.namuori.net/posts/tech-11-01/), [노션 이미지 주소가 만료돼도 나무가든에 그림이 남는 이유](https://blog.namuori.net/posts/tech-11-02/), [깃허브 프로필과 포트폴리오에 프로젝트 소개 나눠 쓰기](https://blog.namuori.net/posts/tech-11-03/)
