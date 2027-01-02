---
title: "스마트팜에서 제어 명령의 실행과 온도 변화를 따로 기록하는 이유"
date: 2026-09-08
draft: false
slug: "tech-s11"
categories:
  - "웹 프로그래밍"
subcategories:
  - "비동기 처리"
tags:
  - "workflow"
summary: "제안, 승인, 실행, 결과 확인을 상태 하나로만 두면 중간에 멈춘 지점을 알기 어렵다. 스마트팜 설비 제어와 외부 코드 리뷰 사례로 네 단계를 나누어 기록하고 실제 결과까지 검증하는 구조를 다룬다."
cover: ""
canonical: ""
comments: false
notion_id: "3dcdcd44-779f-819b-b06c-cf2af046d772"
generated_by: "notion"
---
온실 냉각 출력을 70%로 올리자는 제안이 나왔다고 하자. 운영자가 승인하면 그 명령이 설비에 닿았는지, 온도도 내려갔는지 차례로 봐야 한다. 이 과정을 상태 값 하나로만 관리하면 운영자가 허용한 상태, 설비에 명령이 들어간 상태, 이후 온도 변화가 확인된 상태를 구분하기 어렵다. 제안, 승인, 실행, 결과 확인을 별도 상태로 나누어 기록하면 중간 단계에서 멈춘 상황을 정확히 나타낼 수 있다. 운영자가 승인했지만 아직 명령이 실행되지 않은 경우와, 명령은 적용됐지만 온도가 회복되지 않은 경우를 서로 다른 상태로 남길 수 있기 때문이다.


![제안, 운영자 승인, 시뮬레이터 적용, 온도 회복 확인의 4단계 흐름과 승인 후 미실행, 적용 후 미회복 상태를 보여 주는 도식](/images/notion/tech-s11/image-1.png)


그림 1. 제안부터 온도 회복 확인까지 이어지는 네 단계 흐름과 승인 후 미실행, 적용 후 미회복 상태


이처럼 단계를 나누는 구조는 목적이 서로 다른 두 저장소의 코드에서 공통으로 나타난다. 스마트팜 운영 시스템인 `smartfarm` 저장소의 FarmOps MCP 서비스는 장치 제어 상태를 단계별로 기록한다. 이 서비스는 실제 설비 대신 장치 동작을 가상으로 흉내 내는 **시뮬레이터** 경로를 대상으로 삼는다. Codex Desktop용 플러그인인 `cross-review-bridge`도 외부 AI에게 코드 리뷰를 요청하고 반영하는 흐름을 단계별로 분리한다. 다루는 대상은 달라도 두 코드는 모두 각 단계의 결과를 따로 정의하고 다음 단계로 연결한다.


## 장치 제어의 단계별 상태 분리


FarmOps MCP는 `smartfarm` 저장소에서 장치 조정안을 관리하는 내부 서비스다. 조정안 하나가 만들어져 결과가 확인되기까지의 전 과정은 `ControlProposal` 자료형에 담긴다. 외부 요청을 받는 주소인 **API 엔드포인트**도 생성, 승인, 거부 단계별로 나뉘어 있다.


```python
# services/farm-mcp/app/main.py (엔드포인트 요약)
@app.post("/v1/control/proposals")          # 조정안 생성
def propose_control(...): ...

@app.post("/v1/control/proposals/{id}/approve")  # 승인
async def approve_control(...): ...

@app.post("/v1/control/proposals/{id}/reject")   # 거부
def reject_control(...): ...
```


조정안 생성과 승인이 별도 API 호출로 나뉘어 있으므로 두 호출 사이에는 시간 간격이 생긴다. 운영자가 제안을 검토하는 사이에 센서 상태가 바뀔 수도 있고, 다른 조정안이 먼저 실행될 수도 있다. 또한 각 호출마다 결정 내역을 남기는 **감사 이벤트**(`AuditEvent`)를 기록한다. 덕분에 어느 시점에 누가 어떤 결정을 내렸는지 사후에 추적할 수 있다.


화면에서 쓰는 프론트엔드 타입 정의를 보면 단계별 상태 분리가 더 분명하게 드러난다. `ApiProposal`은 승인 상태와 실행 상태, 검증 상태를 독립된 세 필드로 나누어 가진다.


```typescript
// apps/web/src/api.ts — ApiProposal (필드 요약)
status: 'pending_approval' | 'approved' | 'rejected' | 'failed'
execution: {
  status: 'not_executed' | 'applied_to_simulator' | 'failed'
  executed_at?: string | null
}
verification?: {
  status?: 'verified' | 'mismatch' | 'unavailable'
  outcome?: 'device_applied' | 'recovery_pending' | 'resolved' | 'unrecovered'
} | null
```


