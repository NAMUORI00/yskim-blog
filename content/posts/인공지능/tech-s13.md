---
title: "언어 모델의 답변과 서버 오류 때 나오는 대체 문구 구별하기"
date: 2026-06-01
draft: false
slug: "tech-s13"
categories:
  - "인공지능"
subcategories:
  - "언어 모델 추론"
tags:
  - "workflow"
summary: "질의응답 프로그램이 답변을 내놓아도 서버 오류로 템플릿 문장이 대신 나갔을 수 있다. 서버 생존과 모델 준비가 어떻게 다른지, 또 평가 기록에서 언어 모델 추론과 대체 응답을 어떻게 구분하는지 설명한다."
cover: ""
canonical: ""
comments: false
notion_id: "3dcdcd44-779f-8179-b8d5-effa80d09752"
generated_by: "notion"
math: true
---
질의응답 프로그램이 화면에 답변을 띄웠다고 해서 그 문장을 항상 인공지능이 새로 작성한 것은 아니다. 문맥에 맞게 문장을 만들어 내는 **언어 모델**(LLM)은 학습된 모델에 입력을 넣어 답을 계산하는 **추론** 과정을 거친다. 이때 추론 서버가 꺼져 있거나 응답 시간이 초과되면, 프로그램은 미리 정해 둔 양식인 템플릿에 검색 결과만 채운 **대체 응답**을 대신 돌려주기도 한다. 겉으로 보이는 답변 문자열만으로는 언어 모델이 실제로 추론을 수행했는지 알기 어렵다.


추론을 시작하기 전에도 서버 프로그램이 켜져 있다는 응답과 모델이 메모리에 올라와 바로 답을 만들 수 있는 상태는 서로 다르다. 온디바이스 의료 질의응답(`kiit26-mededge-rag`)과 스마트팜 추론 서버(`smartfarm-llm-inference`) 코드를 함께 읽었다. 서버 생존부터 모델 준비, 답변 생성, 대체 응답, 평가 기록까지 각 단계의 상태는 코드에서 뚜렷하게 갈린다.


## 서버 응답과 모델 준비 상태의 차이


언어 모델에 추론을 요청하는 첫 단계는 추론 서버가 요청을 받을 수 있는 상태인지 확인하는 일이다. `kiit26-mededge-rag`의 `OllamaClient`는 답변을 요청하기 전에 `available()` 메서드로 서버 상태를 먼저 검사한다. 이 메서드는 서버가 요청을 받는 통로 주소인 **엔드포인트**(endpoint) 가운데 `/api/tags`로 GET 요청을 보낸다. 3초 안에 정상 응답을 뜻하는 HTTP 상태 코드 200이 돌아오면 `True`를 반환한다.


```python
def available(self) -> bool:
    try:
        with urllib.request.urlopen(
            self._request("/api/tags", method="GET"), timeout=3
        ) as response:
            return response.status == 200
    except (OSError, urllib.error.URLError):
        return False
```


Ollama 서버에서 `/api/tags`는 설치된 모델 목록을 돌려주는 엔드포인트다. 그런데 위 코드는 응답의 HTTP 상태 코드가 200인지만 본다. 응답 본문에 어떤 모델 목록이 들어 있는지나 지금 호출할 모델이 서버에 있는지는 보지 않는다. 그 모델이 메모리에 올라와 바로 추론할 수 있는 상태인지도 이 검사만으로는 알 수 없다. 결국 `available()`이 `True`를 반환했다는 것은 서버 프로세스가 요청을 받을 수 있다는 뜻이지, 모델 준비가 끝났다는 뜻은 아니다.


반면 `smartfarm-llm-inference`의 모델 서버 관리 스크립트는 다른 엔드포인트를 쓴다. 이 스크립트의 `health` 명령은 `curl -sS http://localhost:${PORT}/health`를 호출한다. `llama.cpp` 서버의 `/health` 엔드포인트는 모델 로딩이 끝난 뒤에야 정상 응답을 돌려주므로 서버 생존보다 모델 준비 상태를 살피는 데 가깝다.


다만 이 스크립트는 `curl` 명령 뒤에 `|| true`가 붙어 있고, HTTP 오류가 나도 실패로 처리하는 옵션이 빠져 있다. 그래서 스크립트의 종료 코드 0만 보고는 모델이 준비되었다고 단정할 수 없고, 실제 응답 상태와 본문을 직접 봐야 한다.


