---
title: "전송 버튼 하나로 보는 HTML, CSS와 자바스크립트"
date: 2025-04-02
draft: false
slug: "tech-k40"
categories:
  - "웹 프로그래밍"
subcategories:
  - "자바스크립트"
  - "HTML과 CSS"
tags:
  - "workflow"
summary: "버튼을 누르면 글자가 바뀌고 다음 클릭은 잠시 막힌다. 전송 버튼 하나를 예로 들어 HTML이 만드는 구조, CSS가 정하는 모양, 자바스크립트가 기억하는 상태를 나눠 봤다."
cover: ""
canonical: ""
comments: false
notion_id: "3f4dcd44-779f-81f7-8f25-cd3ec78fcf3c"
generated_by: "notion"
---
웹페이지에 전송 버튼을 하나 놓아 보자. 처음에는 버튼이 파란색으로 보이다가, 사용자가 누르면 회색으로 바뀌고 문구도 '전송 중…'으로 달라져야 한다. 요청을 처리하는 동안 같은 버튼을 다시 눌러도 중복으로 실행되지 않게 막아야 한다. 기능은 단순하지만 화면에 버튼을 놓는 구조, 색과 여백을 입히는 표현, 클릭 입력을 처리하는 동작, 대기 여부를 기억하는 상태가 모두 들어 있다.


이 네 가지 역할을 한곳에 섞어 두면 버튼 색상을 고칠 때도 동작 코드를 열어 봐야 한다. 버튼이 여러 개인데 대기 상태를 하나만 두면, 한 버튼이 답을 기다리는 동안 다른 버튼까지 눌리지 않을 수 있다. 버튼의 색과 모양은 CSS라는 화면 꾸밈 규칙에 맡길 수 있다. 같은 규칙을 쓸 버튼에 클래스 이름을 붙이고 버튼별 상태를 따로 두면 색상 규칙이 동작 코드에서 분리되고 버튼마다 상태도 따로 유지된다.


## 한 코드에 섞인 네 가지 역할


네 가지 역할을 파일이나 영역으로 나누지 않고 한곳에 몰아 적으면 다음과 같은 코드가 나온다. 문서 요소를 적는 HTML, 화면 모양을 정하는 CSS 규칙, 클릭 동작을 처리하는 JavaScript를 한 조각에 합친 예제다.


```html
<button id="send" style="background: #3b82f6; color: white; padding: 8px 16px;">
  전송
</button>
<script>
  let pending = false;
  document.getElementById('send').addEventListener('click', function () {
    if (pending) return;
    pending = true;
    this.style.background = '#9ca3af';
    this.textContent = '전송 중…';
  });
</script>
```


이 예제는 버튼을 눌렀을 때 화면 표시를 바꾸고 중복 실행을 막는 단계까지만 보여 준다. 실제로 서버에 요청을 보내고 응답이 끝난 뒤 버튼을 원래 상태로 되돌리는 과정은 생략했다. 코드는 짧지만 각 줄이 결정하는 대상은 뚜렷하게 나뉜다.


| 역할 | 해당 부분                            | 결정하는 대상           |
| -- | -------------------------------- | ----------------- |
| 구조 | `<button id="send">전송</button>`  | 문서에 어떤 요소가 존재하는지  |
| 표현 | `style="background: #3b82f6; …"` | 요소가 화면에 어떻게 보이는지  |
| 동작 | `addEventListener('click', …)`   | 사용자 입력에 어떻게 반응하는지 |
| 상태 | `let pending = false`            | 현재 UI가 어떤 단계에 있는지 |


코드가 한 파일에 모여 있어도 문서의 뼈대를 선언하는 줄과 시각 모양을 지정하는 줄은 맡은 일이 다르다. 클릭 입력을 받아 처리하는 줄과 현재 진행 단계를 기록하는 변수도 각자 독립된 역할을 맡는다.


## HTML 구조와 DOM 트리


