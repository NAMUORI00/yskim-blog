---
title: "Overleaf에서 PDF에는 보이는데 편집기에서는 사라진 표"
date: 2026-08-21
draft: false
slug: "overleaf-table-preview-and-pdf"
categories:
  - "연구 노트"
subcategories:
  - "LaTeX"
tags:
  - "workflow"
summary: "편집기에서 표 미리보기가 사라졌지만 논문 PDF에는 표 5가 남았다. 같은 표의 소스와 편집기 화면, 조판 출력을 나누어 진단한 기록이다."
cover: ""
canonical: ""
comments: false
notion_id: "432dcd44-779f-8144-ab19-eda09ef6f045"
generated_by: "notion"
---
온라인 논문 편집기 오버리프(Overleaf)에서 사라진 표가 같은 원고의 PDF에는 그대로 있었다. 8월 21일에 열어 본 표 5였다. PDF에는 열도 가로선도 빠지지 않았는데, 표 모양을 보면서 수정하는 화면(Visual Editor)에서는 표가 보이지 않았다.


표에는 열 너비를 계산하는 명령과 행 색을 입히는 명령이 함께 들어 있었다. 어느 하나가 원인인지는 따로 재현해야 했다. 아래 예제는 그 조합을 살펴볼 수 있도록 항목 이름을 새로 붙여 만든 표다.


## 같은 소스가 만드는 두 화면


Overleaf의 Code Editor에서는 입력한 LaTeX 명령을 그대로 읽을 수 있다. Visual Editor로 바꾸면 브라우저가 그 명령을 해석해 편집할 수 있는 표를 그린다.


<figure class="program-screen"><a href="/media/programs/research/overleaf-source-and-pdf.png" aria-label="그림 크게 보기"><img src="/media/programs/research/overleaf-source-and-pdf.png" width="3840" height="1950" loading="lazy" decoding="async" alt="Overleaf의 파일 목록, LaTeX 코드 편집 영역, 완성된 문서의 PDF가 세로로 나뉘어 있는 화면."></a><figcaption>Overleaf가 공개한 편집 화면. 왼쪽 목록에서 파일을 고르면 가운데에는 그 파일의 LaTeX 코드가, 오른쪽에는 인쇄할 모양대로 만든 PDF가 보인다. <a href="https://github.com/overleaf/overleaf/blob/e039ad26c5bf5422eb57b89fc7e57c75055e631d/doc/screenshot.png">Overleaf 공식 저장소</a></figcaption></figure>


오른쪽 PDF는 서버에서 만든다. 서버의 조판 프로그램은 글과 수식의 배치를 적은 LaTeX 명령을 읽어 인쇄할 페이지로 바꾼다. 이 변환이 컴파일이다. 엔진은 표에 지정한 열 너비와 서식을 계산해 페이지에 배치한다. 그래서 편집 창에서 빈 자리를 보더라도 PDF를 열면 그 자리에 표가 있는지 따로 확인할 수 있다.


![그림 1. 같은 소스에서 편집용 표시와 출판용 PDF라는 서로 다른 결과를 확인한다.](/images/notion/overleaf-table-preview-and-pdf/image-1.png)


PDF에도 표가 빠졌으면 조판 로그부터 볼 일이다. 이번에는 PDF에 `TABLE 5`가 남아 있었으므로 편집 창에서 어떤 표 구문을 표시하지 못했는지로 조사 범위를 좁힐 수 있었다.


## 표 너비 계산과 복합 꾸밈 구문


8월 21일 Visual Editor 미리보기에 실패한 표는 기본 표 형식인 `tabular` 환경으로 만든 단순한 격자 표가 아니었다. 그 표에는 남은 너비를 나누어 쓰는 `tabularx` 환경의 `X` 열과 폭을 고정하는 `p` 열이 함께 들어가 있었고, 열 선언 안에 서식 명령을 덧붙이는 복합 열 선언, 행 배경색을 칠하는 `\rowcolor`, 출판용 가로선을 그리는 `booktabs` 패키지의 선 명령이 한꺼번에 쓰였다. 각각의 기능은 논문이나 보고서 표를 깔끔하게 다듬기 위해 널리 쓰이지만, 한 표에 모두 겹치면 열 너비 계산과 서식 적용 순서가 훨씬 복잡해진다.


