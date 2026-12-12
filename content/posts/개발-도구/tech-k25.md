---
title: "git diff와 git blame으로 한 줄의 수정 이력 찾기"
date: 2025-03-30
draft: false
slug: "tech-k25"
categories:
  - "개발 도구"
subcategories:
  - "Git"
tags:
  - "workflow"
summary: "포크 저장소에서 내가 수정한 범위만 골라내려면 최신 원본이 아니라 공통 조상을 기준으로 비교해야 한다. 브랜치와 포크에서 이력이 갈라지는 구조부터 log, diff, blame으로 바뀐 커밋과 파일, 줄을 찾아내는 방법까지 차례로 따라간다."
cover: ""
canonical: ""
comments: false
notion_id: "3dbdcd44-779f-81c6-b007-ec6fbd8dfc68"
generated_by: "notion"
---
원본과 내 저장소의 파일이 다르다. 어느 쪽이 먼저 이 줄을 고쳤을까? 원본에서 코드와 변경 이력을 갈라 온 별도 저장소인 **포크**(fork)에서 작업하다 보면, 내가 직접 고친 범위만 따로 추려 봐야 할 때가 있다. 이때 현재 포크와 최신 원본을 그대로 비교하면, 포크를 만든 뒤 원본에 추가된 변경까지 결과에 섞일 수 있다. 내가 바꾼 부분만 골라내려면 두 저장소가 갈라지기 직전의 지점인 **공통 조상**(common ancestor)을 기준으로 비교해야 한다. 공통 조상과 비교하면 내 쪽 이력에서 바뀐 줄이 보인다. 그 줄을 누가 어떤 커밋에서 바꿨는지는 파일 이력을 더 따라가야 한다.


GitHub에서는 두 브랜치의 차이를 비교한 뒤 변경을 합쳐 달라고 요청할 수 있다.


<figure class="program-screen"><a href="/media/programs/dev-github-fork.webp" aria-label="그림 크게 보기"><img src="/media/programs/dev-github-fork.webp" width="1440" height="306" loading="lazy" decoding="async" alt="서로 다른 두 저장소의 main 브랜치를 선택한 GitHub 비교 화면."></a><figcaption>GitHub 공식 문서의 변경 요청 예시. 왼쪽 base에는 변경을 받을 브랜치를, 오른쪽 head에는 내가 고친 브랜치를 고른다. <a href="https://github.com/github/docs/blob/ae46c6db260490a6b8d738d65a011d901eb8899b/assets/images/help/pull_requests/choose-head-fork-compare-branch.png">GitHub Docs</a> <a rel="license" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a></figcaption></figure>


## 포크와 브랜치의 이력 구조


공통 조상을 기준으로 변경 이력을 비교하려면 먼저 원본과 포크에서 작업 기록이 어떻게 갈라지는지 알아야 한다. Git은 코드를 고친 기록을 **커밋**(commit) 단위로 쌓으며, 원본 저장소에 커밋 두 개가 차례로 있는 상황에서 출발한다.


```plain text
커밋 A: README.md 생성 — "프로젝트 소개"
커밋 B: config.json 추가 — {"port": 3000}
```


이 시점에 포크를 만들면 포크 저장소에 커밋 A와 B가 그대로 복제된다. 포크는 원본과 분리된 별도 저장소이므로, 이후 어느 한쪽에서 새 커밋을 추가해도 다른 쪽 저장소에는 반영되지 않는다. 이 상태에서 포크 저장소를 내 컴퓨터인 로컬에 복제해 설정 파일을 고치는 커밋 C를 하나 추가한다.


```plain text
커밋 C (포크): config.json 수정 — {"port": 8080}
```


한 저장소 안에서 작업 줄기를 나눈 **브랜치**(branch)라면 `main`과 `feature`가 같은 로컬 저장소에 나란히 존재한다. 이때는 `git log main..feature` 한 줄만 실행해도 `feature`에만 있는 커밋 C를 곧바로 볼 수 있다.