여기서 `status`는 운영자의 승인 여부를 나타내고, `execution.status`는 시뮬레이터에 명령이 적용되었는지를 뜻한다. `verification`은 명령 적용 상태나 이후의 문제 회복 여부를 담는다. 다만 타입에 검증 필드가 있다고 해서 실제 환경에서 상태 개선까지 측정했다는 뜻은 아니다.


세 필드가 독립되어 있으면 `approved`, `not_executed`, 검증 없음(`null`)을 묶어 승인 후 미실행 상태를 바로 나타낼 수 있다. 또한 `approved`, `applied_to_simulator`, `unrecovered`를 조합하면 시뮬레이터 적용 후 미회복 상태도 자연스럽게 표현한다. 만약 정해진 값 목록에서 하나만 고르는 **열거형**(enum) 하나로 이 상태를 모두 관리하려 했다면, 단계별 조합을 일일이 나열해야 했을 것이다.


![조정안 생성부터 승인 대기, 시뮬레이터 적용 요청, 결과 확인을 거쳐 해결됨 또는 후속 조치 필요로 이어지는 상태 전이도](/images/notion/tech-s11/image-2.png)


그림 2. 조정안 생성부터 승인 대기, 시뮬레이터 적용, 결과 확인을 거쳐 해결 여부로 이어지는 상태 전이


## 승인 시점의 검사와 실행 결과 대조


상태를 단계별로 나누어 기록하더라도, 조정안이 생성된 뒤 실제로 실행되기까지 시간이 흐르면 환경이나 통신 상태가 달라질 수 있다. 예를 들어 뿌리 주변 온도인 근권 온도 28°C를 근거로 조정안을 만들었는데, 운영자가 확인하는 동안 온도가 정상 범위로 돌아오는 경우가 있다.


조정안 생성 시점에는 `smartfarm` 아키텍처 문서의 규칙에 따라 활성 경보와 조정 방향이 일치할 때만 실행안을 만든다. 장애 해결 요청인데 해당 경보가 이미 해소되었거나 반대 방향의 조정이라면 실행안을 생성하지 않으며, 모호한 요청도 차단한다.


조정안 생성 뒤 승인 직전에 센서 상태를 다시 검사하는지도 따져 봐야 하지만, 논문용 재검증 모듈이 제품 승인 경로에 그대로 연결되어 있다고 단정하기는 어렵다. 대신 FarmOps의 `approve_control`은 승인 요청자의 역할과 제안 상태를 먼저 검사한다. 이미 실행 결과가 있으면 그대로 돌려주고, 아직 실행되지 않았을 때만 승인한 뒤 별도 실행 경로를 호출한다.


실행 경로를 호출한 뒤 응답이 사라지는 상황은 `_execute_with_reconciliation`이 제한된 횟수의 재요청으로 처리한다. 이어서 `_validate_execution`은 돌아온 실행 결과의 제안 ID, 농장, 행동, 구역이 승인한 내용과 일치하는지 검사한다. 요청과 응답의 짝을 맞추는 **상관 ID**(Correlation ID), `simulated_only` 여부, 실행 ID도 이때 함께 점검한다. 상관 ID를 대조하고 중복 요청을 걸러 내려면 FarmOps의 기존 실행 기록과 대상 서비스의 제안별 처리 규칙을 함께 봐야 한다.


![approve_control에서 _execute_with_reconciliation을 거쳐 _validate_execution으로 제안 ID, 상관 ID, simulated_only 등을 검사하는 흐름](/images/notion/tech-s11/image-3.png)


그림 3. FarmOps 승인 경로에서 제한된 재요청 뒤 실행 결과의 식별자와 속성을 대조하는 흐름


## 명령 적용과 문제 회복의 구분


승인과 실행 결과 대조를 거쳐 시뮬레이터가 냉각 출력을 70%로 바꿨더라도, 목표 설정값이 바뀐 것과 온도가 정상 범위로 회복된 것은 서로 다른 결과다. 따라서 명령의 적용과 이후 회복 관측도 나누어 기록해야 한다.


프론트엔드 타입에는 시뮬레이터에 명령이 적용된 상태(`device_applied`)와 적용 대기 상태(`device_pending`)가 정의되어 있다. 이후 회복을 기다리거나 확인한 상태(`recovery_pending`, `resolved`)도 별도 값으로 구분해 화면에 나누어 표시할 수 있다.