열 너비를 정하는 두 방식의 차이를 먼저 보면 구조가 분명해진다. 표를 그릴 때 `p{2.2cm}`처럼 폭을 숫자로 적는 고정 폭 열은 그 열이 차지할 가로 길이를 미리 지정한 너비로 고정한다. 칸 안에 긴 문장이 들어가면 지정한 너비 안에서 자동으로 줄을 바꾸어 아래로 내린다. 반면 `tabularx` 패키지가 제공하는 `X` 열은 너비를 숫자로 적지 않는다. 먼저 표 전체의 목표 가로 폭을 정한 뒤, 고정 폭 열과 칸 사이 여백이 쓰고 남은 너비를 계산해 `X` 열들이 나누어 쓴다. 페이지 폭에 표를 딱 맞추면서도 항목 이름 열은 일정하게 고정하고 설명 열만 남은 공간에 맞게 늘리고 싶을 때 고정 폭 열과 `X` 열을 함께 배치한다.


![그림 2. 이 회고를 위해 재구성한 LaTeX 예제를 XeLaTeX로 조판했다. 첫 열은 지정한 폭을 쓰고 설명 문장은 남은 너비에서 두 줄로 꺾인다.](/images/notion/overleaf-table-preview-and-pdf/image-2.png)


여기에 복합 열 선언과 꾸밈 명령이 더해지면 표 해석기가 읽어야 할 정보가 한층 늘어난다. LaTeX에서는 열 형식 앞에 `>{...}` 형태를 붙여 그 열의 모든 칸에 굵은 글씨나 왼쪽 정렬 같은 명령을 자동으로 적용할 수 있다. 또한 `booktabs` 패키지는 기본 가로선 대신 표 맨 위, 제목 아래, 맨 아래에 굵기와 위아래 여백이 다른 전용 가로선(`\toprule`, `\midrule`, `\bottomrule`)을 넣고, `\rowcolor`는 특정 행의 배경에 색을 채워 행을 구분한다. 아래 코드는 실제 원고의 표가 아니라, 이러한 구문이 한 표에 어떻게 함께 놓이는지 보여 주기 위해 가상의 내용으로 재구성한 설명용 예시다.


```latex
% 설명을 위해 구문 조합만 재구성한 예시
\begin{tabularx}{\linewidth}{
  >{\bfseries}p{2.2cm}
  >{\raggedright\arraybackslash}X
  >{\raggedright\arraybackslash}X
}
\toprule
항목 & 설명 & 비고 \\
\midrule
\rowcolor{gray!12}
예시 A & 고정 폭 열과 남은 너비 열을 함께 둔 행 & 확인용 \\
예시 B & 문장이 길어지면 남은 너비 안에서 줄이 바뀐다 & 재구성 \\
\bottomrule
\end{tabularx}
```


실제 LaTeX 조판 엔진은 이런 표를 만나면 표 전체의 너비를 맞추기 위해 내부적으로 여러 번 시험 조판을 거치며 각 `X` 열의 폭을 계산하고, 그 위에 복합 열 선언의 서식과 `booktabs` 여백, `\rowcolor` 색칠 명령을 차례대로 얹는다. 그날 PDF의 `TABLE 5`에서는 열 너비와 가로선이 의도한 위치에 놓였다. 반면 브라우저 안에서 빠르게 화면을 그려야 하는 편집기 미리보기는 여러 패키지의 문법이 한 표 선언 안에 중첩될수록 열 구조를 끝까지 해석하지 못하거나 표시를 생략할 여지가 커진다.


## 작은 예제로 좁히는 검증 절차


별도 문서에 Visual Editor와 PDF 양쪽에서 보이는 기본 표를 하나 놓고 시작한다. 기본 표에 `tabularx`와 고정 폭 `p` 열, `X` 열을 먼저 넣어 두 화면을 비교하고, 이어서 복합 열 선언, `booktabs` 가로선, `\rowcolor`를 한 단계에 하나씩만 덧붙이면 어느 시점에 편집기 미리보기만 달라지는지 가려낼 수 있다.


![그림 3. 작은 예제에 열 설정을 되돌려 넣으면서 어느 단계에서 표시가 달라지는지 살핀다.](/images/notion/overleaf-table-preview-and-pdf/image-3.png)


그날 따로 확인하지 못한 것은 어느 명령에서 표가 사라지는가였다. `X` 열만 둬도 그런지, 행 색까지 넣어야 그런지 알려면 각 단계의 편집 화면과 PDF를 한 쌍씩 대조해야 한다.


## PDF에 남아 있던 표 5


그날 PDF에서 표 5의 열과 가로선은 제자리에 있었다. 비어 있던 곳은 편집 창이었다.


## 함께 읽기

- [LaTeX에서 참고문헌 번호가 맞춰지는 순서](https://blog.namuori.net/posts/tech-k39/) — 본문, 그림, 참고문헌 파일이 합쳐져 PDF 한 편이 되는 순서를 따라갈 수 있다.

## 참고

- [Overleaf의 LaTeX 표 안내](https://www.overleaf.com/learn/latex/Tables)
- [CTAN의 tabularx 설명](https://ctan.org/pkg/tabularx)

_작업 기록일 2026-08-21, 회고 작성일 2026-12-10_