반면 포크는 저장소가 분리되어 있어서 로컬에 원본의 원격 주소를 등록하고 이력을 가져와야 같은 방식으로 비교할 수 있다. 원격 주소를 한 번 등록해 두면 이후에도 원본 이력을 반복해서 가져와 비교하기 편하다. 원본 저장소를 포크해 로컬에서 수정한 뒤, 원본에 새 커밋이 있는지 따져 변경을 반영하는 흐름은 아래 그림과 같다.


![원본 저장소에서 포크와 클론을 거쳐 로컬 작업을 수행하고 원본의 새 커밋 유무를 확인해 PR을 보내는 흐름도](/images/notion/tech-k25/image-1.png)


그림 1. 원본 저장소를 포크하고 로컬에 복제해 수정한 뒤 원본의 새 커밋 유무를 따져 PR을 보내는 흐름


## 공통 조상 기준 브랜치 비교


포크와 원본을 비교하는 원리는 한 저장소 안에서 두 브랜치를 비교할 때와 같다. 같은 저장소 안에서는 별도 설정 없이 `git log`와 `git diff`만으로 변경 범위를 찾아낼 수 있다.


```bash
# feature에만 있는 커밋
git log main..feature --oneline

# 공통 조상 기준 변경 파일
git diff main...feature --stat
```


`git log`에 적은 `main..feature`는 `main`에는 없고 `feature`에만 있는 커밋 목록을 보여 준다. 파일 내용의 차이를 볼 때는 `git diff`에 점 세 개(`...`)를 넣어 `main...feature`로 적는다. 이렇게 쓰면 두 브랜치가 갈라진 공통 조상부터 `feature`의 최신 커밋까지 바뀐 내용만 추려 낸다. 뒤에 `--stat` 옵션을 붙이면 파일마다 추가되고 삭제된 줄 수를 요약해 주어 어느 파일에 수정이 몰렸는지 한눈에 알 수 있다.


여기서 공통 조상 B에서 갈라진 뒤 `main`에 새 커밋 D가 생기고 `feature`에 커밋 C가 생긴 상황을 생각해 볼 수 있다. `git diff main..feature`처럼 점 두 개(`..`)를 쓰면 두 브랜치 끝인 커밋 D와 C의 스냅샷을 직접 비교한다. 그 결과 내가 고치지 않은 `main`의 새 커밋 D까지 차이 목록에 함께 섞여 나온다. 반면 `git diff main...feature`처럼 점 세 개(`...`)를 쓰면 공통 조상인 커밋 B와 `feature` 끝인 커밋 C를 비교한다. 따라서 분기 이후 내 브랜치에서 수정한 내용만 골라 보려면 점 두 개가 아니라 점 세 개(`...`)를 써야 한다.


![공통 조상 B에서 갈라진 main의 커밋 D와 feature의 커밋 C 사이에서 점 두 개 diff와 점 세 개 diff의 비교 범위를 나타낸 커밋 그래프](/images/notion/tech-k25/image-2.png)


그림 2. 공통 조상 B에서 갈라진 두 브랜치에서 점 두 개 diff와 점 세 개 diff의 비교 범위 차이


## 원본 원격 등록과 포크 비교


한 저장소 안에서 브랜치를 비교하던 원리는 분리된 포크 저장소에도 그대로 적용할 수 있다. 포크는 GitHub 같은 코드 호스팅 서비스가 저장소 사이의 복제 관계를 관리하는 기능이다. Git 자체는 로컬에 있는 커밋 이력 구조인 커밋 그래프만 알 뿐, 이 저장소가 어느 원본에서 복제되었는지는 기억하지 않는다. 따라서 로컬 저장소에서 원본과 비교하려면 원본 주소를 원격 저장소(보통 `upstream`)로 직접 등록하고 이력을 가져와야 한다.


```bash
git remote add upstream https://github.com/원본/repo.git
git fetch upstream

git log upstream/main..HEAD --oneline
git diff upstream/main...HEAD
```


`git remote add`는 내 로컬 저장소에 원격 주소를 추가하는 설정일 뿐이므로 원본 서버에는 아무 영향을 주지 않는다. 이어서 `git fetch upstream`을 실행하면 원본의 커밋 이력이 로컬의 `upstream/main` 참조로 내려온다. 이제 로컬 저장소 안에 원본 이력(`upstream/main`)과 현재 내 작업 이력(`HEAD`)이 나란히 모인다. 이 상태에서 `git log`와 점 세 개 `git diff`로 내가 바꾼 부분만 추려 내는 과정은 아래 그림과 같다.


