---
title: "휴대폰에서 언어 모델 돌리기, 메모리부터 첫 응답까지"
date: 2026-06-03
draft: false
slug: "ondevice-llm-runtime-quantization"
categories:
  - "인공지능"
subcategories:
  - "언어 모델 추론"
  - "모델 양자화"
tags:
  - "ml"
summary: "휴대기기에서 언어 모델을 쓸 때는 질문을 처음 읽는 시간과 답을 한 글자씩 내보내는 시간이 따로 든다. 가중치 크기를 줄이거나 GPU를 쓸 때 두 시간이 어떻게 달라지는지 살폈다."
cover: ""
canonical: ""
comments: false
notion_id: "427dcd44-779f-8105-8d38-ee3226926f5e"
generated_by: "notion"
---
휴대폰에서 인공지능 언어 모델에게 질문할 때는 보통 입력 문장을 인터넷 너머의 외부 서버로 보내고 완성된 답만 돌려받는다. 하지만 진료 상담이나 개인 건강 기록처럼 민감한 질문을 다루거나 인터넷 연결이 없는 환경에서는 외부 서버로 데이터를 보내기 어렵다. 이럴 때는 서버를 거치지 않고 휴대폰이나 태블릿 같은 사용자 기기 안에서 모델을 직접 실행하는 **온디바이스**(on-device) 추론이 필요하다.


실행 무대를 서버에서 휴대폰으로 옮기면 두 가지 조건이 실제 동작을 좌우한다. 먼저 모델이 계산에 쓰는 숫자들을 더 적은 비트로 표현하는 가중치 양자화로 파일 크기를 줄여야 하고, 기기 안의 연산 장치를 고르는 런타임 설정도 맞추어야 한다. 모바일 런타임인 LiteRT-LM과 온디바이스 의료 질의응답 앱 MedEdge도 모델 준비부터 엔진 호출까지 이 두 조건을 중심으로 움직인다.


## 모바일 메모리 제약과 가중치 양자화


언어 모델을 휴대폰 안에서 직접 돌리려면 먼저 모델이 학습한 숫자 배열인 가중치가 기기의 저장 공간과 메모리에 들어갈 수 있어야 한다. 휴대폰은 서버처럼 수십 기가바이트(GB)에 이르는 전용 그래픽 메모리를 따로 갖추고 있지 않다. 운영체제와 화면 표시, 다른 앱이 함께 쓰는 제한된 메모리에 모델 가중치를 올려야 하므로 가중치 하나가 차지하는 데이터 크기부터 줄여야 한다.


숫자 표현 방식에 따라 가중치 크기가 얼마나 달라지는지 계산해 보기 위해 매개변수가 20억 개인 모델을 가정한다. 가중치를 소수점이 있는 16비트 실수(값당 2바이트)로 저장하면 20억 곱하기 2바이트인 40억 바이트, 즉 약 4 GB를 차지한다. 이 숫자들을 더 적은 비트 수의 정수로 바꾸어 표현하는 **양자화**(quantization)를 적용하면 필요한 공간이 비례해서 줄어든다. 값 하나를 8비트 정수(1바이트)로 바꾸면 20억 곱하기 1바이트인 20억 바이트(약 2 GB)가 된다. 다시 4비트 정수(0.5바이트)로 바꾸면 20억 곱하기 0.5바이트인 10억 바이트(약 1 GB)까지 내려간다.


소수점이 있는 가중치를 정수로 바꾸었다가 다시 원래 범위로 되돌리면 반올림 과정에서 작은 오차가 생긴다. 가중치 네 개 `[-0.70, -0.20, 0.35, 0.53]`을 한 묶음으로 두고 정수로 바꾸는 작은 예를 직접 계산해 본다. 정수와 원래 실수 사이를 오갈 때 기준이 되는 비율 값인 **척도**(scale)는 `0.10`으로 둔다. 먼저 네 가중치를 척도 `0.10`으로 각각 나누면 `[-7.0, -2.0, 3.5, 5.3]`이 나온다. 이 값을 가장 가까운 정수로 반올림하면 파일에 저장할 정수 배열인 `[-7, -2, 4, 5]`를 얻는다.