정상 회복으로 이어지지 않은 경우에는 `unrecovered`, `mismatch`, `unavailable` 같은 상태 값을 쓴다. 검증 불가(`unavailable`)는 회복 여부를 판단할 관측 데이터 자체가 없는 경우다. 미복귀(`unrecovered`)는 데이터를 관측했지만 회복 조건을 충족하지 못한 경우를 뜻한다. 다만 코드에 타입이 선언되어 있다고 해서 각 상태 전환이 실제로 일어났다거나 정해진 시간 안에 문제가 회복된다고 볼 수는 없다. 실제 기록에서도 이 상태 전이가 그대로 나타나는지는 따로 살펴봐야 한다.


![device_applied와 recovery_pending 이후 관측 결과에 따라 resolved, unrecovered, unavailable로 분기하는 다이어그램](/images/notion/tech-s11/image-4.png)


그림 4. 시뮬레이터 명령 적용 뒤 관측 데이터 유무와 회복 조건 충족 여부에 따라 갈리는 검증 결과


## 외부 코드 리뷰의 단계별 검증 구조


Codex Desktop용 코드 리뷰 플러그인인 `cross-review-bridge`도 제안, 승인, 실행, 결과 확인을 나누는 구조를 따른다. 이 플러그인은 로컬에서 만든 리뷰 요약을 외부 리뷰어인 ChatGPT 웹에 보내기 전에 사용자 승인을 거치도록 설계되어 있다.


작업 지침에 적힌 흐름을 따라가 보면 장치 제어와 같은 네 단계 구분이 나타난다. 첫 단계인 로컬 컨텍스트 수집에서는 내 컴퓨터의 프로젝트 상태를 읽어 리뷰 요약을 만드는데, 이는 제안 생성에 해당한다. 두 번째 전송 승인 단계는 보낼 내용과 목적지를 요약해 사용자에게 승인을 요청하는 관문이 된다. 세 번째 외부 제출 단계에서는 승인된 내용을 브라우저로 보내고 응답을 받아 실행을 마친다. 네 번째 피드백 분류 단계에서는 돌아온 외부 응답을 검토해 결과를 가린다. 이때 응답을 반영(`apply`), 검토(`consider`), 거부(`reject`), 사용자 결정 필요(`needs user decision`) 넷으로 나눈다.


장치 제어에서 명령이 적용됐다고 문제가 해결된 것으로 단정하지 않듯, 코드 리뷰에서도 외부 응답을 받았다고 바로 코드에 반영하지 않는다. `external-feedback-integrator` 스킬 지침은 외부 피드백을 참고 의견으로 다룬다. 로컬 파일과 테스트에 대조해 검증된 항목만 반영하도록 원칙을 정해 두었다.


장치 명령 이후 센서 관측으로 회복을 확인하는 일과 외부 리뷰 의견을 로컬 코드와 테스트에 대조하는 일은 검증 대상과 판단 기준이 다르다. 하지만 사람의 승인을 거쳐 실행하고, 실행 성공 여부와 별개로 그 결과를 다시 검토한다는 점은 두 저장소가 같다.


![운영자, 시스템, 외부 대상 사이에서 승인 요청, 승인, 명령 전달 및 리뷰 제출, 결과 검증과 보고가 이어지는 시퀀스 다이어그램](/images/notion/tech-s11/image-5.png)


그림 5. 장치 제어와 외부 코드 리뷰에서 운영자, 시스템, 외부 대상이 주고받는 제안, 승인, 실행, 검증 흐름


## HCP Terraform의 실행 단계 구분


요청을 받아들인 일과 실제 작업이 끝난 일을 나누어 기록하는 규칙은 웹 표준과 클라우드 플랫폼에서도 기본 구조로 쓰인다. HTTP 표준인 RFC 9110의 `202 Accepted` 코드는 서버가 요청을 접수했지만 실제 처리는 아직 끝나지 않은 상태를 뜻한다. 컨테이너 운영 플랫폼인 Kubernetes도 거의 모든 객체에 원하는 상태를 적는 `spec`과 객체의 현재 상태인 `status`를 따로 둔다. 실행 중인 인스턴스에 장애가 생겨 두 상태가 어긋나면 시스템이 그 차이를 감지해 새 인스턴스를 띄우는 식으로 상태를 맞춘다.


클라우드 자원을 코드로 배포하는 HCP Terraform에서는 제안, 승인, 실행 흐름이 실행 상태 값으로 분명하게 나뉜다. 먼저 계획 단계의 `Planning` 상태에서 `terraform plan`을 실행해 앞으로 바뀔 인프라 내역을 계산한다. 변경 내역이 있고 자동 적용할 수 없으면 정책 검사 여부에 따라 `Needs Confirmation`이나 `Policy Checked` 상태에서 잠시 멈춘다. 적용 권한을 가진 사용자가 승인해야 적용 단계로 넘어가며, 거부하면 폐기(`Discarded`) 상태로 끝난다. 승인 뒤 변경 사항 반영이 성공하면 `Applied`, 도중에 실패하면 `Apply Errored` 상태가 기록된다.