![원본 원격과 포크 원격에서 로컬 저장소로 이력을 가져와 log 비교와 공통 조상 기준 diff로 변경분을 추출하는 흐름도](/images/notion/tech-k25/image-3.png)


그림 3. 원본과 포크 원격 저장소의 이력을 로컬로 가져와 log와 공통 조상 기준 diff로 변경분을 추려 내는 흐름


## 파일과 줄 단위 변경 출처 추적


저장소 전체에서 바뀐 파일을 추려 낸 뒤, 특정 파일의 각 줄이 어느 커밋에서 고쳐졌는지 좁혀 보려면 `git blame`을 쓴다.


```bash
git blame config.json
```


`git blame`의 기본 출력은 파일의 각 줄을 가장 마지막에 고친 커밋과 작성자 정보를 보여 준다. 다만 마지막 수정자가 그 줄의 최초 작성자나 주요 기여자와 항상 같지는 않다. 코드를 다른 곳에서 옮기거나 복사했을 때, 또는 들여쓰기 같은 서식만 바꿨을 때도 마지막 수정 커밋이 덮어써지기 때문이다. 따라서 마지막 작성자 메타데이터만 보고 코드의 원래 출처나 소유권을 단정할 수는 없다.


이럴 때는 `git blame`의 코드 이동이나 복사 추적 옵션을 함께 쓰는 편이 정확하다. 또는 `git log -p -- config.json` 명령으로 파일 하나의 전체 변경 이력을 직접 펼쳐 볼 수도 있다. `git log -p`에 파일 경로를 넣으면 그 파일을 고친 모든 커밋과 변경 내용이 시간순으로 나와 변화 과정을 처음부터 따라갈 수 있다.


## 변경 범위 확인과 원본 동기화의 구분


내가 바꾼 범위를 추려 보는 일과 원본 저장소의 새 변경을 내 포크에 합치는 동기화는 작업 목적에 따라 구분해야 한다. 포크를 만든 뒤 원본 저장소에 새 커밋 D가 추가되면 내 포크에는 아직 커밋 D가 없는 상태가 된다. 이때 내가 고친 범위를 살펴보기만 하려는 목적이라면 두 저장소의 이력을 합칠 필요가 없다. `git fetch upstream`으로 최신 원본 이력만 로컬에 가져오면 내 작업 이력은 그대로 유지된다. 이 상태에서 `git log`와 `git diff`를 실행하면 내 이력을 건드리지 않고도 수정 범위를 바로 추려 낼 수 있다.


반면 내 변경을 원본에 합쳐 달라고 Pull Request를 보낼 때는 원본의 커밋 D와 내 커밋 C 사이에서 충돌이 생길 수 있다. 이때는 최신 원본을 가져온 뒤 `git rebase upstream/main`을 실행해 갱신된 원본 기반 위에서 내 커밋을 다시 만들 수 있다. 다만 이미 다른 사람과 공유한 커밋을 `rebase`로 다시 쓰면 협업 중인 기준 이력이 서로 달라질 위험이 있다. 여러 사람이 공유하는 브랜치라면 기존 커밋 이력을 그대로 유지하면서 합치는 `merge`가 안전한 대안이 된다.


## kubectl apply의 공통 조상 비교


두 버전의 최종본만 맞대어 놓으면 한쪽에만 있는 줄이 새로 추가된 것인지 다른 쪽에서 지워진 것인지 가려내기 어렵다. GNU diffutils의 `diff3` 도구가 공통 조상을 가운데 두고 세 파일을 줄 단위로 대조해 병합해 온 이유도 여기에 있다. Git 명령어를 정리하며 자료를 더 읽어 보니, 이 원리는 소스 코드 버전 관리를 넘어 인프라 운영 시스템에서도 그대로 쓰이고 있었다.