저장된 정수로 실제 행렬 계산을 할 때는 정수에 다시 척도 `0.10`을 곱해 원래 범위로 복원한다. `[-7, -2, 4, 5]`에 `0.10`을 곱하면 복원된 가중치는 `[-0.70, -0.20, 0.40, 0.50]`이 된다. 원래 값과 비교하면 `-0.70`과 `-0.20`은 복원 뒤에도 오차가 `0.00`이다. 반면 `0.35`는 `0.40`이 되어 `0.05`만큼 커졌고, `0.53`은 `0.50`이 되어 `0.03`만큼 작아졌다. 비트 수를 줄여 정수 칸 수가 적어질수록 한 칸이 담당하는 간격이 넓어져 반올림 오차가 커질 수 있다. 실제 모델 파일에는 정수 가중치와 함께 묶음별 척도와 구조 메타데이터도 들어간다. 그래서 전체 파일 크기가 가중치 비트 수 비율만큼만 정확히 줄어들지는 않는다.


![가중치 네 개를 척도 0.10으로 나누어 반올림한 정수로 저장하고 다시 복원할 때 반올림 오차가 생기는 계산 과정 도식](/images/notion/ondevice-llm-runtime-quantization/image-1.png)


그림 1. 가중치 네 개를 척도 0.10으로 나누어 정수로 반올림하고 다시 복원할 때 오차가 생기는 계산 과정