첫 번째 역할인 구조는 문서에 어떤 요소를 둘지 정한다. `<button id="send">전송</button>` 한 줄은 식별자가 `send`인 버튼을 문서에 두고, 그 안에 '전송'이라는 문구를 넣겠다는 선언이다. 브라우저는 이 HTML 문자열을 읽어 해석(파싱)한 뒤 메모리에 **DOM**(Document Object Model) 트리를 만든다. DOM은 문서 요소를 노드 단위의 나무 모양으로 연결한 구조다. JavaScript는 이 구조를 통로로 삼아 요소를 찾고 속성과 내용을 바꾼다.


처음 웹 페이지를 열었을 때는 HTML 원문과 DOM이 같아 보이지만 둘은 서로 다른 대상이다. 버튼을 눌러 스크립트가 `this.textContent = '전송 중…'`을 실행하면 메모리의 DOM 노드 글자는 바뀌지만 원본 HTML 문서는 그대로 남는다.


![HTML 소스가 파싱되어 DOM 트리가 되고 JavaScript가 textContent를 바꿔 DOM의 텍스트 노드만 '전송 중…'으로 갱신하는 과정을 나타낸 도식](/images/notion/tech-k40/image-1.png)


그림 1. HTML 소스를 파싱해 만든 DOM 트리에서 JavaScript가 텍스트 노드를 갱신하는 흐름


원본 HTML과 바뀐 DOM의 차이는 웹 화면의 내부를 검사하는 브라우저 개발자 도구에서 바로 대조해 볼 수 있다. Elements 패널은 스크립트가 수정한 결과까지 반영된 현재 DOM 트리를 보여 주고, Sources 패널은 브라우저가 불러온 소스 파일과 소스맵을 보여 준다. 서버가 처음 전달한 HTML 원문을 확인하려면 Network 패널의 응답 본문이나 브라우저의 '페이지 소스 보기'를 함께 보면 된다.


## CSS 클래스와 시각 표현


DOM 트리에 버튼 요소가 자리 잡았다면, 다음 역할은 그 버튼이 화면에 어떤 색과 크기로 보일지 정하는 표현이다. 첫 코드처럼 HTML 태그의 `style` 속성 안에 `background: #3b82f6`을 직접 적어 넣는 방식을 인라인 스타일이라 부른다. 이 시각 규칙을 별도의 CSS 파일로 옮기면 문서 구조와 화면 표현의 경계가 또렷해진다.


```css
/* send-button.css */
.send-btn {
  background: #3b82f6;
  color: white;
  padding: 8px 16px;
}
.send-btn.pending {
  background: #9ca3af;
  opacity: 0.7;
}
```


CSS는 `.send-btn` 같은 **선택자**(selector)로 대상 DOM 노드를 찾는다. 중괄호 안의 `background: #3b82f6`처럼 색상이나 여백, 투명도를 지정하는 줄은 **선언**(declaration)이다. 버튼에서 `style` 속성을 지우고 `class="send-btn"`만 붙이면 평소에는 파란색으로 보인다. 여기에 `pending` 클래스가 더해지면 회색 반투명 상태로 바뀐다. HTML 태그 구성을 고치지 않고도 화면 표현만 교체할 수 있다.


인라인 스타일과 CSS 클래스의 차이는 관리할 요소가 늘어날 때 분명해진다. 인라인 스타일은 요소마다 색상 값을 직접 적어야 해서 버튼이 열 개면 열 곳을 모두 고쳐야 한다. 반면 클래스 규칙으로 분리해 두면 CSS 파일 한 곳만 수정해도 같은 클래스를 가진 모든 버튼에 즉시 반영된다.


![세 개의 버튼에 각각 인라인 스타일을 지정한 모습과 하나의 CSS 클래스 규칙으로 묶어 일괄 적용하는 모습을 비교한 도식](/images/notion/tech-k40/image-2.png)


그림 2. 요소마다 인라인 스타일을 직접 적는 방식과 CSS 클래스 규칙으로 표현을 분리하는 방식의 비교.


다만 버튼 색상을 회색으로 흐리게 바꾸는 표현과 실제로 클릭 입력을 막는 동작은 구분해야 한다. CSS에서 `pointer-events: none`을 주면 마우스 클릭은 막히지만, 키보드 초점 이동이나 스크립트를 통한 호출까지 차단하지는 못한다. 입력 자체를 막는 일은 시각 표현이 아니라 요소의 동작 제어에 해당하므로 버튼의 비활성화 속성인 `disabled`로 처리하는 편이 의미에 맞다.