컨테이너 운영 시스템인 쿠버네티스에서 `kubectl apply` 명령으로 설정 파일을 반영할 때가 대표적인 사례다. `kubectl apply`는 객체를 반영할 때 사용한 설정 파일 내용을 `last-applied-configuration` 주석에 기록해 둔다. 설정을 다시 반영할 때는 새 설정 파일과 클러스터의 현재 상태에 더해 직전 적용 기록까지 세 가지를 함께 대조한다. 직전 적용 기록에는 있었지만 새 설정 파일에서 빠진 항목은 삭제 대상으로 잡고, 새 파일의 값이 현재 상태와 다른 항목은 추가하거나 바꿀 대상으로 추린다. 직전 기록이 공통 조상 구실을 해 주기 때문에 클러스터에서 직접 바꾼 다른 항목은 건드리지 않고 설정 파일에서 뺀 항목을 지울 수 있다.


줄 단위로 변경 출처를 거슬러 올라가는 원리는 소프트웨어 공학의 결함 분석 연구에서도 오랫동안 쓰여 왔다. 세 연구자의 머리글자를 딴 SZZ 기법은 버그 보고서와 버전 관리 기록을 이어 붙여 수정을 유발한 과거 변경을 자동으로 추적한다. 버그를 고친 수정본과 직전 버전을 비교해 바뀐 줄을 찾은 뒤, 줄별 기록에서 각 줄을 마지막으로 고친 변경을 원인 후보로 추린다. 다만 버그가 보고된 뒤에 같은 줄이 다시 고쳐졌다면 마지막 수정 기록이 실제 원인이 아닐 수 있어, 보고 시점과 대조해 근거 없는 후보는 걸러 낸다. `git blame`에서 마지막 수정 기록만 보고 원래 출처를 단정하기 어렵던 한계가 대규모 결함 분석에서도 똑같이 나타나는 셈이다.


## 두 브랜치의 차이에서 한 줄의 이력까지


브랜치나 포크에서 내가 직접 수정한 범위만 골라내려면 최신 원본이 아니라 두 이력이 갈라진 공통 조상을 기준으로 비교해야 한다. 포크 저장소라도 원본을 원격 저장소로 등록해 이력을 로컬로 가져오면 내 작업 이력을 건드리지 않고 비교할 수 있다. `git log`와 점 세 개(`...`)를 쓴 `git diff`는 공통 조상 이후 내가 바꾼 커밋과 파일만 추려 준다. 여기서 특정 파일의 줄 단위 이력까지 내려가야 할 때는 `git blame`과 `git log -p`로 변경 출처를 추적한다.


다만 Git 내부의 커밋, 트리, 블롭 저장 구조가 실제 `git diff` 출력으로 이어지는 원리는 아직 다루지 않았다. 이 내부 저장 구조와 함께, 여러 사람이 같은 줄을 고쳤을 때 생기는 충돌을 병합 전략에 따라 푸는 방법도 다음에 이어서 다룰 주제다.


**참고**

- [About forks — GitHub Docs](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/working-with-forks/about-forks)
- [git-diff — Git Documentation](https://git-scm.com/docs/git-diff)
- [git-log — Git Documentation](https://git-scm.com/docs/git-log)

## 함께 읽기


이어 읽을 글: [프로그램 이름을 바꿔도 예전 설정 파일과 플러그인을 쓰려면](https://blog.namuori.net/posts/tech-s02/), [Git 포크에서 공통 조상을 기준으로 내 변경분 추리기](https://blog.namuori.net/posts/tech-s05/), [노트 폴더를 옮길 때 끊어진 링크와 동기화 충돌 처리하기](https://blog.namuori.net/posts/tech-s21/), [ReClass.NET을 포크한 Structly에서 파일과 플러그인 호환성 지키기](https://blog.namuori.net/posts/structly-api-abi-compatibility/)


## 참고

- [Comparing and Merging Files](https://www.gnu.org/software/diffutils/manual/diffutils.html)
- [Declarative Management of Kubernetes Objects Using Configuration Files](https://kubernetes.io/docs/tasks/manage-kubernetes-objects/declarative-config/)
- [When Do Changes Induce Fixes?](https://doi.org/10.1145/1082983.1083147)
- [git-blame 문서](https://git-scm.com/docs/git-blame)