![OllamaClient의 /api/tags 호출과 llama.cpp 관리 스크립트의 /health 호출이 확인하는 상태 범위를 비교한 도식](/images/notion/tech-s13/image-1.png)


그림 1. OllamaClient의 /api/tags 호출과 llama.cpp 스크립트의 /health 호출이 확인하는 상태 범위 비교


## 언어 모델의 답변 생성 조건


서버 상태 확인을 통과한 뒤 실제로 답변을 만드는 흐름은 `answer_question()` 함수에 구현되어 있다.


```python
def answer_question(question, hits, use_llm=True):
    if use_llm:
        client = OllamaClient()
        if client.available():
            try:
                return _with_disclaimer(
                    client.chat(system_prompt(), build_prompt(question, hits))
                )
            except (OSError, urllib.error.URLError, TimeoutError,
                    json.JSONDecodeError):
                pass
    return template_answer(question, hits)
```


언어 모델이 생성한 답변이 반환되려면 세 가지 조건을 차례로 통과해야 한다. 우선 `use_llm=True`로 설정되어 있고 `client.available()` 검사가 `True`를 반환해야 한다. 그다음 실제 생성 요청인 `client.chat()` 호출이 지정된 예외 없이 끝나야 답변이 반환된다. `chat()` 메서드는 모델에게 역할과 질문, 참고 근거를 적어 전달하는 입력문인 **프롬프트**(prompt)를 서버로 보낸다. `/api/chat` 엔드포인트에 모델 이름과 시스템 프롬프트, 검색 결과를 묶은 사용자 프롬프트를 JSON으로 보내고 응답에서 `message.content`를 꺼낸다.


이 정상 경로를 통과했다는 사실이 보장하는 범위도 분명히 구분해야 한다. 코드가 보장하는 것은 검색된 근거(`hits`)를 넣은 프롬프트를 서버로 보냈고 예외 없이 응답을 받았다는 것까지다. `chat()` 메서드는 응답에 `content`가 없을 때 빈 문자열을 반환하므로 예외 없이 끝났다고 해서 본문이 항상 유효한 것은 아니다. 또한 모델이 프롬프트에 담긴 검색 근거를 실제로 반영해 답했는지는 생성된 문장과 원문 근거를 대조해 따로 검증해야 한다.


## 예외 처리와 템플릿 대체 응답


세 가지 생성 조건 가운데 하나라도 통과하지 못하면 실행 흐름은 대체 응답 함수인 `template_answer()`로 넘어간다. 처음부터 `use_llm`이 꺼져 있거나 `available()` 검사가 실패한 경우에만 대체 응답이 쓰이는 것은 아니다. `client.chat()` 호출 중 네트워크 오류나 시간 초과, JSON 해석 오류가 생길 때도 예외를 잡아 대체 응답으로 넘긴다. 코드가 잡는 예외는 `OSError`, `urllib.error.URLError`, `TimeoutError`, `json.JSONDecodeError` 네 가지다. 다만 모든 예외를 다 잡지는 않으므로, 응답 JSON 구조가 예상과 달라 다른 예외가 나는 경우까지 이 분기에서 걸러지지는 않는다.


![answer_question 함수에서 use_llm과 available 검사 및 chat 호출 예외 여부에 따라 LLM 답변과 템플릿 응답으로 나뉘는 흐름도](/images/notion/tech-s13/image-2.png)


그림 2. answer_question 함수에서 모델 사용 설정과 상태 확인, 예외 여부에 따라 모델 답변과 템플릿 응답으로 나뉘는 흐름


대체 경로인 `template_answer()`는 모델 추론 없이 검색 결과만으로 응답 문자열을 조립한다.


```python
def template_answer(question, hits):
    if not hits:
        return _with_disclaimer(
            "검색된 근거가 부족하여 답변을 생성할 수 없습니다."
        )
    lines = [f"질문: {question}", "", "검색된 근거를 바탕으로 보면:"]
    for hit in hits:
        record = hit.record
        lines.append(
            f"- {record.answer} "
            f"(근거: {record.qa_id}, {record.domain}, score={hit.score:.3f})"
        )
    return _with_disclaimer("\n".join(lines))
```


검색된 결과가 없으면 근거가 부족하다는 안내문을 돌려준다. 검색 결과가 있으면 각 문서에 저장된 원문 답변(`record.answer`)을 목록 형태로 차례로 나열한다. 각 항목 뒤에는 문서 식별자(`record.qa_id`), 도메인(`record.domain`), 검색 점수(`hit.score`)가 근거로 붙는다. 언어 모델이 여러 근거를 종합해 새 문장을 작성하는 경로와 출력 형태 자체가 다르므로, 답변 품질을 평가할 때 두 경로의 결과를 섞어 읽으면 안 된다.