## 클릭 이벤트와 콜백 함수


구조와 표현이 화면의 정적인 모습을 결정한다면, 세 번째 역할인 동작은 사용자의 입력을 받아 화면 변화를 일으킨다. 사용자가 마우스를 누르거나 키보드를 치는 것처럼 브라우저에서 발생하는 입력 신호를 **이벤트**(event)라 부른다. 이벤트가 발생했을 때 실행하려고 연결해 두는 함수는 **콜백**(callback)이다. 첫 코드의 `addEventListener`는 이벤트와 그때 실행할 콜백 함수를 연결한다. 여기서는 `'click'`이 이벤트 타입이고, 두 번째 인자로 넘긴 함수가 콜백이다.


사용자가 버튼을 눌렀을 때 동작 코드가 실행되는 순서는 다섯 단계로 나뉜다.

1. 사용자가 화면의 버튼을 누른다.
2. 브라우저가 `click` 이벤트 객체를 생성한다.
3. 해당 버튼에 등록된 클릭 콜백 함수가 실행된다.
4. 콜백 안에서 `pending` 변수 값을 확인해 이미 `true`면 함수를 바로 빠져나온다.
5. `pending`이 `false`면 값을 `true`로 바꾸고, 배경색 스타일과 버튼 텍스트를 갱신한다.

![사용자가 버튼을 클릭했을 때 브라우저와 클릭 콜백, 상태 변수 사이에서 일어나는 다섯 단계의 실행 순서와 DOM 갱신 과정을 나타낸 시퀀스 다이어그램](/images/notion/tech-k40/image-3.png)


그림 3. 클릭 이벤트가 발생했을 때 콜백 함수가 상태 확인과 변경, 스타일 수정, 텍스트 갱신을 차례로 처리하는 순서


이 실행 흐름을 보면 클릭 콜백 함수 하나가 대기 상태인 `pending` 변수와 시각 표현인 `style.background`를 직접 바꾼다. 동시에 `textContent`로 구조에 속한 텍스트 노드까지 한 함수 안에서 모두 수정하고 있어 네 가지 역할이 강하게 묶여 있다.


## 요소별 상태와 책임 분리


네 역할이 한 콜백 함수에 묶여 있는 첫 코드는 화면에 버튼이 여러 개로 늘어날 때 바로 한계를 드러낸다. `let pending = false`를 특정 버튼에 묶지 않고 코드 전체가 공유하는 **전역 변수**로 하나만 선언했기 때문이다. 이 구조에서는 버튼 하나만 눌러도 `pending`이 `true`로 바뀌어 다른 버튼까지 모두 클릭이 막힌다. 또한 콜백 안에서 색상 코드(`#9ca3af`)를 직접 대입하고 있어 디자인을 바꿀 때도 JavaScript 코드를 열어야 한다.


전역 변수를 공유하는 대신 각 DOM 요소에 대기 상태를 연결하고, 시각 변화는 CSS 클래스에 맡기면 코드를 다음과 같이 바꿀 수 있다.


```javascript
document.querySelectorAll('.send-btn').forEach(function (btn) {
  btn.addEventListener('click', function () {
    if (this.dataset.pending === 'true') return;
    this.dataset.pending = 'true';
    this.disabled = true;
    this.classList.add('pending');
    this.textContent = '전송 중…';
  });
});
```


HTML 태그에는 `data-이름` 형태로 값을 적어 둘 수 있다. JavaScript의 `dataset.pending`은 요소의 `data-pending` 속성에 대응한다. 대기 상태를 각 버튼 요소의 속성으로 저장하면 전역 변수 없이도 버튼마다 독립된 상태를 유지할 수 있다. 입력 차단은 `this.disabled = true`로 브라우저의 기본 비활성화 속성에 맡긴다. 시각 변화는 `this.classList.add('pending')`으로 클래스만 붙여 CSS 규칙이 처리하게 한다.


![전역 pending 변수를 공유해 버튼 B까지 잠기는 구조와 버튼별 data-pending 속성으로 버튼 A만 대기 상태가 되는 구조를 비교한 도식](/images/notion/tech-k40/image-4.png)