LiteRT-LM의 [Gemma 4 모델 문서](https://developers.google.com/edge/litert-lm/models/gemma-4)는 모바일과 엣지 기기용으로 Gemma 4 E2B와 E4B 두 모델을 안내한다. 라이선스는 Apache-2.0이고, `.litertlm` 형식 파일 크기는 Gemma 4 E2B가 2.58 GB, Gemma 4 E4B가 3.65 GB다. 다만 이 문서에는 E2B라는 이름의 뜻이나 정확한 매개변수 수, `.litertlm` 파일의 양자화 비트 수가 적혀 있지 않다. 따라서 20억 매개변수로 계산한 예시는 원리를 설명하기 위한 가정일 뿐이다. 이 가정 계산을 Gemma 4 E2B의 실제 파일 크기인 2.58 GB와 같은 값으로 보아서는 안 된다.


## 모바일 런타임과 모델 초기화


양자화로 크기를 줄인 모델 파일이 준비되었더라도 파일 스스로 문장을 읽고 계산을 수행할 수는 없다. 기기에서 모델 파일을 읽어 메모리에 올리고 연산 장치에 맞게 행렬 계산을 실행하는 프로그램인 **런타임**(runtime)이 필요하다. Google이 공개 소스로 배포하는 [LiteRT-LM](https://github.com/google-ai-edge/LiteRT-LM)은 휴대폰 같은 엣지 기기에서 거대언어모델을 실행하는 추론 프레임워크다. 지원 플랫폼은 Android, iOS, Web, 데스크톱, 그리고 Raspberry Pi 같은 사물인터넷(IoT) 기기다.


LiteRT-LM은 모델을 `.litertlm` 형식 파일로 묶어 읽는다. Hugging Face 형식 모델을 `litert-torch export_hf` 도구로 변환하면 이 파일이 만들어진다. 파일 안에 가중치와 토크나이저가 어떤 구조로 담기는지는 공식 문서에 자세히 나와 있지 않다. 다만 저장소 변경 기록에 NPU 설정을 `.litertlm`의 묶음 메타데이터에서 읽는다는 설명이 있어, 실행 설정을 함께 담은 묶음 파일임을 알 수 있다.


Android 앱에서 이 파일을 불러오려면 먼저 `com.google.ai.edge.litertlm:litertlm-android` 라이브러리를 추가한다. 그다음 모델 파일 경로인 `modelPath`와 연산 장치 설정을 담아 `EngineConfig`를 만든다. 이 설정으로 `Engine(engineConfig)`를 생성한 뒤 `engine.initialize()`를 호출하면 모델 준비가 시작된다.


모바일 기기에서 특히 신경 써야 하는 단계가 모델을 처음 읽어 들이는 `engine.initialize()` 호출이다. 몇 기가바이트 규모의 모델 파일을 기기 저장소에서 읽어 실행 가능한 상태로 준비하는 과정이라 시간이 걸린다. 공식 Kotlin 문서는 `engine.initialize()`가 모델을 불러오는 데 최대 10초까지 걸릴 수 있다고 안내한다. 화면을 그리는 메인 스레드에서 이 함수를 부르면 화면이 멈춘 것처럼 보이므로 백그라운드 스레드나 코루틴에서 호출해야 한다.


모델을 다시 불러올 때 걸리는 시간을 줄이는 캐시 설정도 있다. `EngineConfig`의 `cacheDir`에 쓰기 가능한 폴더 경로를 넣으면 두 번째 로딩부터 준비 시간이 줄어든다. 초기화가 끝나면 `engine.createConversation()`으로 대화 세션을 열고 질문을 보낸다. `sendMessage(...)`는 답변이 완성될 때까지 기다리는 동기 호출이다. 반면 `sendMessageAsync(...)`는 만들어지는 답변을 `Flow`로 조금씩 받아 오는 비동기 호출이다. 대화가 문맥 창 한도인 `EngineConfig.maxNumTokens`를 다 채우면 종료 이유로 `max_tokens`가 남는다. 답변 생성이 끝난 뒤에는 열었던 대화와 엔진을 닫아 기기 자원을 돌려준다.


![LiteRT-LM 런타임이 모델 파일과 캐시 폴더를 받아 엔진을 초기화하고 대화를 실행한 뒤 자원을 해제하는 흐름도](/images/notion/ondevice-llm-runtime-quantization/image-2.png)


그림 2. 모델 파일과 캐시 폴더를 받아 LiteRT-LM 엔진을 초기화하고 대화를 실행한 뒤 자원을 해제하는 흐름


## 연산 백엔드와 추론 단계별 속도


런타임이 모델을 초기화하고 행렬 계산을 실행할 때는 휴대폰 안에서 실제 연산을 떠맡는 하드웨어 경로인 **백엔드**(backend)를 고른다. 휴대폰 프로세서 안에는 범용 계산을 맡는 중앙처리장치(CPU), 병렬 계산을 처리하는 그래픽처리장치(GPU), 신경망처리장치(NPU)가 들어 있다. `EngineConfig`에는 `Backend.CPU()`, `Backend.GPU()`, `Backend.NPU(...)` 가운데 하나를 지정한다. 플랫폼마다 선택할 수 있는 백엔드 범위도 서로 다르다. CPU 백엔드는 Android, iOS, macOS, Windows, Linux, IoT를 모두 지원한다. 반면 GPU 백엔드는 IoT를 제외한 다섯 플랫폼을 지원하고, NPU 백엔드는 Android와 Windows만 지원한다.


어떤 백엔드를 고르느냐에 따라 추론의 두 단계가 빨라지는 폭은 서로 크게 다르다. 언어 모델 추론은 크게 두 단계로 나뉜다. 입력 전체를 한 번에 읽어 첫 토큰을 준비하는 **프롬프트 처리**(prefill)와 토큰을 하나씩 만드는 **토큰 생성**(decode)이다. Gemma 4 모델 문서의 Gemma 4 E2B 측정표는 기기와 백엔드에 따른 단계별 속도 차이를 보여 준다.


| 기기와 플랫폼                   | 백엔드 | 프롬프트 처리 Prefill (초당 토큰) | 토큰 생성 Decode (초당 토큰) | 첫 토큰 시간 TTFT (초) | 최대 CPU 메모리 (MB) |
| ------------------------- | --- | ----------------------- | -------------------- | ---------------- | --------------- |
| Android (S26 Ultra)       | CPU | 557                     | 47                   | 1.8              | 1733            |
| Android (S26 Ultra)       | GPU | 3808                    | 52                   | 0.3              | 676             |
| iOS (iPhone 17 Pro)       | CPU | 532                     | 25                   | 1.9              | 607             |
| iOS (iPhone 17 Pro)       | GPU | 2878                    | 56                   | 0.3              | 1450            |
| IoT (Raspberry Pi 5 16GB) | CPU | 133                     | 8                    | 7.8              | 1546            |


표에서 Android 기기인 S26 Ultra의 CPU와 GPU 측정값을 비교해 보면 단계별 차이가 뚜렷하다. 백엔드를 CPU에서 GPU로 바꾸었을 때 프롬프트 처리 속도는 초당 557토큰에서 3808토큰으로 크게 올라갔다. 프롬프트를 읽고 첫 번째 출력 토큰이 나올 때까지 걸린 시간(TTFT)도 1.8초에서 0.3초로 줄었다. 반면 토큰을 하나씩 이어 만드는 토큰 생성 속도는 초당 47토큰에서 52토큰으로 소폭 올라가는 데 그쳤다.


![S26 Ultra에서 CPU와 GPU 백엔드의 프롬프트 처리 속도와 토큰 생성 속도를 비교한 그림](/images/notion/ondevice-llm-runtime-quantization/image-3.png)


그림 3. S26 Ultra에서 Gemma 4 E2B의 CPU와 GPU 백엔드별 프롬프트 처리 및 토큰 생성 속도 비교


같은 기기에서 두 단계의 속도 증가 폭이 갈리는 이유는 계산 방식과 메모리 접근 특성이 다르기 때문이다. 프롬프트 처리 단계에서는 입력 문장의 여러 토큰을 한꺼번에 계산하므로, 많은 연산을 동시에 처리하는 GPU의 병렬 계산 능력이 크게 작용한다. 반대로 토큰 생성 단계에서는 앞선 토큰이 나와야 다음 토큰 하나를 계산할 수 있어 한 번에 토큰 한 개씩만 처리한다. 토큰 하나를 만들 때마다 모델 가중치를 메모리에서 다시 읽어 와야 하므로, 연산 코어가 빨라도 메모리 읽기 속도가 한계가 되기 쉽다.


표의 다른 기기 값을 함께 보면 모바일과 엣지 환경의 특성이 더 분명해진다. iPhone 17 Pro에서도 GPU를 쓰면 프롬프트 처리가 초당 532토큰에서 2878토큰으로 뛰고 첫 토큰 시간은 0.3초로 줄어든다. 최대 CPU 메모리는 S26 Ultra에서 GPU를 쓸 때 1733 MB에서 676 MB로 줄어든다. 반면 iPhone 17 Pro에서는 GPU를 쓸 때 최대 CPU 메모리가 607 MB에서 1450 MB로 늘어난다. 다만 공식 문서에는 이 측정표를 얻을 때 사용한 입력 문맥 길이나 메모리를 어떤 기준으로 쟀는지에 대한 측정 방법이 적혀 있지 않다. 따라서 기기별 숫자를 모든 상황에 그대로 대입하기보다, 프롬프트 처리와 토큰 생성이 백엔드에 서로 다르게 반응하는 원리로 이해해야 한다.


## MedEdge의 모델 배포와 엔진 호출


의료 질의응답 앱 MedEdge는 `.litertlm` 파일과 LiteRT-LM 런타임을 실제 Android 앱에 연결한 사례다. 외부 서버로 질문을 보내지 않고 기기 안에 저장된 의료 문답 데이터를 검색해 로컬 언어 모델로 답변을 만든다. 앱 빌드 설정에서는 최소 지원 버전을 API 26으로, 대상 버전을 API 35로 두고 LiteRT-LM Android 라이브러리 `0.11.0` 버전을 쓴다.


```kotlin
dependencies {
    implementation("com.google.ai.edge.litertlm:litertlm-android:0.11.0")
}
```


휴대폰 앱에서 2.58 GB인 `gemma-4-E2B-it.litertlm` 모델을 쓰려면 파일을 기기에 넣어 두는 방법부터 정해야 한다. 수 기가바이트짜리 가중치 파일을 앱 설치 파일이나 소스 코드 저장소에 그대로 넣으면 용량이 지나치게 커져 배포하기 어렵다. 그래서 MedEdge는 모델 파일을 저장소나 설치 파일에 포함하지 않고, 빌드 변형을 `offline`과 `bootstrap` 두 가지로 나누어 준비한다.


`offline` 빌드는 기기 밖과 통신하지 않는 온디바이스 동작을 검증할 때 쓰는 설정이다. 앱에 인터넷 권한을 선언하지 않고 첫 실행 시 모델을 받아 오는 설정도 꺼 둔다. 모델 파일은 개발용 PC에서 전용 내려받기 스크립트를 실행해 미리 받아 둔다. 그 뒤 Android 디버그 브리지(ADB)를 이용해 기기의 `/data/local/tmp/llm/gemma-4-E2B-it.litertlm` 경로에 배치한다.


반면 `bootstrap` 빌드는 첫 실행 때 앱이 직접 모델을 내려받도록 기능을 켠 설정이다. 초기 내려받기 코드는 지정된 주소에서 파일을 받는 동안 이름 뒤에 `.download`를 붙인 임시 파일로 저장한다. 내려받기가 끝나면 파일 손상을 막으려고 고유 지문인 SHA-256 해시를 계산해 기준값과 대조한다. 해시값이 일치할 때만 앱 내부 저장소의 `filesDir/models/gemma-4-E2B-it.litertlm` 경로로 파일을 옮긴다. 내려받기가 끝난 뒤의 모든 추론은 기기 안에 저장된 로컬 모델만 사용한다.


모델을 불러올 때는 앱 내부 저장소의 `filesDir/models/gemma-4-E2B-it.litertlm` 경로를 먼저 찾는다. 내부 저장소에 파일이 없으면 ADB로 넣어 둔 `/data/local/tmp/llm/gemma-4-E2B-it.litertlm` 경로를 이어서 살핀다. 두 경로 어디에도 모델 파일이 없으면 외부 호출 없이 기기에서 검색한 의료 근거를 조합해 템플릿 답변을 돌려준다. 모델 파일이 준비되어 있을 때는 `LiteRtGemmaEngine`이 다음과 같이 LiteRT-LM 런타임을 호출한다.


```kotlin
val engineConfig =
    EngineConfig(
        modelPath = activeModelPath,
        backend = Backend.CPU(),
        cacheDir = context.cacheDir.absolutePath,
    )

Engine(engineConfig).use { engine ->
    engine.initialize()
    engine.createConversation().use { conversation ->
        val message = conversation.sendMessage(prompt)
        return conversation.renderMessageIntoString(message)
    }
}
```


`LiteRtGemmaEngine`의 `generate` 메서드는 LiteRT-LM의 기본 실행 순서를 그대로 따른다. 먼저 찾아 둔 모델 파일 경로를 `modelPath`에 넣고, 실행 백엔드로는 `Backend.CPU()`를 지정한다. 두 번째 로딩 시간을 줄이도록 앱 캐시 경로인 `context.cacheDir.absolutePath`도 `cacheDir`에 넘긴다. 이어서 `Engine(engineConfig).use` 블록 안에서 `engine.initialize()`를 호출해 모델을 메모리에 준비한다. 초기화가 끝나면 `createConversation().use`로 대화를 열고 동기 호출인 `sendMessage(prompt)`로 답변을 받아 문자열로 돌려준다. Kotlin의 `use` 블록을 중첩해 썼기 때문에 답변 문자열을 돌려주는 즉시 대화 세션과 엔진이 차례로 닫히며 자원이 정리된다.


![MedEdge 앱의 offline 빌드와 bootstrap 빌드에서 모델 파일을 준비하고 LiteRtGemmaEngine을 실행하거나 템플릿 답변으로 대체하는 구조도](/images/notion/ondevice-llm-runtime-quantization/image-4.png)


그림 4. MedEdge 앱의 두 빌드 방식에서 모델 파일을 준비해 엔진을 실행하거나 템플릿 답변으로 대체하는 흐름


## 모바일 추론 적용의 주의점과 한계


모바일 기기에서 양자화 모델과 런타임을 함께 쓸 때는 파일 크기와 속도 측정표만 보고 설계를 단정하지 않아야 한다. 가중치 양자화는 메모리 사용량과 읽기 부담을 줄여 주지만, 정수로 반올림하고 복원하는 과정에서 오차가 남는다. 정수를 원래 범위로 되돌리는 계산과 파일 묶음 형식을 런타임이 지원해야만 모델을 불러올 수 있다. LiteRT-LM의 Gemma 4 E2B 파일은 2.58 GB로 배포되지만 공식 문서에는 매개변수 수와 양자화 비트 수가 적혀 있지 않다. 따라서 임의의 매개변수 가정으로 파일 내부의 양자화 정밀도를 역산해 단정해서는 안 된다.


백엔드 선택에서도 문서의 수치와 실제 앱 코드의 설정을 구분해야 한다. S26 Ultra에서 GPU는 프롬프트 처리를 초당 557토큰에서 3808토큰으로 높였으나 토큰 생성은 47에서 52로만 올렸다. 질문과 검색 근거가 길어 프롬프트 처리 비중이 큰 경우에는 GPU 백엔드가 첫 토큰 대기 시간을 줄이는 데 유리하다. 하지만 토큰마다 가중치를 다시 읽어야 하는 토큰 생성 시간까지 같은 비율로 줄어들지는 않는다. 게다가 MedEdge의 현재 Android 코드는 `Backend.CPU()`를 고정해서 넘기므로 GPU나 NPU 가속 결과로 해석할 수 없다.


엔진을 언제 만들고 닫을지 결정하는 수명 관리도 모바일 앱의 메모리와 응답성에 직접 영향을 준다. 공식 Kotlin 문서는 `engine.initialize()`가 모델을 불러오는 데 최대 10초까지 걸릴 수 있다고 안내한다. 그러면서도 한 번 만든 엔진을 닫지 않고 여러 대화에 다시 쓰라는 안내는 문서에 따로 없다. MedEdge처럼 요청마다 `Engine(engineConfig).use`로 엔진을 초기화하고 바로 닫으면 답변 직후 메모리를 돌려준다. 반대로 앱이 켜져 있는 동안 엔진을 유지하면 반복되는 초기화 시간을 줄일 여지가 있지만 큰 메모리를 계속 점유한다. `cacheDir`가 두 번째 로딩 시간을 얼마나 줄이는지와 요청별 엔진 생성이 응답 시간에 주는 영향은 여기서 측정하지 않았다.


공식 벤치마크 표에 적혀 있지 않은 측정 조건도 함께 염두에 두어야 한다. LiteRT-LM 문서에는 S26 Ultra와 iPhone 17 Pro, Raspberry Pi 5의 속도와 최대 CPU 메모리가 실려 있다. 하지만 어떤 입력 문맥 길이로 실험했는지, 메모리를 어떤 기준으로 쟀는지는 나와 있지 않다. Gemma 4 E2B의 최대 문맥 길이와 KV 캐시 크기도 문서에 적혀 있지 않다. 실제 앱에서는 검색 근거의 길이와 기기의 남은 메모리에 따라 지연 시간과 메모리 사용량이 달라진다. 따라서 공개된 측정표만 믿기보다 실행할 기기에서 측정 구간을 나누어 직접 재 보아야 한다.


## 브라우저 속 로컬 추론 엔진 WebLLM


모바일 런타임이 쓰는 저비트 가중치 양자화는 거대언어모델을 다시 학습하지 않고 압축하려는 연구에서 자리 잡았다. 범용 언어 모델은 규모가 커서 학습 과정부터 양자화를 함께 적용하려면 훈련 비용이 지나치게 많이 들기 때문이다. 온디바이스 양자화 기법인 AWQ는 기기에서 문장을 한 줄씩 생성할 때 메모리 이동량의 대부분을 가중치 읽기가 차지한다는 점에 주목했다. 모든 가중치가 똑같이 중요하지 않아서, 입력 활성화 분포를 기준으로 상위 0.1~1% 채널만 보호해도 양자화 오차가 크게 줄어든다. 하드웨어 처리가 까다로운 혼합 정밀도 대신 중요 채널에 미리 척도를 곱해 오차를 낮추었다. 여기에 4비트 추론 엔진 TinyChat을 더해 FP16 대비 3배 넘는 속도를 냈다.


이렇게 가중치를 4비트 안팎으로 줄인 추론 구조는 스마트폰 앱을 넘어 웹 브라우저 안으로도 옮겨 갔다. 브라우저 추론 엔진인 WebLLM은 별도 프로그램을 설치하지 않고 웹 주소만 열어도 사용자 기기에서 언어 모델을 직접 실행한다. 웹 화면이 멈추지 않도록 무거운 연산은 백그라운드 스레드인 Web Worker 안의 `MLCEngine`에 맡기고 메시지 전달로만 통신한다. 그래픽칩 제조사마다 커널을 따로 짜지 않고 브라우저의 WebGPU API로 GPU 연산을 실행한다. 페이지 단위 KV 캐시 순서 관리나 문법 제약 생성 같은 CPU 작업은 C++ 코드를 WebAssembly로 컴파일해 처리한다. Apple MacBook Pro M3 Max 실험에서 WebLLM은 38억 매개변수인 4비트 Phi-3.5-mini 모델을 초당 71.1토큰으로 실행했다. 같은 기기에서 초당 89.3토큰을 낸 네이티브 엔진 MLC-LLM 대비 약 80%의 생성 처리량을 유지한다.


다른 모바일 프레임워크 문서를 함께 읽어 보니, 도구 이름만 다를 뿐 백엔드에 맞춰 양자화와 연산 장치를 고르는 구조는 한결같았다. PyTorch 기반 온디바이스 프레임워크인 ExecuTorch도 내보내기 전에 실행 백엔드와 호환되는 양자화 설정을 맞춘다. CPU용 XNNPACK 백엔드에 언어 모델을 맞출 때는 선형 계층 가중치를 묶음이나 축 단위 4비트 정수로 줄이고 활성화 값은 8비트로 동적 양자화한다. 여기에 Vulkan과 WebGPU는 물론 Qualcomm이나 MediaTek 같은 모바일 칩 전용 백엔드도 함께 지원한다. Apple의 Core ML 역시 CPU와 GPU, Neural Engine 중 실행 장치를 고르는 정책과 상태 버퍼를 다루는 `MLState`를 제공한다. 결국 어느 플랫폼에서든 가중치를 정수로 줄여 메모리 대역폭을 아끼고 기기 안의 가속기로 연산을 넘기는 원리가 기본 바탕이 된다.


## 결론


휴대폰 안에서 언어 모델을 돌릴 때 가중치 양자화는 반올림 오차를 감수하고 가중치 크기를 줄여 기기 메모리에 맞춘다. 이어 모바일 런타임은 묶음 모델 파일을 읽어 기기의 연산 백엔드에서 행렬 계산을 실행한다. 모바일 환경에서는 초기 모델 로딩에 최대 10초가 걸릴 수 있어 백그라운드 호출과 `cacheDir` 지정이 필요하다. 또한 GPU 백엔드는 병렬 계산이 가능한 프롬프트 처리를 크게 앞당기지만 가중치를 매번 읽는 토큰 생성은 조금만 높인다.


온디바이스 의료 질의응답 앱 MedEdge는 대용량 모델 파일을 설치 파일에 넣지 않고 두 가지 빌드 방식으로 준비한다. 인터넷 권한 없이 ADB로 배치하는 `offline` 빌드와 첫 실행 시 내려받아 SHA-256을 검사하는 `bootstrap` 빌드다. 추론 단계에서는 `LiteRtGemmaEngine`이 `Backend.CPU()`와 `cacheDir`를 설정해 엔진을 호출한다. 이때 요청마다 `Engine`을 새로 열어 초기화한 뒤 답변이 끝나면 곧바로 닫아 자원을 정리한다. 다만 `.litertlm` 파일의 내부 양자화 비트 수와 매개변수 수, 공식 측정표의 문맥 길이와 메모리 측정 방법은 문서에 나와 있지 않다. 모바일 온디바이스 추론을 설계할 때는 모델 크기만 보지 않고 배포 방식과 연산 장치 특성, 엔진 수명 관리까지 함께 따져야 한다.


## 함께 읽기


언어 모델의 기본 구조와 추론 지표, 그리고 MedEdge 앱의 후속 구현과 측정 글을 함께 볼 수 있다.


먼저 읽을 글: [언어 모델을 받았는데 토크나이저가 빠졌다면](https://blog.namuori.net/posts/tech-k13/), [언어 모델의 첫 토큰은 왜 늦게 나올까?](https://blog.namuori.net/posts/tech-k14/), [BitNet의 가중치 세 값은 실제로 몇 비트를 쓸까](https://blog.namuori.net/posts/tech-05-04/)


이어 읽을 글: [MedEdge가 기기 안에서 의료 문답을 찾아 답변에 출처를 붙이는 법](https://blog.namuori.net/posts/mededge-evidence-traceable-design/), [MedEdge의 응답 시간에는 모델 초기화도 들어간다](https://blog.namuori.net/posts/tech-05-02/), [MedEdge 의료 RAG는 앱에서 LiteRT-LM, 평가에서 Ollama를 쓴다](https://blog.namuori.net/posts/mededge-ondevice-rag-boundaries/)


## 참고

- [LiteRT-LM 저장소](https://github.com/google-ai-edge/LiteRT-LM): Google의 온디바이스 거대언어모델 추론 프레임워크 공개 저장소
- [LiteRT-LM Gemma 4 모델 문서](https://developers.google.com/edge/litert-lm/models/gemma-4): Gemma 4 E2B와 E4B의 모델 파일 크기 및 기기별 추론 속도 측정표
- [LiteRT-LM Kotlin 시작 문서](https://github.com/google-ai-edge/LiteRT-LM/blob/main/docs/api/kotlin/getting_started.md): Android 환경의 엔진 설정, 초기화, 캐시 경로 및 대화 호출 안내
- [MedEdge LiteRtGemmaEngine.kt](https://github.com/NAMUORI00/ondevice-medical-rag/blob/41126bd3c4f22a5b18a45b9f913f01279f31dacc/android/MedEdgeRag/app/src/main/java/com/mededge/rag/LiteRtGemmaEngine.kt): MedEdge 앱의 LiteRT-LM 엔진 초기화와 메시지 생성 호출 코드
- [MedEdge app/build.gradle.kts](https://github.com/NAMUORI00/ondevice-medical-rag/blob/41126bd3c4f22a5b18a45b9f913f01279f31dacc/android/MedEdgeRag/app/build.gradle.kts): LiteRT-LM Android 라이브러리 버전과 offline 및 bootstrap 배포 설정
- [AWQ: Activation-aware Weight Quantization for LLM Compression and Acceleration](https://arxiv.org/abs/2306.00978)
- [WebLLM: A High-Performance In-Browser LLM Inference Engine](https://arxiv.org/abs/2412.15803)
- [Quantization — ExecuTorch 1.5 documentation](https://docs.pytorch.org/executorch/stable/backends/xnnpack/xnnpack-quantization.html)
- [Core ML | Apple Developer Documentation](https://developer.apple.com/documentation/coreml)