그런데 `answer_question()`은 안내 문구를 덧붙인 최종 문자열만 반환할 뿐, 어느 경로에서 답변이 만들어졌는지 알려 주는 필드를 따로 돌려주지 않는다. 실제 사용자 화면에서 언어 모델 답변과 템플릿 응답을 구분해 보여 주는지는 화면 코드까지 함께 봐야 알 수 있다.


![검색 결과 hits가 LLM 프롬프트 생성 경로와 템플릿 나열 경로를 거쳐 경로 필드 없는 단일 답변 문자열로 반환되는 구조도](/images/notion/tech-s13/image-3.png)


그림 3. 검색 결과가 언어 모델 생성 경로와 템플릿 조립 경로를 거쳐 경로 필드 없는 단일 답변 문자열로 반환되는 구조


## 벤치마크 기록의 실행 경로 구분


`answer_question()`과 달리 여러 조건에서 응답을 비교해 기록하는 **벤치마크**(benchmark) 평가 코드는 실행 경로를 별도 필드로 남긴다. 답변 평가 모듈의 `benchmark_row()` 함수는 각 질문의 응답을 저장할 때 `used_llm` 필드를 함께 기록한다. 평가용 생성 함수인 `generate_answer()`는 내부에서 `client.chat()`이 성공하면 `(answer, True)`를 반환한다. 중간에 실패하거나 언어 모델을 쓰지 않는 설정이면 `(answer, False)`를 돌려준다.


```python
answer, used_llm = generate_answer(question, hits, ...)
return {
    "condition": condition,
    "answer": answer,
    "used_llm": used_llm,
    "latency_ms": elapsed_ms,
    ...
}
```


여기서 `used_llm=False`에는 세 가지 경우가 함께 묶인다. 처음부터 언어 모델을 끈 경우, `available()` 검사에서 떨어진 경우, 생성 요청 중 예외가 발생한 경우다. 따라서 `used_llm` 값만으로는 답변이 템플릿으로 대체되었다는 사실만 알 수 있고, 왜 대체되었는지는 추가 로그가 있어야 확인할 수 있다. 실패 원인을 나누어 집계하려면 세 경우를 분리한 결과 코드가 필요하다.


함께 기록되는 지연 시간(`latency_ms`)으로도 실행 경로를 거꾸로 알아낼 수 없다. 생성 요청이 시간 초과(`TimeoutError`)까지 기다린 뒤에 템플릿을 조립하면, 대체 응답인데도 지연 시간은 길게 기록되기 때문이다. 또한 `benchmark_row()`의 타이머는 `generate_answer()` 호출 구간만 측정하며, 문서 검색은 이 함수에 들어오기 전에 이미 끝난다. 그래서 `latency_ms`는 검색 시간을 뺀 답변 생성과 대체 조립 시간만을 나타낸다.


결국 평가 기록을 읽을 때는 `condition`과 `used_llm`을 나란히 봐야 한다. `condition`은 `llm_only`나 `rag_top3`처럼 실험에서 의도한 비교 조건이고, `used_llm`은 실제로 모델 호출이 성공했는지를 남긴 기록이다. 두 필드를 함께 확인해야 언어 모델을 쓰는 실험 조건에서 서버 오류로 나간 템플릿 응답을 모델 응답으로 잘못 세는 일을 막을 수 있다.


![문서 검색 완료 후 generate_answer 구간만 타이머로 측정하여 condition, used_llm, latency_ms를 기록하는 구조도](/images/notion/tech-s13/image-4.png)


그림 4. benchmark_row 함수에서 문서 검색 뒤 답변 생성 구간만 측정해 실행 경로와 지연 시간을 기록하는 구조


## 서버 실행과 모델 파일 준비의 분리


상태 확인 실패나 생성 예외를 줄이려면 추론 서버가 처음부터 정상 상태로 켜져 있어야 한다. `smartfarm-llm-inference`의 모델 서버 시작 스크립트는 서버 프로세스를 띄우기 전에 두 가지 조건을 순서대로 검사한다.