그림 4. 전역 변수 하나로 대기 상태를 공유할 때와 각 버튼 요소의 data-pending 속성으로 상태를 분리했을 때의 동작 차이.


실제 네트워크 요청을 연결할 때는 요청이 성공하거나 실패한 뒤 `finally` 블록 같은 마무리 구간에서 상태를 복구해야 한다. 이때 `dataset.pending`, `disabled`, `pending` 클래스, 버튼 문구를 모두 원래 상태로 되돌려야 한다. 위 코드에서는 클릭 직후에 상태가 바뀌는 과정만 비교하기 위해 복원 경로를 생략했다.


이렇게 역할을 나누면 클릭 콜백이 직접 책임지는 범위가 줄어든다.


| 구분        | 변경 전 콜백                     | 변경 후 콜백                              |
| --------- | --------------------------- | ------------------------------------ |
| 대기 상태 관리  | 전역 `pending` 확인과 변경         | 요소별 `dataset.pending` 확인과 변경         |
| 입력 차단     | `if (pending) return`으로만 방어 | `this.disabled = true` 병행            |
| 시각 스타일 변경 | `style.background` 색상 직접 수정 | `classList.add('pending')`으로 CSS에 위임 |
| 문구 변경     | `textContent` 변경            | `textContent` 변경                     |


바뀐 코드에서는 대기 중일 때 버튼이 어떤 색으로 보일지를 CSS가 결정하고, JavaScript는 현재 상태에 맞춰 클래스를 붙이거나 떼는 역할만 맡는다. 색상을 고칠 때와 클릭 처리 로직을 고칠 때 열어 봐야 할 코드 위치가 명확히 나뉜다.


## 역할별 독립 점검


구조, 표현, 동작, 상태의 책임이 나뉘어 있으면 별도의 프레임워크 없이 브라우저 개발자 도구만으로도 각 역할을 따로 점검하기 쉬워진다.


먼저 구조를 점검할 때는 브라우저에서 JavaScript와 CSS를 모두 끈 상태로 HTML 문서만 열어 본다. 버튼 요소가 제자리에 존재하고 '전송'이라는 기본 문구가 읽히면 문서 구조는 제 역할을 하고 있다.


표현을 점검할 때는 JavaScript 코드는 그대로 두고 CSS 파일에서 `.pending` 클래스의 배경색만 다른 색으로 바꿔 본다. 스크립트를 건드리지 않고도 대기 상태의 화면 표시가 달라지면 표현이 동작에서 제대로 분리된 것이다.


동작을 점검할 때는 개발자 도구 콘솔에서 `document.getElementById('send').click()`을 실행해 콜백이 의도대로 상태를 바꾸는지 본다. 다만 이 호출만으로 마우스 포인터나 키보드 입력 전체를 대신할 수는 없다. 이미 `disabled`가 된 버튼에서는 `click()`을 호출해도 이벤트가 발생하지 않는다.


## 보조기기가 읽는 WAI-ARIA 상태 속성


전송 버튼 예제에서는 대기 상태를 눈으로 구분하려고 회색 배경 클래스를 붙였다. 하지만 화면 낭독기 같은 보조기기는 배경색 변화나 임의로 지은 `data-*` 속성 이름만으로 현재 상태를 알아채지 못한다. W3C의 웹 접근성 표준인 **WAI-ARIA**는 요소의 역할을 뜻하는 `role`과 상태, 속성을 마크업에 적어 보조기기에 전달하는 규칙을 정의한다. 예를 들어 `aria-disabled="true"`는 요소를 인식할 수는 있지만 지금은 조작할 수 없는 상태임을 보조기기에 알린다. 내용이 바뀌는 동안 `aria-busy="true"`를 지정하면 보조기기가 수정이 끝날 때까지 사용자 안내를 잠시 늦출 수도 있다. 화면 색을 바꾸는 표현 코드와 별개로, 상태 속성이 보조기기에 조작 가능 여부나 수정 진행 상태를 알려 준다.


