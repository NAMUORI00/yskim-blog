---
title: "마크다운과 노션 블록 변환 예제"
date: 2025-06-20
draft: false
slug: "markdown"
categories:
  - "웹 프로그래밍"
subcategories:
  - "Markdown"
tags:
  - "notion"
  - "workflow"
summary: "기존 퍼블리시 중인 노트에서 가져온 Markdown 블록 변환 검증용 샘플입니다."
cover: "/images/notion/markdown/cover.jpg"
canonical: ""
comments: true
notion_id: "395dcd44-779f-81c1-90b2-cfed9c0ff6ae"
generated_by: "notion"
math: true
---
# Heading 1


Link to [GitHub](https://github.com/)


Lorem ipsum dolor sit amet, consectetur adipiscing elit. Ut sagittis commodo mauris, id semper ipsum condimentum sed. Nunc quam velit, malesuada et finibus a, laoreet vitae lacus. Morbi in augue sodales, semper tellus sed, scelerisque lacus. Pellentesque eu turpis non eros tristique malesuada. Quisque et magna eget lectus aliquet tempus. Donec ut nisl quis mauris tristique tincidunt. Sed eleifend facilisis enim, et gravida orci. Morbi erat ligula, commodo ut sapien non, blandit lacinia sem.


---


## Heading 2


Lorem ipsum dolor sit amet, consectetur adipiscing elit. Ut sagittis commodo mauris, id semper ipsum condimentum sed. Nunc quam velit, malesuada et finibus a, laoreet vitae lacus. Morbi in augue sodales, semper tellus sed, scelerisque lacus. Pellentesque eu turpis non eros tristique malesuada. Quisque et magna eget lectus aliquet tempus. Donec ut nisl quis mauris tristique tincidunt. Sed eleifend facilisis enim, et gravida orci. Morbi erat ligula, commodo ut sapien non, blandit lacinia sem.


---


### Heading 3


Lorem ipsum dolor sit amet, consectetur adipiscing elit. Ut sagittis commodo mauris, id semper ipsum condimentum sed. Nunc quam velit, malesuada et finibus a, laoreet vitae lacus. Morbi in augue sodales, semper tellus sed, scelerisque lacus. Pellentesque eu turpis non eros tristique malesuada. Quisque et magna eget lectus aliquet tempus. Donec ut nisl quis mauris tristique tincidunt. Sed eleifend facilisis enim, et gravida orci. Morbi erat ligula, commodo ut sapien non, blandit lacinia sem.


---

- [ ] To-do 1
    - [ ] To-do 2
        - [ ] To-do 3
- [x] To-do completed 1
    - [x] To-do completed 2
        - [x] To-do completed 3

---

1. Ordered list 1
2. Ordered list 2
    1. Ordered list 3

---

- Unordered list 1
- Unordered list 2
    - Unordered list 3

---


| 11 | 12 | 13 |
| -- | -- | -- |
| 21 | 22 | 23 |
| 31 | 32 | 33 |


---

<details>
<summary>Toggle list</summary>

Lorem ipsum dolor sit amet, consectetur adipiscing elit. Ut sagittis commodo mauris, id semper ipsum condimentum sed. Nunc quam velit, malesuada et finibus a, laoreet vitae lacus. Morbi in augue sodales, semper tellus sed, scelerisque lacus. Pellentesque eu turpis non eros tristique malesuada. Quisque et magna eget lectus aliquet tempus. Donec ut nisl quis mauris tristique tincidunt. Sed eleifend facilisis enim, et gravida orci. Morbi erat ligula, commodo ut sapien non, blandit lacinia sem.

1. Ordered list 1
2. Ordered list 2
    1. Ordered list 3

        | 11 | 12 | 13 |
        | -- | -- | -- |
        | 21 | 22 | 23 |
        | 31 | 32 | 33 |


</details>


---

> Quote 1
>
> Quote 2
>
>

---


> 💡 Callout  
> Callout content  
>   
> > 💡 Inner Callout


---


## Mentions


2022-09-03T00:00:00.000+01:00 → 2022-09-21T02:00:00.000+01:00 


Hello @Anonymous!


페이지 참조 예시: 공개 글에서는 접근 가능한 공개 주소를 사용한다. 


---


## Image


### Internal


![photo-1470225620780-dba8ba36b745.jpeg](/images/notion/markdown/image-1.jpg)


### External


![image](/images/notion/markdown/image-2.jpg)


---


## Bookmark


<a class="bookmark-card" href="https://notion.hugodoit.com" target="_blank" rel="noopener noreferrer">
  <span class="bookmark-title">DoIt</span>
  <span class="bookmark-host">notion.hugodoit.com</span>
</a>


---


## Video


File


<figure class="video-file">
  <video controls preload="metadata" src="/files/notion/markdown/file-3.webm"></video>
</figure>


YouTube


<figure class="video-embed">
  <iframe src="https://www.youtube.com/embed/a0YrCABCOEY" title="video" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>
</figure>


---


## Audio


<figure class="audio-file">
  <audio controls preload="metadata" src="/files/notion/markdown/file-4.mp3"></audio>
</figure>


---


## Code


```c
#include <stdio.h>

int main() {
	printf("Hello world!")
}
```


---


## PDF


<figure class="pdf-embed">
  <div class="pdf-viewer-shell" role="group" aria-label="PDF 미리보기: trees-that-grow.pdf">
    <div class="pdf-viewer-bar" aria-hidden="true">
      <span class="pdf-viewer-badge">PDF</span>
      <span class="pdf-viewer-title">trees-that-grow.pdf</span>
      <span class="pdf-viewer-status">preview</span>
    </div>
    <object class="pdf-frame" data="/files/notion/markdown/file-5.pdf" type="application/pdf">
      <p class="pdf-fallback">PDF 미리보기를 표시할 수 없습니다. <a href="/files/notion/markdown/file-5.pdf" target="_blank" rel="noopener" download>trees-that-grow.pdf 내려받기</a></p>
    </object>
  </div>
  <a class="file-attachment file-attachment--pdf" href="/files/notion/markdown/file-5.pdf" target="_blank" rel="noopener" download>
    <span class="file-attachment-icon" aria-hidden="true">PDF</span>
    <span class="file-attachment-label">trees-that-grow.pdf</span>
    <span class="file-attachment-action" aria-hidden="true">열기 ↗</span>
  </a>
</figure>


## File


<figure class="file-figure">
  <a class="file-attachment" href="/files/notion/markdown/file-7.pdf" target="_blank" rel="noopener" download>
    <span class="file-attachment-icon" aria-hidden="true">PDF</span>
    <span class="file-attachment-label">Living-Guide.pdf</span>
    <span class="file-attachment-action" aria-hidden="true">내려받기 ↗</span>
  </a>
</figure>


---


<pre class="mermaid">graph TD
  Mermaid --&gt; Diagram</pre>


## Embed


<figure class="tweet-embed" data-tweet-url="https://twitter.com/NoContextBrits/status/1561790234811146243">
  <blockquote class="twitter-tweet" data-theme="light" data-dnt="true"><a href="https://twitter.com/NoContextBrits/status/1561790234811146243"></a></blockquote>
</figure>


<a class="bookmark-card" href="https://github.com/" target="_blank" rel="noopener noreferrer">
  <span class="bookmark-title">github.com</span>
  <span class="bookmark-host">github.com</span>
</a>


## Maths


Inline maths equation: $c = \pm\sqrt{a^2 + b^2}$


Block maths equation:


$$
c = \pm\sqrt{a^2 + b^2}
$$