첫째로 서버 실행 파일인 `llama-server`가 있는지 살핀다. 로컬 빌드 경로(`./llama.cpp/build/bin/llama-server`)를 먼저 찾아보고, 그곳에 없으면 시스템 `PATH`에서 찾는다. 둘째로 모델이 학습한 숫자 값을 담은 가중치 파일이 있는지 살핀다. 환경 변수로 `MODEL_PATH`를 직접 지정하지 않았으면 `./models/` 디렉터리 아래에서 후보 GGUF 파일을 순서대로 찾는다.


```bash
for cand in \
    "./models/Qwen3-4B-Instruct-2507-Q4_K_M.gguf" \
    "./models/Qwen3-4B-Q4_K_M.gguf" \
    "./models/qwen2.5-1.5b-instruct-q4_k_m.gguf"
do
    if [ -f "$cand" ]; then MODEL_PATH="$cand"; break; fi
done
```


로컬 스크립트에서는 이 후보 파일들이 하나도 없으면 서버 프로세스를 시작하지 않는다. 프로그램을 실행 환경째로 묶어 돌리는 컨테이너 환경에서도 실행 이미지와 모델 파일이 분리되어 있다는 점은 같다. 컨테이너 실행 설정은 서버 이미지(`ghcr.io/ggml-org/llama.cpp:server-cuda`)와 호스트 `./models/` 경로의 모델 파일을 따로 다룬다. 따라서 컨테이너 이미지를 내려받았더라도 호스트의 해당 경로에 GGUF 파일이 없으면 컨테이너는 시작 직후 종료된다. 런타임 이미지 설치와 모델 파일 준비를 별도 단계로 다루어야 하는 이유다.


![서버 실행 파일과 GGUF 모델 파일 확인 후 서버 로딩, 준비 상태 응답 확인, 실제 생성 요청, 본문과 근거 확인으로 이어지는 흐름도](/images/notion/tech-s13/image-5.png)


그림 5. 실행 파일과 GGUF 모델 확인부터 서버 로딩, 준비 상태 확인, 추론 요청, 본문 검증까지 이어지는 흐름


## KServe V2 프로토콜의 상태 분리


프로세스가 살아 있는 상태와 요청을 처리할 준비가 끝난 상태를 나누어 다루는 이유는 컨테이너 운영 환경을 보면 분명해진다. 큰 데이터를 메모리에 올리는 프로그램을 준비가 덜 됐다는 이유로 재시작하면 영영 켜지지 못하고, 반대로 준비 전에 요청을 보내면 오류가 나기 때문이다. 쿠버네티스는 컨테이너 상태를 생존 확인(`livenessProbe`)과 준비 확인(`readinessProbe`)으로 나누어 점검한다. 생존 확인에 실패하면 컨테이너를 다시 띄우지만, 준비 확인에 실패하면 컨테이너를 끄지 않고 서비스 연결 대상에서만 잠시 뺀다. 초기 데이터를 읽느라 시작이 느린 컨테이너에는 시작 확인(`startupProbe`)을 따로 두어 로딩 중에 강제로 재시작되는 일을 막는다.


기계학습 서빙 플랫폼인 KServe의 V2 추론 프로토콜은 이 구분을 모델 단위까지 더 세밀하게 쪼개 표준 API로 정했다. 서로 다른 기계학습 프레임워크와 모델 서버에서도 같은 방식으로 상태를 점검하고 추론을 요청하려는 목적이다. 이 규격에서 `GET /v2/health/live`는 추론 서버가 요청을 받아 응답할 수 있는지만 알려 주며 쿠버네티스의 생존 확인에 바로 쓸 수 있다. 반면 `GET /v2/health/ready`는 서버의 모든 모델이 추론할 준비를 마쳤는지를 뜻하며 쿠버네티스의 준비 확인에 쓰인다. 개별 모델 경로인 `GET /v2/models/${MODEL_NAME}/ready`를 호출하면 지금 쓸 특정 모델이 추론 가능한지 따로 물어볼 수 있다. 모델 목록 조회만으로 상태를 가늠하던 구조도 이처럼 모델별 준비 경로를 나누면 서버만 켜진 채 요청이 실패하는 일을 줄일 수 있겠다.