직접 만든 커스텀 요소를 설계할 때도 상태를 어디에 저장할지가 중요해진다. 태그에 `data-pending`처럼 일반 속성을 달아 두면 컴포넌트 바깥에서도 그 속성을 읽거나 고칠 수 있다. 내장 요소를 확장하지 않은 자율 커스텀 요소에서는 `ElementInternals.states`가 반환하는 `CustomStateSet`으로 내부 상태를 관리할 수 있다. 이 집합의 상태 식별자는 컴포넌트 안에서 추가하거나 지우며 컴포넌트 바깥에서는 직접 접근할 수 없다. 대신 CSS에서는 `:state()` 의사 클래스 선택자로 이 상태를 가리켜 기본 요소의 의사 클래스처럼 스타일을 입힌다.


돌아보면 문서 구조와 화면 표현을 떼어 놓으려는 원칙은 HTML의 출발점과도 이어져 있다. 원래 구조적 마크업 언어인 SGML에 뿌리를 둔 HTML은 HTML 4 명세에서 표현용 요소와 속성을 스타일시트로 넘기고 구조와 표현을 분리하도록 권고했다. 이런 역할 분리는 웹 브라우저 바깥의 데스크톱 UI 프레임워크에서도 같은 모습으로 나타난다. 예를 들어 **JavaFX**에서도 화면 구성을 XML 기반 `FXML` 파일에 적고 `FXMLLoader`로 읽어 객체 그래프를 만들 수 있다. 이때 마우스와 키보드 입력은 별도의 Java 컨트롤러 파일에 맡기고, 시각 디자인은 CSS 스타일시트로 입힌다. 실행 환경이 달라도 화면이 복잡해질수록 구조, 표현, 동작, 상태를 나누어 관리하는 쪽으로 모이게 된다.


## 입력창까지 함께 잠가야 한다면


전송 버튼 하나에도 요소를 배치하는 HTML 구조, 모양을 꾸미는 CSS 표현, 입력을 처리하는 JavaScript 동작, 진행 단계를 기록하는 상태가 함께 맞물려 있다. 전역 변수와 인라인 스타일을 직접 고치던 코드를 CSS 클래스와 버튼별 속성(`data-pending`, `disabled`)으로 나누면 각 버튼이 독립된 상태를 유지한다. 구조와 표현, 동작이 나뉘어 있어 디자인을 바꿀 때와 클릭 동작을 고칠 때 코드 위치를 따로 점검할 수 있다.


예제에서는 클릭 직후 대기 상태로 바뀌는 단계만 적었고, 서버 요청이 끝난 뒤 상태를 복구하는 경로와 실제 마우스, 키보드 입력 전체는 따로 시험하지 않았다. 버튼 하나만 독립적으로 바뀔 때는 요소별 `data-*` 속성과 CSS 클래스 조합으로 상태를 무리 없이 다룰 수 있다. 하지만 전송 버튼을 누를 때 입력창을 함께 비활성화하고 상단에 진행 알림을 띄우듯, 상태 하나에 여러 DOM 요소가 동시에 맞물리면 속성을 요소마다 흩어 두기 어렵다. 여러 요소가 공유하는 상태를 별도 객체로 모으는 방식과 화면 갱신 구조를 어떻게 연결할지는 다음 주제로 남겨 둔다.


---


**참고 자료**

- [MDN — Document Object Model (DOM)](https://developer.mozilla.org/en-US/docs/Web/API/Document_Object_Model)
- [MDN — Introduction to CSS syntax](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Syntax/Introduction)
- [MDN — EventTarget.addEventListener()](https://developer.mozilla.org/en-US/docs/Web/API/EventTarget/addEventListener)
- [MDN — DOM Events](https://developer.mozilla.org/en-US/docs/Web/API/Document_Object_Model/Events)

## 참고

- [Accessible Rich Internet Applications (WAI-ARIA) 1.2](https://www.w3.org/TR/wai-aria-1.2/)
- [CustomStateSet - Web APIs | MDN](https://developer.mozilla.org/en-US/docs/Web/API/CustomStateSet)
- [Introduction to HTML 4](https://www.w3.org/TR/html401/intro/intro.html)
- [Getting Started with JavaFX: Using FXML to Create a User Interface](https://docs.oracle.com/javafx/2/get_started/fxml_tutorial.htm)