변경 적용이 `Applied`로 끝난 뒤에도 상태 평가 기능을 켜 두면 실제 인프라가 설정 조건을 유지하는지 주기적으로 다시 점검할 수 있다. 드리프트 감지 기능은 실제 인프라가 설정과 달라졌는지 살피고, 연속 검증 기능은 배포 뒤에도 사용자 정의 조건이 유지되는지 검사한다. 연속 검증의 점검 요약은 통과(`passed`), 실패(`failed`), 알 수 없음(`unknown`) 수를 나누어 보여 준다. 예를 들어 `check` 블록에 응답 코드 `200` 조건을 걸어 두면, 배포한 웹사이트가 다른 상태 코드를 반환할 때 실패로 기록하고 경고를 보낼 수 있다. 통과, 실패, 알 수 없음을 가르는 구분은 FarmOps가 `resolved`, `unrecovered`, `unavailable`을 나눈 이유와 통한다. 온실 설비든 클라우드 서버든 명령 전달과 환경 변화 사이에 시차가 있으면 적용 완료와 정상 동작을 다른 상태로 남겨야 한다.


## 이전 명령의 결과를 기다리는 동안


FarmOps MCP와 `cross-review-bridge`는 모두 제안, 승인, 실행, 결과 확인을 별도 상태로 나누어 관리한다. 단계를 분리해 기록하면 승인 후 미실행이나 명령 적용 후 미회복 같은 중간 상태를 정확히 드러낼 수 있다. 실행 뒤에도 식별자와 상관 ID를 대조하거나 관측 데이터를 살피고 로컬 테스트를 거쳐, 명령이 전달된 일과 실제 목표가 달성된 일을 구분한다.


다만 승인 직전의 센서 상태 재검증이 제품 경로에 연결됐는지, 프론트엔드의 회복 상태 전이가 실제 기록에 어떻게 남는지는 더 살펴봐야 한다. 아직은 조정안 하나와 리뷰 요청 하나가 처리되는 단일 흐름만 따라가 보았다. 이전 조정안의 회복 확인이 끝나기 전에 같은 장치로 새 조정안이 들어올 때, 실행 순서와 충돌을 상태 기록에 어떻게 담을지는 다음 과제로 남겨 둔다.


---


**참고**

- [cross-review-bridge 리뷰 작업 지침](https://github.com/NAMUORI00/cross-review-bridge/blob/e0e20ea26d0c8eeb67fd3bffcf6d0422d97a2ef6/skills/cross-review-bridge/SKILL.md): 브라우저 기반 리뷰 승인 워크플로
- [external-feedback-integrator 리뷰 작업 지침](https://github.com/NAMUORI00/cross-review-bridge/blob/e0e20ea26d0c8eeb67fd3bffcf6d0422d97a2ef6/skills/external-feedback-integrator/SKILL.md): 외부 피드백 분류 및 적용 정책
- smartfarm FarmOps MCP 제안과 승인 요청 처리 (저장소 접근 권한 필요): 제안, 승인, 감사 API
- smartfarm 아키텍처 문서 (저장소 접근 권한 필요): 제어 경계와 검증 흐름

## 함께 읽기


먼저 읽을 글: [SQL로 마지막 재고가 두 번 팔리는 문제 막기](https://blog.namuori.net/posts/tech-k10/), [HTTP 401과 403, 로그인과 권한을 나눠 읽기](https://blog.namuori.net/posts/tech-k24/)


이어 읽을 글: [스마트팜 시뮬레이터는 냉각 명령의 승인과 실행을 따로 기록한다](https://blog.namuori.net/posts/tech-03-02/), [코드 리뷰를 부탁할 때 ZIP에 담는 파일들](https://blog.namuori.net/posts/tech-07-04/)


## 참고

- [RFC 9110 - HTTP Semantics](https://httpwg.org/specs/rfc9110.html)
- [Objects In Kubernetes](https://kubernetes.io/docs/concepts/overview/working-with-objects/)
- [Run states and stages in HCP Terraform - HashiCorp Developer](https://developer.hashicorp.com/terraform/cloud-docs/workspaces/run/states)
- [Health assessments in HCP Terraform - HashiCorp Developer](https://developer.hashicorp.com/terraform/cloud-docs/workspaces/health)