오류가 났을 때 기본값을 대신 돌려주면서 실제 실행 경로를 따로 남기는 방식은 기능 설정 표준인 OpenFeature 명세에서도 쓰인다. OpenFeature의 플래그 평가 호출은 비정상적인 오류가 생겨도 예외를 던지지 않고 호출할 때 넘겨준 기본값을 항상 반환한다. 기본 평가 함수는 결과값만 돌려주어 정상 결과와 오류 대체값을 구별할 수 없으므로, 상세 평가 함수는 결과값과 평가 세부 정보를 묶어 반환한다. 선택 필드인 `reason`에는 정상 규칙 매칭(`TARGETING_MATCH`)이나 기본값 대체(`DEFAULT`), 오류(`ERROR`) 같은 사유를 담을 수 있다. 오류가 난 경우에는 준비 전 호출을 뜻하는 `PROVIDER_NOT_READY`나 데이터 해석 오류 같은 구체적인 오류 코드도 함께 남긴다. 벤치마크 코드의 `used_llm=False`에는 세 가지 원인이 한데 묶여 있었는데, 사유와 오류 코드를 나누는 방식을 평가 기록에 옮겨 볼 만하다.


## 서버가 살아 있어도 대체 답변이 나오는 경우


모델 파일 준비, 서버 프로세스 생존, 모델 로딩 완료, 추론 성공, 템플릿 대체 응답은 모두 서로 다른 단계의 상태다. 서버가 응답한다고 해서 모델이 추론할 준비가 끝난 것은 아니며, 답변 문자열이 반환되었다고 해서 언어 모델이 실제로 문장을 생성한 것도 아니다. 벤치마크 기록에서도 의도한 실험 조건인 `condition`과 실제 모델 호출 성공 여부를 뜻하는 `used_llm`을 함께 봐야 실행 경로를 구분할 수 있다.


다만 이번에는 코드의 분기와 타이머 범위만 읽었고, 실제 실행 시간 측정이나 사용자 화면의 경로 표시 방식은 아직 살피지 않았다. 다음 단계로는 템플릿 응답으로 넘어간 구체적인 원인을 질문 유형과 함께 나누어 기록해 둘 필요가 있다. 그 기록을 서버 상태 로그나 현재 설정된 `OllamaClient.timeout=60.0` 기준과 대조하면 시간 초과가 발생하는 조건을 좁혀 볼 수 있다. 또한 `used_llm=True`로 기록된 응답이 검색 근거를 제대로 반영했는지 검증하려면 충실도(faithfulness) 같은 평가 지표를 연결해 볼 수 있다.


**참고**

- [Ollama API Introduction -- docs.ollama.com](https://docs.ollama.com/api/introduction)
- [kiit26-mededge-rag 답변 생성 처리](https://github.com/NAMUORI00/ondevice-medical-rag/blob/41126bd3c4f22a5b18a45b9f913f01279f31dacc/src/mededge_rag/generation.py)
- [kiit26-mededge-rag 답변 평가 기록](https://github.com/NAMUORI00/ondevice-medical-rag/blob/41126bd3c4f22a5b18a45b9f913f01279f31dacc/src/mededge_rag/evaluation.py)
- [Ollama 모델 목록 API](https://docs.ollama.com/api/tags): 모델 목록 조회의 의미
- [llama.cpp 서버 문서](https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md): 준비 상태와 요청 API
- 모델 서버 관리 스크립트 (저장소 접근 권한 필요): 서버 시작, 상태 확인 스크립트
- 모델 서버 시작 스크립트 (저장소 접근 권한 필요): 서버 시작, 상태 확인 스크립트

## 함께 읽기


먼저 읽을 글: [언어 모델을 받았는데 토크나이저가 빠졌다면](https://blog.namuori.net/posts/tech-k13/), [언어 모델의 첫 토큰은 왜 늦게 나올까?](https://blog.namuori.net/posts/tech-k14/)


이어 읽을 글: [스마트팜 추론 서버의 Docker 설정과 로컬 설정 대조](https://blog.namuori.net/posts/tech-03-04/), [MedEdge 의료 RAG는 앱에서 LiteRT-LM, 평가에서 Ollama를 쓴다](https://blog.namuori.net/posts/mededge-ondevice-rag-boundaries/), [MedEdge의 응답 시간에는 모델 초기화도 들어간다](https://blog.namuori.net/posts/tech-05-02/)


## 참고

- [Liveness, Readiness, and Startup Probes - Kubernetes](https://kubernetes.io/docs/concepts/workloads/pods/probes/)
- [Inference Protocol V2 - KServe](https://kserve.github.io/website/docs/concepts/architecture/data-plane/v2-protocol)
- [Flag Evaluation API - OpenFeature](https://openfeature.dev/specification/sections/flag-evaluation/)
- [Types and Data Structures - OpenFeature](https://openfeature.dev/specification/types)
